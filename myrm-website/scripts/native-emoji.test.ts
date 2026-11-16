import { describe, expect, test } from 'bun:test';
import { appendNativeEmojiViolations } from './native-emoji';

function violations(content: string): string[] {
  const errors: string[] = [];
  appendNativeEmojiViolations(content, 'sample', errors);
  return errors;
}

const MESSAGE = 'say it in words or use an icon component';

// The sources use \u escapes so this file itself holds no literal emoji.
describe('native emoji', () => {
  test.each([
    ['a light bulb', 'Tip \u{1F4A1} here'],
    ['a magnifier', 'e.g. \u{1F50D} Searching'],
    ['a paperclip', 'click the \u{1F4CE} badge'],
    ['a check mark and a cross', '\u2705 pass \u274C fail'],
    ['a shield with the emoji selector', '\u{1F6E1}\uFE0F Myrm moat'],
    ['a warning sign with the emoji selector', '\u26A0\uFE0F careful'],
  ])('flags %s', (_name, content) => {
    expect(violations(content)).toHaveLength(1);
  });

  test.each([
    ['copyright and trademark signs', 'Copyright \u00A9 2026 and a trademark\u2122'],
    ['arrows, the middle dot and the multiplication sign', 'an arrow \u2192 and a middle dot \u00B7 and a multiplication \u00D7'],
    ['CJK text and math symbols', 'CJK text \u8BBE\u7F6E, symbols \u2265 \u2264 \u2013'],
  ])('keeps %s', (_name, content) => {
    expect(violations(content)).toEqual([]);
  });

  test('reports every line that carries one', () => {
    expect(violations('plain\n\u{1F4A1} tip\nplain\n\u2705 done\n')).toEqual([
      `Native emoji in sample:2; ${MESSAGE}`,
      `Native emoji in sample:4; ${MESSAGE}`,
    ]);
  });
});
