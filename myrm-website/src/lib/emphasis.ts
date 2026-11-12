/**
 * [INPUT]
 * - 无运行时依赖（纯函数）
 *
 * [OUTPUT]
 * - EmphasisSegment, isBalancedEmphasis, splitEmphasis
 *
 * [POS]
 * 营销文案里 `**加粗**` 标记的切分规则；Emphasis 组件渲染与 locale 校验共用同一份判定。
 */

export interface EmphasisSegment {
  readonly text: string;
  readonly strong: boolean;
}

const MARKER = '**';

/** Markers pair up; an odd count means the copy lost an opening or closing marker. */
export function isBalancedEmphasis(text: string): boolean {
  return text.split(MARKER).length % 2 === 1;
}

/**
 * Splits copy on `**`; every odd part is strong. Unbalanced copy stays one literal
 * segment so a broken string shows its stray markers instead of bolding the tail.
 */
export function splitEmphasis(text: string): EmphasisSegment[] {
  if (!isBalancedEmphasis(text)) return [{ text, strong: false }];
  return text
    .split(MARKER)
    .map((part, index) => ({ text: part, strong: index % 2 === 1 }))
    .filter((segment) => segment.text !== '');
}
