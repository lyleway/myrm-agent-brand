/**
 * [INPUT]
 * - @/lib/emphasis (splitEmphasis)
 *
 * [OUTPUT]
 * - Emphasis: 把文案里的 `**加粗**` 渲染为 <strong>
 *
 * [POS]
 * 营销站带加粗标记的 locale 文案的统一渲染入口；允许出现标记的字段由 scripts/emphasis-markers.ts 登记并校验。
 */
import { splitEmphasis } from '@/lib/emphasis';

export function Emphasis({ text }: { text: string }) {
  return (
    <>
      {splitEmphasis(text).map((segment, index) =>
        segment.strong ? (
          <strong key={index} className="ed-emphasis">
            {segment.text}
          </strong>
        ) : (
          segment.text
        ),
      )}
    </>
  );
}
