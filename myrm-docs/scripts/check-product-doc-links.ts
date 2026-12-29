/**
 * [INPUT]
 * - check-docs-links.ts::pageIds（POS: 文档站全部页面 URL，含 /zh 前缀页）
 * - myrm-agent/myrm-agent-frontend/src 的生产代码（.ts、.tsx；不含 __tests__ 目录与 *.test.* 文件）里的 getDocsUrl 调用
 *
 * [OUTPUT]
 * - CI 校验：产品里每一处 getDocsUrl 调用的第一个实参必须是字面量页面路径，且该页面在英文与 zh/ 两套页面里都存在
 * - FRONTEND_SRC / findDocsUrlCalls / checkDocsPath / listProductionSources / collectProductDocLinkViolations：供单测复用
 *
 * [POS]
 * 产品里的文档链接守门人。产品按界面语言打开文档页（zh 界面选 /zh 前缀的中文页），页面路径写在代码里；
 * 文档页改名或删除后，这些链接在线上变成 404，而 check-docs-links 只看文档站自己的站内链接，抓不到。
 * 路径必须是字面量，才能在不运行产品的情况下核对；文档站没有根页面，根路径 `/` 同样视为错误。
 * 调用点用 TypeScript 语法树识别：注释、字符串与函数定义里的同名文字不是调用，不必靠正则排除。
 *
 * 需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局：本地 monorepo 天然满足，brand-check 把公开仓库浅克隆到检出目录旁。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import { pageIds } from './check-docs-links';
import { resolveMonorepoRoot } from '../../myrm-website/scripts/monorepo-root';

const BRAND_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const REPO_ROOT = resolveMonorepoRoot(BRAND_ROOT);
export const FRONTEND_SRC = join(REPO_ROOT, 'myrm-agent', 'myrm-agent-frontend', 'src');

const CALLEE = 'getDocsUrl';
const SOURCE_GLOB = new Bun.Glob('**/*.{ts,tsx}');
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.test\.tsx?$/;

export interface DocsUrlCall {
  line: number;
  /** 字面量页面路径；第一个实参不是字面量（或缺失）时为 null。 */
  path: string | null;
}

export interface ProductLinkReport {
  errors: string[];
  calls: number;
}

function calleeName(expression: ts.Expression): string | null {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return null;
}

export function findDocsUrlCalls(source: string, fileName: string): DocsUrlCall[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const calls: DocsUrlCall[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && calleeName(node.expression) === CALLEE) {
      const first: ts.Expression | undefined = node.arguments[0];
      calls.push({
        line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
        path: first && (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) ? first.text : null,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return calls;
}

/** 页面路径不带 /docs 前缀与语言前缀（zh 界面的 /zh 由 getDocsUrl 添加）；英文页与 /zh 中文页都在才算数。 */
export function checkDocsPath(path: string, ids: ReadonlySet<string>): string | null {
  if (path === '/') return '文档站没有根页面，必须指向具体页面';
  if (!path.startsWith('/')) return '页面路径必须以 / 开头';
  if (path.startsWith('/zh/')) return '页面路径不带语言前缀，zh 界面的 /zh 由 getDocsUrl 添加';
  if (!ids.has(path)) return '英文页不存在';
  if (!ids.has(`/zh${path}`)) return '中文页不存在';
  return null;
}

export function listProductionSources(srcDir: string): string[] {
  return [...SOURCE_GLOB.scanSync({ cwd: srcDir })].filter((file) => !TEST_FILE_RE.test(file)).sort();
}

export function collectProductDocLinkViolations(srcDir: string, ids: ReadonlySet<string>): ProductLinkReport {
  const report: ProductLinkReport = { errors: [], calls: 0 };
  for (const file of listProductionSources(srcDir)) {
    const source = readFileSync(join(srcDir, file), 'utf8');
    if (!source.includes(CALLEE)) continue;
    for (const call of findDocsUrlCalls(source, file)) {
      report.calls += 1;
      const where = `${file}:${call.line}`;
      if (call.path === null) {
        report.errors.push(`${where}: ${CALLEE} 的第一个实参必须是字面量页面路径`);
        continue;
      }
      const failure = checkDocsPath(call.path, ids);
      if (failure) report.errors.push(`${where}: ${failure} → ${call.path}`);
    }
  }
  return report;
}

function main(): void {
  if (!existsSync(FRONTEND_SRC)) {
    console.error('[error] 未找到 myrm-agent/myrm-agent-frontend/src：本校验需要并列的 myrm-agent/（或在单仓 worktree 下可追溯到 monorepo，或设置 MYRM_MONOREPO_ROOT）');
    process.exit(2);
  }
  const report = collectProductDocLinkViolations(FRONTEND_SRC, pageIds());
  if (report.errors.length) {
    console.error(`[error] 产品文档链接校验失败（myrm-agent-frontend/src），共 ${report.errors.length} 条:`);
    for (const e of report.errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(`Product doc link check OK (${report.calls} ${CALLEE} calls)`);
}

if (import.meta.main) main();
