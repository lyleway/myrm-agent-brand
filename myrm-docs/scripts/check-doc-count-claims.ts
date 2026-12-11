/**
 * [INPUT]
 * - scripts/doc-count-claim-registry.ts::COUNT_CLAIMS (POS: 文档数量型宣称注册表，概念 → 代码取法 → 期望值 → 页面句式)
 * - scripts/doc-count-counters.ts::countCode, globalCopy (POS: 对代码锚点计数)
 * - myrm-docs/docs/ 与 myrm-docs/docs/zh/ 的页面（被守门的宣称）
 * - 并列检出的 myrm-agent/ 代码锚点（数量的 SSOT）
 *
 * [OUTPUT]
 * - collectCountClaimViolations: 全部数量型宣称的违规（可选 claims 与 roots，默认注册表与 monorepo 布局）；只有直接运行本文件才打印并以非零退出码失败（命令行第一个参数可指定 monorepo 根），被 import 时不执行
 * - claimRootsFrom: 由 monorepo 根推出代码锚点根与文档页根
 *
 * [POS]
 * 文档数字守门人：把「数量 → 代码取法 → 期望值」写成注册表，由本脚本逐项断言：
 * ① 代码里数出来的值等于期望值（注册表自身不能过期；产品增删条目时在这里先红）；
 * ② 中英两套页面里每一处已登记的句式都命中，且数字都等于期望值（页面不能漂移，措辞改了也不会悄悄失去保护）。
 * 符号门禁（check-docs-symbols.ts）只核对标识符与锚点是否存在，不核对数量；本门禁补上这一块。
 * 锚点在 monorepo 布局的 `myrm-agent/` 里：由 brand-check（并列检出公开仓库）与本地运行。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COUNT_CLAIMS, type CountClaim } from './doc-count-claim-registry';
import { countCode, globalCopy } from './doc-count-counters';

const REPO_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');

/** 守门读取的两处目录。 */
export interface ClaimRoots {
  /** 注册表里代码锚点的相对路径从这里起算（含并列的 `myrm-agent/`）。 */
  repoRoot: string;
  /** 英文页根；中文页在其 `zh/` 下。 */
  docsDir: string;
}

export function claimRootsFrom(repoRoot: string = REPO_ROOT): ClaimRoots {
  return { repoRoot, docsDir: join(repoRoot, 'myrm-agent-brand', 'myrm-docs', 'docs') };
}

const LOCALES = ['en', 'zh'] as const;

function pageFile(docsDir: string, locale: (typeof LOCALES)[number], page: string): string {
  return locale === 'zh' ? join(docsDir, 'zh', page) : join(docsDir, page);
}

/** 页面里命中句式的每一处数字（第一个捕获组）。 */
function capturedNumbers(text: string, pattern: RegExp): number[] {
  return [...text.matchAll(globalCopy(pattern))].map((match) => Number(match[1]));
}

/** 运行时把非 ASCII 字符的 `source` 报成 `\uXXXX`；报错里还原成原文，中文句式才读得懂。 */
function readableSource(pattern: RegExp): string {
  return pattern.source.replace(/\\u([0-9A-Fa-f]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

function pageViolations(claim: CountClaim, roots: ClaimRoots): string[] {
  const errors: string[] = [];
  for (const sentence of claim.docs) {
    for (const locale of LOCALES) {
      const file = pageFile(roots.docsDir, locale, sentence.page);
      const label = `${locale === 'zh' ? 'zh/' : ''}${sentence.page}`;
      if (!existsSync(file)) {
        errors.push(`[${claim.id}] 页面不存在: ${label}`);
        continue;
      }
      const text = readFileSync(file, 'utf8');
      for (const pattern of sentence[locale]) {
        const numbers = capturedNumbers(text, pattern);
        if (numbers.length === 0) {
          errors.push(`[${claim.id}] ${label} 里找不到已登记的句式 ${readableSource(pattern)}（措辞改了？请同步注册表）`);
        }
        for (const value of numbers) {
          if (value !== claim.expect) {
            errors.push(`[${claim.id}] ${label} 写的是 ${value}，代码里是 ${claim.expect}（${readableSource(pattern)}）`);
          }
        }
      }
    }
  }
  return errors;
}

function claimViolations(claim: CountClaim, roots: ClaimRoots): string[] {
  let actual: number;
  try {
    actual = countCode(claim.counter, roots.repoRoot);
  } catch (error) {
    return [`[${claim.id}] 代码锚点读不出来（文件改名或形状变了？）: ${error instanceof Error ? error.message : String(error)}`];
  }
  if (actual !== claim.expect) {
    const pages = [...new Set(claim.docs.map((sentence) => sentence.page))].join('、');
    return [`[${claim.id}] 代码里数出 ${actual} ≠ 期望值 ${claim.expect}：确认变化属实后，同步注册表的期望值与这些页面（中英）: ${pages}`];
  }
  return pageViolations(claim, roots);
}

export function collectCountClaimViolations(
  claims: readonly CountClaim[] = COUNT_CLAIMS,
  roots: ClaimRoots = claimRootsFrom(),
): string[] {
  return claims.flatMap((claim) => claimViolations(claim, roots));
}

function main(): void {
  const roots = claimRootsFrom(process.argv[2]);
  if (!existsSync(join(roots.repoRoot, 'myrm-agent'))) {
    console.error('[error] 未找到 myrm-agent/：本校验需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局');
    process.exit(2);
  }
  const errors = collectCountClaimViolations(COUNT_CLAIMS, roots);
  if (errors.length) {
    console.error(`[error] 文档数量宣称校验失败，共 ${errors.length} 条:`);
    for (const message of errors) console.error(`  ${message}`);
    process.exit(1);
  }
  const sentences = COUNT_CLAIMS.reduce((sum, claim) => sum + claim.docs.length, 0);
  console.log(`Docs count claims check OK (${COUNT_CLAIMS.length} count claims, ${sentences} page sentences × 2 locales)`);
}

if (import.meta.main) main();
