import { describe, expect, test } from 'bun:test';

import { parseCount } from './doc-count-numerals';

describe('parseCount', () => {
  test('digits are read as written, surrounding blanks ignored', () => {
    expect(parseCount('54')).toBe(54);
    expect(parseCount(' 7 ')).toBe(7);
  });

  test('English number words up to twenty are read whatever their case', () => {
    expect(parseCount('zero')).toBe(0);
    expect(parseCount('six')).toBe(6);
    expect(parseCount('Seven')).toBe(7);
    expect(parseCount('TWENTY')).toBe(20);
  });

  test('Chinese numerals cover single digits, the tens and 两', () => {
    expect(parseCount('六')).toBe(6);
    expect(parseCount('两')).toBe(2);
    expect(parseCount('十')).toBe(10);
    expect(parseCount('十一')).toBe(11);
    expect(parseCount('二十')).toBe(20);
    expect(parseCount('二十三')).toBe(23);
    expect(parseCount('九十九')).toBe(99);
  });

  test('anything that is not a plain count is undefined instead of a guess', () => {
    for (const word of ['', 'many', 'twenty-one', '一百', '十十', '二十零', '3.5', '-2']) {
      expect(parseCount(word), word).toBeUndefined();
    }
  });
});
