/**
 * [INPUT]
 * - scripts/brand-url-patterns.ts::appendLegacyUrlViolations (POS: 品牌仓对外 URL 禁止项)
 * - scripts/retired-claim-patterns.ts::appendRetiredClaimViolations (POS: 已撤回宣称禁止项（未实测的数字、代码里不存在的能力说法）)
 * - scripts/unmeasured-percent-claims.ts::appendUnmeasuredPercentViolations (POS: 未实测百分比宣称的通用门禁)
 * - scripts/unmeasured-performance-claims.ts::appendUnmeasuredPerformanceViolations (POS: 未实测性能宣称的通用门禁)
 * - scripts/unnamed-competitor-claims.ts::appendUnnamedCompetitorViolations (POS: 无具名竞品断言门禁)
 * - scripts/emphasis-markers.ts::appendEmphasisViolations (POS: `**加粗**` 标记契约)
 * - scripts/native-emoji.ts::appendNativeEmojiViolations (POS: locale 文案原生 emoji 禁止项)
 * - scripts/test-count-claims.ts::appendTestCountViolations (POS: locale 文案逐功能测试计数禁止项)
 *
 * [OUTPUT]
 * - appendLocaleTextViolations: 对一份 locale 原文按固定顺序跑完全部文案门禁，违规连同路径写入 errors
 *
 * [POS]
 * locale 文案门禁的唯一接线点：新增一条文案门禁只在这里接线，`locale-text-gates.test.ts` 逐条证明每个门禁都真的会拦截；validate-marketing-locales.ts 调用。
 */
import { appendLegacyUrlViolations } from './brand-url-patterns';
import { appendEmphasisViolations } from './emphasis-markers';
import { appendNativeEmojiViolations } from './native-emoji';
import { appendRetiredClaimViolations } from './retired-claim-patterns';
import { appendTestCountViolations } from './test-count-claims';
import { appendUnmeasuredPercentViolations } from './unmeasured-percent-claims';
import { appendUnmeasuredPerformanceViolations } from './unmeasured-performance-claims';
import { appendUnnamedCompetitorViolations } from './unnamed-competitor-claims';

/** Raw-text policy scan of one locale document; `raw` must be valid JSON because the emphasis gate parses it. */
export function appendLocaleTextViolations(raw: string, relPath: string, errors: string[]): void {
  appendLegacyUrlViolations(raw, relPath, errors);
  appendRetiredClaimViolations(raw, relPath, errors);
  appendUnmeasuredPercentViolations(raw, relPath, errors);
  appendUnmeasuredPerformanceViolations(raw, relPath, errors);
  appendUnnamedCompetitorViolations(raw, relPath, errors);
  appendEmphasisViolations(raw, relPath, errors);
  appendNativeEmojiViolations(raw, relPath, errors);
  appendTestCountViolations(raw, relPath, errors);
}
