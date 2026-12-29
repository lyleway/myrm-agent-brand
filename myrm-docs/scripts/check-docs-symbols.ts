/**
 * [INPUT]
 * - myrm-docs/docs/**\/*.mdx（全部语言的文档页）与 myrm-website/locales/{zh,en}.json（官网文案）
 * - myrm-agent 全部代码与配置文件（标识符语料）；其中 server / frontend / harness 的 .py / .ts / .tsx 另存为文件清单
 *   （锚点解析）；指标名按 create_counter / create_histogram / create_gauge 的 `myrm_` 前缀补全为运行时导出的名字
 * - external-symbols.ts：不属于 myrm-agent 代码的合法标识符（逐项登记原因）
 *
 * [OUTPUT]
 * - 校验：文案行内代码里**长得像代码标识符**的名字必须真实存在于代码里，或在 EXTERNAL_SYMBOLS 登记了原因；
 *   EXTERNAL_SYMBOLS 里没有任何文案使用的条目也报错；「符号 + 代码文件」锚点指向的文件必须存在，且文件里必须出现该符号
 *
 * [POS]
 * 符号级守门人：读者照着文档里的函数名、工具名、环境变量、配置键、指标名去配置、告警或搜代码，这个名字必须是代码里真实
 * 存在的名字；引用代码位置时用符号锚点而不是行号：行号每次改动都会漂移且无法机器判定，符号只在改名或删除时才失效，
 * 失效即被本脚本抓到。路径级体检（check-docs-links）检查的是链接不是符号，抓不到这类问题。
 *
 * 标识符判定：行内代码 span（围栏代码块不判定）的整段内容是 snake_case / UPPER_SNAKE / CamelCase / camelCase 之一，
 * 可带调用括号、`Class.attr` 点分（每一段单独判定）、文件扩展名（文件名看词干）、`*` 通配或尾部 `_` 的族前缀；
 * 含路径分隔符、空格、引号等的 span 是路径、命令或片段，不在此判定。第三方库、协议字段、竞品参数等不属于我方代码的名字，
 * 逐项登记在 EXTERNAL_SYMBOLS。
 *
 * 锚点形态：同一处文案里一个标识符 span 与一个 .py / .ts / .tsx 路径 span 以固定连接词相邻——
 * `符号` in `路径`、`路径` 的 `符号`、`符号` (`路径`)、`路径` `符号`。
 * 路径可以是后缀（`app/x/y.py`、`y.py`），也可以用 `...` 省略中间目录；配置文件（mcp.json 等）不是代码文件，
 * 不构成锚点；列表、解释性的相邻不是锚点。
 *
 * 需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局：本地 monorepo 天然满足，brand-check 把公开仓库浅克隆到检出目录旁。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { EXTERNAL_SYMBOLS } from './external-symbols';
import { resolveMonorepoRoot } from '../../myrm-website/scripts/monorepo-root';

const BRAND_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
export const REPO_ROOT = resolveMonorepoRoot(BRAND_ROOT);
const DOCS_DIR = join(BRAND_ROOT, 'myrm-docs', 'docs');
const WEBSITE_LOCALES = join(BRAND_ROOT, 'myrm-website', 'locales');
const CORPUS_ROOT = 'myrm-agent';
const ANCHOR_ROOTS = [
  'myrm-agent/myrm-agent-server/app',
  'myrm-agent/myrm-agent-server/tests',
  'myrm-agent/myrm-agent-frontend/src',
  'myrm-agent/myrm-agent-harness/src',
  'myrm-agent/myrm-agent-harness/tests',
];
const SKIP_DIRS = new Set([
  '.venv', 'site-packages', 'node_modules', '__pycache__', '.git', 'dist', 'build', 'target', '.next', '.myrm',
]);
/** 标识符语料的内容只取代码与配置：环境变量、配置键、桌面端命名都落在这些文件里；设计文档的正文不算代码。 */
const CORPUS_FILE_RE = /\.(?:py|tsx?|jsx?|mjs|rs|sh|ps1|toml|ya?ml|json|css|html|xml|plist|example|sql|ftl)$/;
/** 文档与代码文件的文件名都是合法的引用对象（`SECURITY_SYSTEM`、`fact_trust_contract`），只取词干。 */
const WALK_FILE_RE = /\.(?:md|py|tsx?|jsx?|mjs|rs|sh|ps1|toml|ya?ml|json|css|html|xml|plist|example|sql|ftl)$/;
const ANCHOR_FILE_RE = /\.(?:py|tsx?)$/;

/** 指标创建函数在名字前统一加 `myrm_`，源码里只有不带前缀的字面量。 */
const METRIC_CREATE_RE = /create_(?:counter|histogram|gauge)\(\s*["']([a-z0-9_]+)["']/g;
const CORPUS_TOKEN_RE = /[A-Za-z_][A-Za-z0-9_]{2,}/g;

const FENCED_BLOCK_RE = /```[\s\S]*?```/g;
const INLINE_CODE_RE = /`([^`\n]+)`/g;
const IDENTIFIER_SHAPES: readonly RegExp[] = [
  /^_{0,2}[a-z][a-z0-9]*(?:_[a-z0-9]+)+_?$/, // snake_case，尾部 `_` 是族前缀
  /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/, // UPPER_SNAKE
  /^(?:[A-Z][a-z0-9]+){2,}$/, // CamelCase
  /^_?[a-z][a-z0-9]*(?:[A-Z][a-z0-9]+)+$/, // camelCase
];
const GLOB_SHAPE = /^(?=.*[A-Za-z])[A-Za-z0-9_]*\*[A-Za-z0-9_*]*$/;
const FILE_EXTENSION_RE = /^(?:py|tsx?|jsx?|mjs|json|ya?ml|toml|md|mdx|sh|ps1|rs|css|html|txt|lock|env|example)$/;
const NOT_IDENTIFIER_CHARS_RE = /[\s/:@#,;|<>{}[\]"'\\=]/;

const CODE_PATH_RE = /^(?:[\w@.-]+\/|\.\.\.\/)*[\w@.-]+\.(?:py|tsx?)$/;
const SYMBOL_SPAN_RE = /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*(?:\(\))?$/;
/** 两个反引号 span 之间只有这些连接词才算锚点；用「、」「与」等连接的是列表，不是锚点。 */
const ANCHOR_PAIR_RE = /`([^`\n]+)`(?: (?:in|of) | ?的 ?| ?[(（] ?| )`([^`\n]+)`/g;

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

/** 一个行内代码 span 里需要核对的标识符：`NAME=值` 只取名字，剥掉调用括号，再按点分逐段判定。 */
function spanIdentifiers(span: string): string[] {
  const trimmed = span.trim();
  const assigned = /^([A-Z][A-Z0-9_]+)=/.exec(trimmed);
  const body = assigned ? assigned[1] : trimmed.replace(/\([^`]*\)$/, '');
  if (NOT_IDENTIFIER_CHARS_RE.test(body)) return [];
  if (GLOB_SHAPE.test(body)) return [body];
  const parts = body.split('.');
  if (parts.some((part) => part === '')) return [];
  if (parts.length > 1 && FILE_EXTENSION_RE.test(parts[parts.length - 1])) parts.pop();
  return parts.filter((part) => IDENTIFIER_SHAPES.some((shape) => shape.test(part)));
}

/** 文案里所有「长得像我方代码标识符」的名字（行内代码；围栏代码块里是示例，不判定）。 */
export function extractIdentifiers(text: string): string[] {
  const names: string[] = [];
  for (const [, span] of text.replace(FENCED_BLOCK_RE, '').matchAll(INLINE_CODE_RE)) {
    names.push(...spanIdentifiers(span));
  }
  return names;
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
  const dir = join(REPO_ROOT, CORPUS_ROOT);
  if (!existsSync(dir)) return { identifiers, files };
  walk(dir, WALK_FILE_RE, (full, name) => {
    identifiers.add(name.replace(/\.[^.]+$/, ''));
    if (!CORPUS_FILE_RE.test(name)) return;
    const relPath = relative(REPO_ROOT, full);
    if (ANCHOR_FILE_RE.test(name) && ANCHOR_ROOTS.some((root) => relPath.startsWith(`${root}/`))) files.push(relPath);
    const text = readFileSync(full, 'utf8');
    for (const m of text.matchAll(CORPUS_TOKEN_RE)) identifiers.add(m[0]);
    for (const m of text.matchAll(METRIC_CREATE_RE)) identifiers.add(`myrm_${m[1]}`);
  });
  return { identifiers, files };
}

/** 官网落地页文案与全部语言的文档页：读者看到的我方符号和代码锚点都在这里。 */
function collectCopy(): Array<{ label: string; text: string }> {
  const copy: Array<{ label: string; text: string }> = [];
  const add = (file: string): void => {
    copy.push({ label: join('myrm-agent-brand', relative(BRAND_ROOT, file)), text: readFileSync(file, 'utf8') });
  };
  for (const name of readdirSync(WEBSITE_LOCALES)) {
    if (/^[a-z]{2}\.json$/.test(name)) add(join(WEBSITE_LOCALES, name));
  }
  walk(DOCS_DIR, /\.mdx$/, add);
  return copy;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 精确名命中走 O(1) 查找；`*` 通配与尾部 `_` 的族前缀、`myrm_` 指标族名（共用前缀）才线性扫描语料。
 */
export function isKnownIdentifier(name: string, identifiers: ReadonlySet<string>): boolean {
  if (name.includes('*')) {
    const pattern = new RegExp(`^${name.split('*').map(escapeRegExp).join('[A-Za-z0-9_]*')}$`);
    for (const id of identifiers) if (pattern.test(id)) return true;
    return false;
  }
  if (identifiers.has(name)) return true;
  if (!name.endsWith('_') && !name.startsWith('myrm_')) return false;
  for (const id of identifiers) if (id.startsWith(name)) return true;
  return false;
}

export interface SymbolReport {
  errors: string[];
  identifiers: number;
  anchors: number;
}

export function collectSymbolViolations(): SymbolReport {
  const { identifiers, files } = scanCode();
  const report: SymbolReport = { errors: [], identifiers: 0, anchors: 0 };
  const readCode = (relPath: string): string => readFileSync(join(REPO_ROOT, relPath), 'utf8');
  const usedExternal = new Set<string>();

  for (const { label, text } of collectCopy()) {
    for (const name of new Set(extractIdentifiers(text))) {
      report.identifiers += 1;
      if (EXTERNAL_SYMBOLS.has(name)) usedExternal.add(name);
      else if (!isKnownIdentifier(name, identifiers)) {
        report.errors.push(`${label}: 文案引用的标识符在代码中不存在，也未在 EXTERNAL_SYMBOLS 登记 → ${name}`);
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
  for (const name of EXTERNAL_SYMBOLS.keys()) {
    if (!usedExternal.has(name)) report.errors.push(`EXTERNAL_SYMBOLS 里的 ${name} 没有任何文案使用，请删除该条目`);
  }
  return report;
}

function main(): void {
  if (!existsSync(join(REPO_ROOT, 'myrm-agent'))) {
    console.error('[error] 未找到 myrm-agent/：本校验需要并列的 myrm-agent/（或在单仓 worktree 下可追溯到 monorepo，或设置 MYRM_MONOREPO_ROOT）');
    process.exit(2);
  }
  const report = collectSymbolViolations();
  if (report.errors.length) {
    console.error(`[error] 文档符号校验失败，共 ${report.errors.length} 条:`);
    for (const e of report.errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(`Docs symbol check OK (${report.identifiers} identifiers, ${report.anchors} code anchors)`);
}

if (import.meta.main) main();
