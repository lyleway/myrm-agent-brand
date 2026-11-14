/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - appendRoadmapCitationViolations: 逐行检查括号内的两三位路线图条目号，命中的行带行号写入 errors
 *
 * [POS]
 * 竞品对比页的路线图条目号门禁：对比页只写「在路线图上」，不出现条目号；validate-docs-slugs.ts 只对对比页调用。
 */

/**
 * A parenthesised roadmap item number such as "(#251)", "（#420）", "(#167 / #215 /
 * #478)" or "(…lease heartbeat, #326)": two or three digits after a "#" inside a
 * bracket pair. Item numbers belong to the private planning tracker. Next to a
 * capability they read as that capability's source; anywhere else they expose the
 * scale and progress of the internal roadmap. A comparison page says "on the
 * roadmap" and cites no number. Single digits and four-digit numbers are not item
 * numbers and pass.
 */
const ROADMAP_CITATION = /[（(][^）)\n]*#\d{2,3}(?!\d)[^）)\n]*[）)]/;

export function appendRoadmapCitationViolations(
  content: string,
  relPath: string,
  errors: string[],
): void {
  content.split('\n').forEach((text, index) => {
    if (ROADMAP_CITATION.test(text)) {
      errors.push(
        `Roadmap item number in ${relPath}:${index + 1}; planning item ids are internal, say "on the roadmap" without the number`,
      );
    }
  });
}
