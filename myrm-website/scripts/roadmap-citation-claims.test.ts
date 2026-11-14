import { describe, expect, test } from 'bun:test';
import { appendRoadmapCitationViolations } from './roadmap-citation-claims';

function violations(content: string): string[] {
  const errors: string[] = [];
  appendRoadmapCitationViolations(content, 'sample', errors);
  return errors;
}

describe('roadmap citation claims', () => {
  test.each([
    '| **Gap** | pain | **A capability (#251)** | gain |',
    '| **缺口** | 痛点 | **一项能力（#420）** | 收益 |',
    'a capability (with detail, #326) |',
    'both are on the roadmap (#123 / #456 / #78) and not shipped',
    '回滚入口都在路线图上（#123 / #456 / #78），在那之前请自行备份',
    'これらはロードマップ（#123 / #456 / #78）にあり、出荷前は主張しません',
  ])('flags "%s"', (content) => {
    expect(violations(content)).toHaveLength(1);
  });

  test.each([
    'both are on the roadmap and not shipped',
    '回滚入口都在路线图上，在那之前请自行备份',
    'これらはロードマップにあり、出荷前は主張しません',
    'see issue #7 and the #12 follow-up',
    'a single-digit reference (#7)',
    'a four-digit reference (#1234)',
    'build #1234) finished',
    'no citation at all',
  ])('keeps "%s"', (content) => {
    expect(violations(content)).toEqual([]);
  });

  test('reports every offending line with its number', () => {
    const errors = violations('ok line\nclaim (#251)\nfine\nclaim （#420）\n');
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain('sample:2');
    expect(errors[1]).toContain('sample:4');
  });
});
