/**
 * [INPUT]
 * - 品牌仓里 git 可见的架构文档（已跟踪，或未跟踪但未被忽略）：根目录 ARCHITECTURE.md / README.md / CONTRIBUTING.md、各 *_SYSTEM.md、各目录 _ARCH.md
 * - myrm-website/package.json 与 myrm-docs/package.json 的 scripts
 *
 * [OUTPUT]
 * - 校验：文档里引用的文件路径、相对链接、`bun run` 脚本名必须真实存在；每个 _ARCH.md 必须登记所在目录的全部条目
 *
 * [POS]
 * 架构文档引用守门人。分形文档的价值在于「读文档就等于读代码」，而路径、脚本名、目录清单是最容易在
 * 改名、删文件、加脚本之后悄悄失真的部分：失真的文档会指挥读者去运行一个不存在的命令。
 * 这些事实都能被精确判定（存在或不存在），所以由本脚本在 PR 里拦截；数量、顺序之类的语义描述无法机器判定，
 * 文档里应改为指向承载它们的符号或清单，而不是写死数字。
 *
 * 判定口径：
 * - 路径：反引号里的文件路径按「后缀」在仓库文件里匹配（`../../lib/x.ts` 与 `lib/x.ts` 等价）；
 *   以 `/` 开头的是站点路由（不是文件路径写法），`myrm-agent/`、`myrm-control-plane/` 开头的属于其他仓库，不判定；
 *   不在本仓的构建产物与其他仓库的文件在 EXTERNAL_FILE_MENTIONS 中逐项登记原因。
 * - 相对链接：按文档所在目录解析，必须落到仓库里的文件或目录。
 * - 脚本名：`bun run <name>` 与反引号里的 `a:b` 形态必须是两个 package.json 之一的 scripts 键。
 * - 目录登记：_ARCH.md 所在目录的每个直接子项（文件名或 `目录名/`）都必须出现在该文档里；
 *   点开头的基础设施文件、node_modules 与标准配置文件（package.json、bun.lock 等）免登记。
 */
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

const REPO_ROOT = join(import.meta.dir, '..', '..');
const SCRIPT_MANIFESTS = ['myrm-website/package.json', 'myrm-docs/package.json'] as const;
const CROSS_REPO_PREFIXES = ['myrm-agent/', 'myrm-control-plane/'] as const;

/** 文档里出现、但不是本仓文件的文件名，每一项都写明原因。 */
const EXTERNAL_FILE_MENTIONS: ReadonlyMap<string, string> = new Map([
  ['public/desktop-release.json', '构建产物：bake:release 生成，不入库'],
  ['public/build-info.json', '构建产物：bake:build-info 生成，不入库'],
  ['build-info.json', '构建产物 public/build-info.json 在线上站点的文件名'],
  ['latest.json', 'Tauri updater 清单：随 GitHub Release 发布'],
  ['middleware.ts', '主产品 WebUI 的文件'],
  ['catalog.py', '控制面代码'],
  ['plans.py', '控制面代码'],
  ['vercel.json', '只作为禁止项出现'],
  ['xxx_SYSTEM.md', '文档命名约定里的占位符'],
]);

const ARCH_DOC_RE = /(?:^|\/)_ARCH\.md$|(?:^|\/)[A-Z0-9_]+_SYSTEM\.md$|^(?:ARCHITECTURE|README|CONTRIBUTING)\.md$/;
const FILE_SPAN_RE = /^(?:\.{1,2}\/)*(?:[\w@.-]+\/)*[\w@.-]+\.(?:ts|tsx|py|json|md|mdx|css|toml|yml|yaml|mjs|sh)$/;
const BACKTICK_SPAN_RE = /`([^`\n]+)`/g;
const LINK_TARGET_RE = /\]\(([^)\s]+)\)/g;
const BUN_RUN_RE = /bun run ([a-z][a-z0-9:-]*)(?![\w/.])/g;
const SCRIPT_SPAN_RE = /`([a-z][a-z0-9-]*(?::[a-z0-9-]+)+)`/g;
/** 点开头的基础设施文件、依赖目录与标准配置文件：不属于模块职责清单。 */
const INVENTORY_EXEMPT_RE = /^(?:\.|_ARCH\.md$|node_modules$|bun\.lock$|package\.json$|tsconfig\.json$|postcss\.config\.mjs$|next-env\.d\.ts$)/;

export interface RepoIndex {
  files: ReadonlySet<string>;
  dirs: ReadonlySet<string>;
  /** 每个仓库文件按 `/` 切出的全部后缀，用于 O(1) 的后缀匹配。 */
  suffixes: ReadonlySet<string>;
}

export function buildRepoIndex(repoFiles: readonly string[]): RepoIndex {
  const dirs = new Set<string>();
  const suffixes = new Set<string>();
  for (const file of repoFiles) {
    const segments = file.split('/');
    for (let i = 1; i < segments.length; i += 1) dirs.add(segments.slice(0, i).join('/'));
    for (let i = 0; i < segments.length; i += 1) suffixes.add(segments.slice(i).join('/'));
  }
  return { files: new Set(repoFiles), dirs, suffixes };
}

export function isArchitectureDoc(path: string): boolean {
  return ARCH_DOC_RE.test(path);
}

function resolvesAsFileMention(span: string, index: RepoIndex): boolean {
  if (CROSS_REPO_PREFIXES.some((prefix) => span.startsWith(prefix))) return true;
  if (EXTERNAL_FILE_MENTIONS.has(span)) return true;
  return index.suffixes.has(span.replace(/^(?:\.{1,2}\/)+/, '').replace(/^myrm-agent-brand\//, ''));
}

function resolvesAsLink(docPath: string, target: string, index: RepoIndex): boolean {
  if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(target)) return true;
  const resolved = posix.normalize(posix.join(posix.dirname(docPath), target.split('#')[0]));
  return index.files.has(resolved) || index.dirs.has(resolved.replace(/\/$/, ''));
}

/** 代码块与行内代码里的 `[文字](网址)` 是写法示例，不是真链接。 */
function stripCode(text: string): string {
  return text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
}

export function findDeadReferences(docPath: string, text: string, index: RepoIndex): string[] {
  const dead: string[] = [];
  for (const [, span] of text.matchAll(BACKTICK_SPAN_RE)) {
    if (FILE_SPAN_RE.test(span) && !resolvesAsFileMention(span, index)) dead.push(`\`${span}\` 不是仓库里的文件`);
  }
  for (const [, target] of stripCode(text).matchAll(LINK_TARGET_RE)) {
    if (!resolvesAsLink(docPath, target, index)) dead.push(`链接 ${target} 指向不存在的文件或目录`);
  }
  return dead;
}

export function findUnknownScripts(text: string, scripts: ReadonlySet<string>): string[] {
  const names = new Set<string>();
  for (const [, name] of text.matchAll(BUN_RUN_RE)) names.add(name);
  for (const [, name] of text.matchAll(SCRIPT_SPAN_RE)) names.add(name);
  return [...names].filter((name) => !scripts.has(name));
}

/** 返回 `_ARCH.md` 所在目录里没有被文档提到的直接子项（目录以 `/` 结尾）。 */
export function findUnlistedEntries(archPath: string, text: string, repoFiles: readonly string[]): string[] {
  const dir = posix.dirname(archPath);
  const prefix = dir === '.' ? '' : `${dir}/`;
  const children = new Map<string, boolean>();
  for (const path of repoFiles) {
    if (!path.startsWith(prefix)) continue;
    const [name, ...rest] = path.slice(prefix.length).split('/');
    children.set(name, (children.get(name) ?? false) || rest.length > 0);
  }
  const unlisted: string[] = [];
  for (const [name, isDir] of children) {
    const mention = isDir ? `${name}/` : name;
    if (!INVENTORY_EXEMPT_RE.test(name) && !text.includes(mention)) unlisted.push(mention);
  }
  return unlisted;
}

function gitListFiles(root: string, flags: readonly string[]): string[] {
  const result = Bun.spawnSync(['git', 'ls-files', '-z', ...flags], { cwd: root });
  if (result.exitCode !== 0) {
    throw new Error(`git ls-files failed with status ${result.exitCode}: ${result.stderr.toString().trim()}`);
  }
  return result.stdout.toString().split('\0').filter(Boolean);
}

/**
 * 已跟踪文件加上未跟踪但未被忽略的文件：新文件在 `git add` 之前就能被文档引用；
 * 工作区里已删除、改动尚未暂存的文件仍在索引里，必须剔除，否则文档指向它们也能通过。
 */
export function listRepoFiles(root: string): string[] {
  const deleted = new Set(gitListFiles(root, ['--deleted']));
  return gitListFiles(root, ['--cached', '--others', '--exclude-standard']).filter((file) => !deleted.has(file));
}

function loadScriptNames(root: string): Set<string> {
  const names = new Set<string>();
  for (const manifest of SCRIPT_MANIFESTS) {
    const { scripts } = JSON.parse(readFileSync(join(root, manifest), 'utf8')) as { scripts?: Record<string, string> };
    for (const name of Object.keys(scripts ?? {})) names.add(name);
  }
  return names;
}

export function collectDocReferenceViolations(root: string = REPO_ROOT): string[] {
  const repoFiles = listRepoFiles(root);
  const index = buildRepoIndex(repoFiles);
  const scripts = loadScriptNames(root);
  const errors: string[] = [];
  for (const doc of repoFiles.filter(isArchitectureDoc)) {
    const text = readFileSync(join(root, doc), 'utf8');
    for (const problem of findDeadReferences(doc, text, index)) errors.push(`${doc}: ${problem}`);
    for (const name of findUnknownScripts(text, scripts)) errors.push(`${doc}: 脚本 ${name} 不在任何 package.json 的 scripts 里`);
    if (doc.endsWith('_ARCH.md')) {
      for (const entry of findUnlistedEntries(doc, text, repoFiles)) errors.push(`${doc}: 目录里的 ${entry} 没有登记`);
    }
  }
  return errors;
}

function main(): void {
  const errors = collectDocReferenceViolations();
  if (errors.length === 0) {
    console.info('Architecture doc reference check OK');
    return;
  }
  console.error(`Architecture docs disagree with the repository (${errors.length}):\n${errors.map((e) => `  ${e}`).join('\n')}`);
  process.exit(1);
}

if (import.meta.main) main();
