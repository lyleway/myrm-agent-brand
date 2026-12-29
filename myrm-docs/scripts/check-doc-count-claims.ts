/**
 * [INPUT]
 * - scripts/doc-count-claim-registry.ts::COUNT_CLAIMS (POS: 数量型宣称注册表，概念 → 代码取法 → 期望值 → 句式)
 * - scripts/doc-count-claim-types.ts::CountClaim, PageSentence (POS: 注册表条目的形状)
 * - scripts/doc-count-counters.ts::countCode, globalCopy (POS: 对代码锚点计数)
 * - scripts/doc-count-numerals.ts::parseCount (POS: 把文案里的数字或数词读成整数)
 * - myrm-docs/docs/ 与 myrm-docs/docs/zh/ 的页面、myrm-website/locales/{en,zh}.json（被守门的宣称）
 * - 并列检出的 myrm-agent/ 代码锚点（数量的 SSOT）
 *
 * [OUTPUT]
 * - collectCountClaimViolations: 全部数量型宣称的违规（可选 claims 与 roots，默认注册表与 monorepo 布局）；只有直接运行本文件才打印并以非零退出码失败（命令行第一个参数可指定 monorepo 根），被 import 时不执行
 * - claimRootsFrom: 由 monorepo 根推出代码锚点根、文档页根与官网文案根
 *
 * [POS]
 * 文档与官网的数字守门人：把「数量 → 代码取法 → 期望值」写成注册表，由本脚本逐项断言：
 * ① 代码里数出来的值等于期望值（注册表自身不能过期；产品增删条目时在这里先红）；
 * ② 每一处已登记的句式（文档中英页、官网中英文案）都命中，且数字都等于期望值（页面不能漂移，措辞改了也不会悄悄失去保护）。
 * 符号门禁（check-docs-symbols.ts）只核对标识符与锚点是否存在，不核对数量；本门禁补上这一块。
 * 锚点在 monorepo 布局的 `myrm-agent/` 里：由 brand-check（并列检出公开仓库）与本地运行。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CountClaim, PageSentence } from './doc-count-claim-types';
import { COUNT_CLAIMS } from './doc-count-claim-registry';
import { countCode, globalCopy } from './doc-count-counters';
import { parseCount } from './doc-count-numerals';
import { resolveMonorepoRoot } from '../../myrm-website/scripts/monorepo-root';

const BRAND_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

/** 守门读取的三处目录。 */
export interface ClaimRoots {
  /** 注册表里代码锚点的相对路径从这里起算（含并列的 `myrm-agent/`）。 */
  repoRoot: string;
  /** 英文页根；中文页在其 `zh/` 下。 */
  docsDir: string;
  /** 官网文案根：`en.json`、`zh.json`。 */
  localesDir: string;
}

export function claimRootsFrom(explicitRepoRoot?: string): ClaimRoots {
  if (explicitRepoRoot !== undefined) {
    const brand = join(explicitRepoRoot, 'myrm-agent-brand');
    return { repoRoot: explicitRepoRoot, docsDir: join(brand, 'myrm-docs', 'docs'), localesDir: join(brand, 'myrm-website', 'locales') };
  }
  return {
    repoRoot: resolveMonorepoRoot(BRAND_ROOT),
    docsDir: join(BRAND_ROOT, 'myrm-docs', 'docs'),
    localesDir: join(BRAND_ROOT, 'myrm-website', 'locales'),
  };
}

const LOCALES = ['en', 'zh'] as const;
type Locale = (typeof LOCALES)[number];

const SITE_COPY = '官网文案（locales/en.json、zh.json）';

/** 句式所在的文件，以及报错里指代它的名字。 */
function locate(roots: ClaimRoots, sentence: PageSentence, locale: Locale): { file: string; label: string } {
  if ('site' in sentence) return { file: join(roots.localesDir, `${locale}.json`), label: `官网 locales/${locale}.json` };
  if (locale === 'zh') return { file: join(roots.docsDir, 'zh', sentence.page), label: `zh/${sentence.page}` };
  return { file: join(roots.docsDir, sentence.page), label: sentence.page };
}

/** 文本里命中句式的每一处写法（第一个捕获组）：可以是阿拉伯数字，也可以是拼写出来的数词。 */
function capturedWords(text: string, pattern: RegExp): string[] {
  return [...text.matchAll(globalCopy(pattern))].map((match) => match[1] ?? '');
}

/** 运行时把非 ASCII 字符的 `source` 报成 `\uXXXX`；报错里还原成原文，中文句式才读得懂。 */
function readableSource(pattern: RegExp): string {
  return pattern.source.replace(/\\u([0-9A-Fa-f]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

function sentenceViolations(claim: CountClaim, roots: ClaimRoots): string[] {
  const errors: string[] = [];
  for (const sentence of claim.sentences) {
    for (const locale of LOCALES) {
      const { file, label } = locate(roots, sentence, locale);
      if (!existsSync(file)) {
        errors.push(`[${claim.id}] 文件不存在: ${label}`);
        continue;
      }
      const text = readFileSync(file, 'utf8');
      for (const pattern of sentence[locale]) {
        const words = capturedWords(text, pattern);
        if (words.length === 0) {
          errors.push(`[${claim.id}] ${label} 里找不到已登记的句式 ${readableSource(pattern)}（措辞改了？请同步注册表）`);
        }
        for (const word of words) {
          const value = parseCount(word);
          if (value === undefined) {
            errors.push(`[${claim.id}] ${label} 的句式 ${readableSource(pattern)} 捕获到「${word}」，读不成数字（句式捕获错了？）`);
          } else if (value !== claim.expect) {
            errors.push(`[${claim.id}] ${label} 写的是 ${word}，代码里是 ${claim.expect}（${readableSource(pattern)}）`);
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
    const places = [...new Set(claim.sentences.map((sentence) => ('site' in sentence ? SITE_COPY : sentence.page)))].join('、');
    return [`[${claim.id}] 代码里数出 ${actual} ≠ 期望值 ${claim.expect}：确认变化属实后，同步注册表的期望值与这些位置（中英）: ${places}`];
  }
  return sentenceViolations(claim, roots);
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
    console.error('[error] 未找到 myrm-agent/：本校验需要并列的 myrm-agent/（或在单仓 worktree 下可追溯到 monorepo，或设置 MYRM_MONOREPO_ROOT）');
    process.exit(2);
  }
  const errors = collectCountClaimViolations(COUNT_CLAIMS, roots);
  if (errors.length) {
    console.error(`[error] 数量宣称校验失败，共 ${errors.length} 条:`);
    for (const message of errors) console.error(`  ${message}`);
    process.exit(1);
  }
  const sentences = COUNT_CLAIMS.flatMap((claim) => claim.sentences);
  const site = sentences.filter((sentence) => 'site' in sentence).length;
  console.log(
    `Count claims check OK (${COUNT_CLAIMS.length} count claims, ${sentences.length - site} docs-page + ${site} website-copy sentences × 2 locales)`,
  );
}

if (import.meta.main) main();
