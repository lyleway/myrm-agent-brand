/**
 * [INPUT]
 * - src/components/marketing/landing/marketing-keys.ts (POS: 对比行字段清单)
 *
 * [OUTPUT]
 * - COMPETITOR_CELL_MARKERS, appendCompareCellMarkerViolations
 *
 * [POS]
 * 对比表竞品格的 `_no` / `_yes` 标记契约：WhyMyrmAgentSection 只把这两个整串值渲染成图标，其余带下划线前缀的文案会原样印在页面上；validate-marketing-locales.ts 共用。
 */
import { COMPARE_ROW_FIELDS } from '../src/components/marketing/landing/marketing-keys';

/** The only whole-cell values rendered as icons instead of text. */
export const COMPETITOR_CELL_MARKERS: readonly string[] = ['_no', '_yes'];

/** Competitor columns are every compare field except the row label and the Myrm column. */
const COMPETITOR_FIELDS = COMPARE_ROW_FIELDS.filter((field) => field !== 'feature' && field !== 'myrmAgent');

export function appendCompareCellMarkerViolations(locale: string, rows: unknown, errors: string[]): void {
  if (rows === null || typeof rows !== 'object') return;
  for (const [rowKey, row] of Object.entries(rows)) {
    if (row === null || typeof row !== 'object') continue;
    for (const field of COMPETITOR_FIELDS) {
      const cell: unknown = Reflect.get(row, field);
      if (typeof cell === 'string' && cell.startsWith('_') && !COMPETITOR_CELL_MARKERS.includes(cell)) {
        errors.push(
          `[${locale}] marketing.whyMyrmAgent.rows.${rowKey}.${field} starts with "_" but is not exactly _no or _yes; the page would print it as literal text`,
        );
      }
    }
  }
}
