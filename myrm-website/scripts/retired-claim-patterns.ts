/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - RETIRED_CLAIM_PATTERNS, appendRetiredClaimViolations
 *
 * [POS]
 * 已撤回的未实测数字宣称禁止项；validate-docs-slugs.ts 与 validate-marketing-locales.ts 共用。
 */

/**
 * First-turn 86% fewer tokens, 97% cache hit and ~7x task throughput have no
 * reproducible measurement behind them, and neither have the first-turn
 * prompt-token counts once published for Myrm, Hermes Agent and OpenClaw. Feature
 * names (prompt caching, layered compression) stay; only these figures must not
 * come back.
 *
 * `(?<![\d.%])` skips longer numbers such as 186% or 0.86%; the `x` form needs
 * the tilde so range wording like "2×–7×" is not flagged. The token counts match
 * as whole comma-grouped numbers, so 12,167 or 2,1678 do not trip them.
 *
 * The programmatic-tool-calling speed and token-saving percentages, the "about
 * half the input tokens" saving of orchestrated execution and the savings range
 * of a third-party engine (Tokenomics Lite) are not reproducible either; the
 * mechanism wording stays, the figures must not come back. The percentage forms
 * need the unit word right behind them, so 190% faster or 85%+ Reduction in
 * another metric do not trip them.
 */
export const RETIRED_CLAIM_PATTERNS: ReadonlyArray<{ pattern: RegExp; label: string }> = [
  { pattern: /(?<![\d.%])86\s*[%％]/, label: '86% fewer tokens' },
  { pattern: /(?<![\d.%])97\s*[%％]/, label: '97% cache hit or savings' },
  { pattern: /~\s*7\s*[x×]/i, label: '~7x tasks' },
  { pattern: /(?<![\d.%])7\s*[倍배]/, label: '7x tasks, zh/ja/ko wording' },
  {
    pattern: /(?<![\d,.])(?:1,765|2,167|15,520|8,063)(?!\d|,\d)|~\s*18,000(?!\d|,\d)/,
    label: 'first-turn prompt-token counts of Myrm, Hermes Agent or OpenClaw',
  },
  {
    pattern:
      /\b2\s*s\s+vs\.?\s+25\s*s\b|25\s*秒降至\s*2\s*秒|(?<![\d.])(?:85\s*[%％]\s*(?:token reduction|fewer tokens)|90\s*[%％]\s*faster)|耗时缩短\s*90\s*[%％]|Token\s*(?:消耗)?(?:降|节省)\s*85\s*[%％]/i,
    label: 'PTC speed or token-saving percentages',
  },
  {
    pattern: /about half the input tokens|再省约一半输入用量|입력 토큰을 약 절반/i,
    label: 'orchestrated execution saving about half of the input tokens',
  },
  {
    pattern: /Tokenomics(?: Lite)?[^\n]{0,60}?\d+\s*(?:[–-]\s*\d+\s*)?[%％]/i,
    label: 'Tokenomics Lite savings range',
  },
];

export function appendRetiredClaimViolations(
  content: string,
  relPath: string,
  errors: string[],
): void {
  for (const { pattern, label } of RETIRED_CLAIM_PATTERNS) {
    const match = pattern.exec(content);
    if (match) {
      const line = content.slice(0, match.index).split('\n').length;
      errors.push(
        `Retired claim (${label}) in ${relPath}:${line}; it has no reproducible measurement, drop the number`,
      );
    }
  }
}
