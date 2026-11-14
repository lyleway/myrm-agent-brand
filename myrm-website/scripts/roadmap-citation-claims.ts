/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - appendRoadmapCitationViolations
 *
 * [POS]
 * 竞品对比页的路线图条目号门禁：条目号只能出现在明说「这是路线图」的句子里；validate-docs-slugs.ts 只对对比页调用。
 */

/**
 * A parenthesised roadmap item number such as "(#251)", "（#420）" or "(…lease
 * heartbeat, #326)": two or three digits right before the closing bracket. Item
 * numbers point at drafts that are not shipped, so a comparison page may cite one
 * only in a line that also says it is on the roadmap (one wording per docs locale:
 * en, zh, ja); next to a capability the number reads as that capability's source.
 * Single digits and four-digit numbers are not item numbers and pass.
 */
const ROADMAP_CITATION = /#\d{2,3}[）)]/;
const ROADMAP_WORD = /roadmap|路线图|ロードマップ/i;

export function appendRoadmapCitationViolations(
  content: string,
  relPath: string,
  errors: string[],
): void {
  content.split('\n').forEach((text, index) => {
    if (ROADMAP_CITATION.test(text) && !ROADMAP_WORD.test(text)) {
      errors.push(
        `Roadmap item number in ${relPath}:${index + 1} is cited without saying it is a roadmap item; an unshipped draft must not read as a shipped capability`,
      );
    }
  });
}
