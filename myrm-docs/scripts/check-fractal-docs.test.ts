import { describe, expect, test } from 'bun:test';

import { assertFractalDocsCompliant, collectFractalDocViolations } from './check-fractal-docs';

describe('check-fractal-docs', () => {
  test('required _ARCH paths, assets, navigation, and en/zh/ja sections are consistent', () => {
    expect(collectFractalDocViolations()).toEqual([]);
    expect(() => assertFractalDocsCompliant()).not.toThrow();
  });
});
