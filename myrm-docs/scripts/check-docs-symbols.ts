/**
 * [INPUT]
 * - myrm-docs/docs/**\/*.mdx（全部语言的文档页）与 myrm-website/locales/{zh,en,ko,ja}.json（官网文案）
 * - myrm-agent 的 server / frontend / harness 源码与测试（标识符语料与文件清单）；指标名按
 *   create_counter / create_histogram / create_gauge 的 `myrm_` 前缀补全为运行时导出的名字
 *
 * [OUTPUT]
 * - 校验：文案里**我方代码符号**（指标名 / 工具名 / 测试名）必须真实存在于代码或测试中；
 *   「符号 + 代码文件」锚点指向的文件必须存在，且文件里必须出现该符号
 *
 * [POS]
 * 符号级守门人：读者照着文档里的指标名配告警，这个名字必须是代码真实导出的名字；引用代码位置时
 * 用符号锚点而不是行号：行号每次改动都会漂移且无法机器判定，符号只在改名或删除时才失效，失效即被本脚本抓到。
 * 路径级体检（check-docs-links）检查的是链接不是符号，抓不到这类问题。
 *
 * 命名符号的判定范围刻意收窄到「一定属于我方」的形态：
 * - `myrm_*`（我方指标前缀）
 * - `*_tool`（我方工具命名）
 * - `test_*`（我方测试命名）
 * 其余反引号符号（第三方库名、竞品参数、协议字段、英文散文）不纳入判定，避免误报。
 *
 * 锚点形态：同一处文案里一个标识符 span 与一个 .py / .ts / .tsx 路径 span 以固定连接词相邻——
 * `符号` in `路径`、`路径` 的 `符号`、`路径` の `符号`、`路径`의 `符号`、`符号` (`路径`)、`路径` `符号`。
 * 路径可以是后缀（`app/x/y.py`、`y.py`），也可以用 `...` 省略中间目录；配置文件（mcp.json 等）不是代码文件，
 * 不构成锚点；列表、解释性的相邻不是锚点。
 *
 * 需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局：本地 monorepo 天然满足，brand-check 把公开仓库浅克隆到检出目录旁。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');
const DOCS_DIR = join(REPO_ROOT, 'myrm-agent-brand', 'myrm-docs', 'docs');
const WEBSITE_LOCALES = join(REPO_ROOT, 'myrm-agent-brand', 'myrm-website', 'locales');
const CODE_ROOTS = [
  'myrm-agent/myrm-agent-server/app',
  'myrm-agent/myrm-agent-server/tests',
  'myrm-agent/myrm-agent-frontend/src',
  'myrm-agent/myrm-agent-harness/src',
  'myrm-agent/myrm-agent-harness/tests',
];
const SKIP_DIRS = new Set([
  '.venv', 'site-packages', 'node_modules', '__pycache__', '.git', 'dist', 'build', '.next', '.myrm',
]);

/** 指标创建函数在名字前统一加 `myrm_`，源码里只有不带前缀的字面量。 */
const METRIC_CREATE_RE = /create_(?:counter|histogram|gauge)\(\s*["']([a-z0-9_]+)["']/g;
const NAMED_SYMBOL_RE = /`((?:myrm_[a-z0-9_]+)|(?:[a-z0-9]+_tool)|(?:test_[a-z0-9_]+))`/g;

const CODE_PATH_RE = /^(?:[\w@.-]+\/|\.\.\.\/)*[\w@.-]+\.(?:py|tsx?)$/;
const SYMBOL_SPAN_RE = /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*(?:\(\))?$/;
/** 两个反引号 span 之间只有这些连接词才算锚点；用「、」「与」等连接的是列表，不是锚点。 */
const ANCHOR_PAIR_RE = /`([^`\n]+)`(?: (?:in|of) | ?(?:的|の|의) ?| ?[(（] ?| )`([^`\n]+)`/g;

export interface CodeAnchor {
  symbol: string;
  path: string;
}

export type AnchorFailure = 'file-not-found' | 'symbol-missing';

const FAILURE_TEXT: Record<AnchorFailure, string> = {
  'file-not-found': '代码文件不存在',
  'symbol-missing': '文件里没有这个符号',
};

export function extractAnchors(text: string): CodeAnchor[] {
  const anchors: CodeAnchor[] = [];
  for (const [, first, second] of text.matchAll(ANCHOR_PAIR_RE)) {
    const [path, symbol] = CODE_PATH_RE.test(first) ? [first, second] : [second, first];
    if (CODE_PATH_RE.test(path) && !CODE_PATH_RE.test(symbol) && SYMBOL_SPAN_RE.test(symbol)) {
      anchors.push({ symbol, path });
    }
  }
  return anchors;
}

/** 文案里的路径是后缀（可含 `...` 省略的中间目录），在 monorepo 相对路径清单里找出所有候选。 */
export function resolveCodePaths(docPath: string, files: readonly string[]): string[] {
  const [head, tail] = docPath.split('...');
  if (tail === undefined) return files.filter((file) => file === docPath || file.endsWith(`/${docPath}`));
  return files.filter((file) => file.startsWith(head) && file.endsWith(tail));
}

/** 点分符号（`Class.attr`）的每一段都必须作为完整单词出现在文件里。 */
export function mentionsSymbol(text: string, symbol: string): boolean {
  return symbol
    .replace(/\(\)$/, '')
    .split('.')
    .every((part) => new RegExp(`\\b${part}\\b`).test(text));
}

/** 候选文件里任意一个包含该符号即通过：裸文件名（`doctor.py`）可能对应多个文件。 */
export function verifyAnchor(
  anchor: CodeAnchor,
  files: readonly string[],
  readFile: (relPath: string) => string,
): AnchorFailure | null {
  const candidates = resolveCodePaths(anchor.path, files);
  if (candidates.length === 0) return 'file-not-found';
  return candidates.some((file) => mentionsSymbol(readFile(file), anchor.symbol)) ? null : 'symbol-missing';
}

function walk(dir: string, accept: RegExp, onFile: (fullPath: string, name: string) => void): void {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, accept, onFile);
    else if (accept.test(entry)) onFile(full, entry);
  }
}

interface CodeCorpus {
  identifiers: Set<string>;
  files: string[];
}

function scanCode(): CodeCorpus {
  const identifiers = new Set<string>();
  const files: string[] = [];
  for (const root of CODE_ROOTS) {
    const dir = join(REPO_ROOT, root);
    if (!existsSync(dir)) continue;
    walk(dir, /\.(py|tsx?)$/, (full, name) => {
      files.push(relative(REPO_ROOT, full));
      const text = readFileSync(full, 'utf8');
      for (const m of text.matchAll(/[A-Za-z_][A-Za-z0-9_]{4,}/g)) identifiers.add(m[0]);
      for (const m of text.matchAll(METRIC_CREATE_RE)) identifiers.add(`myrm_${m[1]}`);
      identifiers.add(name.replace(/\.[^.]+$/, ''));
    });
  }
  return { identifiers, files };
}

/** 官网落地页文案与全部语言的文档页：读者看到的我方符号和代码锚点都在这里。 */
function collectCopy(): Array<{ label: string; text: string }> {
  const copy: Array<{ label: string; text: string }> = [];
  const add = (file: string): void => {
    copy.push({ label: relative(REPO_ROOT, file), text: readFileSync(file, 'utf8') });
  };
  for (const name of readdirSync(WEBSITE_LOCALES)) {
    if (/^[a-z]{2}\.json$/.test(name)) add(join(WEBSITE_LOCALES, name));
  }
  walk(DOCS_DIR, /\.mdx$/, add);
  return copy;
}

/** 命名符号按精确名或前缀命中（指标族共用前缀）；精确命中走 O(1) 查找，未命中才线性扫描。 */
function isKnownSymbol(symbol: string, identifiers: ReadonlySet<string>): boolean {
  if (identifiers.has(symbol)) return true;
  for (const id of identifiers) {
    if (id.startsWith(symbol)) return true;
  }
  return false;
}

export interface SymbolReport {
  errors: string[];
  namedSymbols: number;
  anchors: number;
}

export function collectSymbolViolations(): SymbolReport {
  const { identifiers, files } = scanCode();
  const report: SymbolReport = { errors: [], namedSymbols: 0, anchors: 0 };
  const readCode = (relPath: string): string => readFileSync(join(REPO_ROOT, relPath), 'utf8');

  for (const { label, text } of collectCopy()) {
    for (const [, symbol] of text.matchAll(NAMED_SYMBOL_RE)) {
      report.namedSymbols += 1;
      if (!isKnownSymbol(symbol, identifiers)) {
        report.errors.push(`${label}: 文案引用的我方符号在代码中不存在 → ${symbol}`);
      }
    }
    for (const anchor of extractAnchors(text)) {
      report.anchors += 1;
      const failure = verifyAnchor(anchor, files, readCode);
      if (failure) {
        report.errors.push(`${label}: 代码锚点失效（${FAILURE_TEXT[failure]}）→ \`${anchor.symbol}\` @ \`${anchor.path}\``);
      }
    }
  }
  return report;
}

function main(): void {
  if (!existsSync(join(REPO_ROOT, 'myrm-agent'))) {
    console.error('[error] 未找到 myrm-agent/：本校验需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局');
    process.exit(2);
  }
  const report = collectSymbolViolations();
  if (report.errors.length) {
    console.error(`[error] 文档符号校验失败，共 ${report.errors.length} 条:`);
    for (const e of report.errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(`Docs symbol check OK (${report.namedSymbols} named symbols, ${report.anchors} code anchors)`);
}

if (import.meta.main) main();
