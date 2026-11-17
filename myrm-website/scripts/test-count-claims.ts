/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - appendTestCountViolations: 逐行报告 locale 原文里的逐功能测试计数与 N/N 式 E2E 数字，连同命中片段与行号写入 errors
 *
 * [POS]
 * locale 文案禁止逐功能测试计数：数字随提交过期，区块之间、与聚合口径之间对不上；只保留带口径的聚合数字（「N tests in this area」「本项相关测试 N 项」）；validate-marketing-locales.ts 使用。
 */

/**
 * Every quantifier is bounded, so a hostile line costs linear time. The windows follow the shipped
 * copy: seven words between a number and "tests" (a wider English window starts flagging a sentence
 * about RFC 3161 timestamping that merely mentions smoke tests), 64 characters between a Chinese
 * counter word and 测试, and six Chinese characters between a bare number and 测试 (a conjunction in
 * between means the number counts something else, as in "4 大维度与测试证据"). The aggregate forms
 * "N tests in this area" and "本项相关测试 N 项" pass.
 */
const PER_FEATURE_COUNT_PATTERNS: ReadonlyArray<RegExp> = [
  // "300+ credential and secrets security tests", "5,000+ desktop Rust tests", "300+ policy pytest"
  /(?<![A-Za-z0-9-])\d[\d,]{0,8}\+?(?:\*\*)?\s{1,3}(?:[A-Za-z0-9/&+._-]{1,100}\s{1,3}){0,7}?(?:tests?|pytest|vitest)\b(?!\s{1,3}in this area)/i,
  // "700+ 项语音与后台任务测试", "5200+项测试验证", "44 项 pytest"; a table cell border ends the window
  /(?<![A-Za-z0-9-])\d[\d,]{0,8}\+?(?:\*\*)?\s{0,3}[项条个组][^，。；()（）*|]{0,64}?(?:测试|回归|用例|pytest|vitest)/,
  // "534+ 技能安全测试", "120 WFEL 测试": a bare count right before a short phrase ending in 测试;
  // a unit glued to the number ("50K 行测试日志") is a size, not a count
  /(?<![A-Za-z0-9.-])\d[\d,]{0,8}\+?(?:\*\*)?(?:\s{1,3}[A-Za-z]{1,12})?\s{0,3}(?:(?![与和及])[\u4e00-\u9fff]){0,6}测试/,
  // "语音与后台任务测试 700+ 项"
  /(?<!本项相关)测试\s{0,3}\d[\d,]{0,8}\+?\s{0,3}项/,
  // "Chrome E2E 7/7"
  /E2E\s{0,3}\d{1,4}\s{0,3}\/\s{0,3}\d{1,4}/i,
  // "2/2 green", "12/12 通过"
  /\b\d{1,4}\s{0,3}\/\s{0,3}\d{1,4}\s{0,3}(?:green|pass(?:ed|ing)?|通过|全绿)/i,
  // "3 Chrome E2E", "4 条 Chrome E2E"; a port such as ":8080 E2E" or "9333 E2E" is not a tally
  /(?<![\w:.-])\d{1,3}\+?\s{0,3}(?:条\s{0,3})?(?:Chrome|live)?\s{0,3}E2E/i,
  // "E2E 6 scenarios", "E2E 6 大场景"
  /E2E\s{0,3}\d{1,4}\s{0,3}(?:scenarios|大?场景)/i,
  // "26 unit + integration", "vitest 120"
  /\d{1,4}\s{0,3}(?:unit\s{0,3}\+\s{0,3}integration|项单元\+集成)|vitest\s{0,3}\d{1,4}/i,
];

export function appendTestCountViolations(raw: string, relPath: string, errors: string[]): void {
  raw.split('\n').forEach((line, index) => {
    for (const pattern of PER_FEATURE_COUNT_PATTERNS) {
      const match = pattern.exec(line);
      if (match) {
        errors.push(
          `Per-feature test count "${match[0]}" in ${relPath}:${index + 1}; keep only the aggregate "tests in this area" figures`,
        );
        return;
      }
    }
  });
}
