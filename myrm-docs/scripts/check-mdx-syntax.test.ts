import { describe, expect, test } from 'bun:test';

import { collectMdxErrors, mdxParseError } from './check-mdx-syntax';

describe('check-mdx-syntax', () => {
  test.each([
    ['a less-than before a digit', 'Latency is <5ms.', '1:13 '],
    ['a less-than before an equals sign', 'Budget <=600 chars.', '1:9 '],
    ['an angle-bracket URL', 'Open <http://localhost:3000> now.', '1:12 '],
  ])('%s is rejected with its position', async (_name, source, position) => {
    expect(await mdxParseError(source)).toStartWith(position);
  });

  test('entities, links, inline code, math spans and tables are accepted', async () => {
    const source = [
      'Latency is &lt;5ms, and `<5ms` stays literal inside code.',
      '',
      'Open [http://localhost:3000](http://localhost:3000) when it is up.',
      '',
      '| Metric | Target |',
      '| --- | --- |',
      '| Lookup | $\\lt 0.2\\text{ms}$ |',
    ].join('\n');
    expect(await mdxParseError(source)).toBeNull();
  });

  test('every page of the docs site compiles', async () => {
    expect(await collectMdxErrors()).toEqual([]);
  });
});
