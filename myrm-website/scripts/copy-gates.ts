/**
 * [INPUT]
 * - scripts/brand-url-patterns.ts::appendLegacyUrlViolations (POS: 品牌仓对外 URL 禁止项)
 * - scripts/retired-claim-patterns.ts::appendRetiredClaimViolations (POS: 已撤回宣称禁止项（未实测的数字、代码里不存在的能力说法）)
 * - scripts/unmeasured-percent-claims.ts::appendUnmeasuredPercentViolations (POS: 未实测百分比宣称的通用门禁)
 * - scripts/unmeasured-performance-claims.ts::appendUnmeasuredPerformanceViolations (POS: 未实测性能宣称的通用门禁)
 * - scripts/unnamed-competitor-claims.ts::appendUnnamedCompetitorViolations (POS: 无具名竞品断言门禁)
 * - scripts/roadmap-citation-claims.ts::appendRoadmapCitationViolations (POS: 竞品对比页的路线图条目号门禁)
 * - scripts/emphasis-markers.ts::appendEmphasisViolations (POS: `**加粗**` 标记契约)
 * - scripts/native-emoji.ts::appendNativeEmojiViolations (POS: locale 文案原生 emoji 禁止项)
 * - scripts/test-count-claims.ts::appendTestCountViolations (POS: locale 文案逐功能测试计数禁止项)
 *
 * [OUTPUT]
 * - CopySurface: 文案面（官网 locale、文档站、应用内 locale）
 * - appendCopyViolations: 对一份文案原文按固定顺序跑完该文案面的全部门禁，违规连同路径写入 errors
 *
 * [POS]
 * 文案门禁的唯一接线表：每个文案面跑哪些门禁、按什么顺序，只在这里登记；`copy-gates.test.ts` 按「文案面 × 门禁」逐格证明该跑的会拦截、不该跑的不跑；validate-marketing-locales.ts、validate-docs-slugs.ts 与 check-marketing-claims.ts 调用。
 */
import { appendLegacyUrlViolations } from './brand-url-patterns';
import { appendEmphasisViolations } from './emphasis-markers';
import { appendNativeEmojiViolations } from './native-emoji';
import { appendRetiredClaimViolations } from './retired-claim-patterns';
import { appendRoadmapCitationViolations } from './roadmap-citation-claims';
import { appendTestCountViolations } from './test-count-claims';
import { appendUnmeasuredPercentViolations } from './unmeasured-percent-claims';
import { appendUnmeasuredPerformanceViolations } from './unmeasured-performance-claims';
import { appendUnnamedCompetitorViolations } from './unnamed-competitor-claims';

type CopyGate = (content: string, relPath: string, errors: string[]) => void;

/**
 * The three bodies of public copy the gates police: the website's own locale files, the Mintlify docs
 * (`docs.json` and every md/mdx page) and the public app's locale files. A `siteLocale` document must be
 * valid JSON because the emphasis gate parses it.
 */
export type CopySurface = 'siteLocale' | 'docs' | 'appLocale';

/** The competitor comparison page of every docs locale; it is where "Myrm advantage" cells live. */
const COMPARISON_PAGE_SUFFIX = '/getting-started/competitor-comparison.mdx';

const onComparisonPage =
  (gate: CopyGate): CopyGate =>
  (content, relPath, errors) => {
    if (relPath.endsWith(COMPARISON_PAGE_SUFFIX)) gate(content, relPath, errors);
  };

const PROSE_GATES: readonly CopyGate[] = [
  appendLegacyUrlViolations,
  appendRetiredClaimViolations,
  appendUnmeasuredPercentViolations,
  appendUnmeasuredPerformanceViolations,
  appendUnnamedCompetitorViolations,
];

const COPY_GATES: Readonly<Record<CopySurface, readonly CopyGate[]>> = {
  siteLocale: [...PROSE_GATES, appendEmphasisViolations, appendNativeEmojiViolations, appendTestCountViolations],
  docs: [...PROSE_GATES, onComparisonPage(appendRoadmapCitationViolations)],
  appLocale: [appendUnmeasuredPercentViolations, appendUnmeasuredPerformanceViolations],
};

export function appendCopyViolations(surface: CopySurface, content: string, relPath: string, errors: string[]): void {
  for (const gate of COPY_GATES[surface]) gate(content, relPath, errors);
}
