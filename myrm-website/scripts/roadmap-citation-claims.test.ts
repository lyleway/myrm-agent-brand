import { describe, expect, test } from 'bun:test';
import { appendRoadmapCitationViolations } from './roadmap-citation-claims';

function violations(content: string): string[] {
  const errors: string[] = [];
  appendRoadmapCitationViolations(content, 'sample', errors);
  return errors;
}

describe('roadmap citation claims', () => {
  test.each([
    '| **Gap** | pain | **Named Agent 命名空间分桶隔离（#251）** | gain |',
    '| **Gap** | pain | **Hop-by-hop recursive SSRF guard (#559)** | gain |',
    '动态执行租约心跳（Execution Lease Heartbeat，#326）',
    'with cascade resource draining (#324) |',
  ])('flags "%s"', (content) => {
    expect(violations(content)).toHaveLength(1);
  });

  test.each([
    '门禁与回滚入口都在路线图上（#167 / #215 / #478），在那之前请自行备份',
    'both are on the roadmap (#496 / #497 / #498 / #89) and not shipped',
    'これらはロードマップ（#496 / #497 / #498 / #89）にあり、出荷前は主張しません',
    'see issue #7 and the #12 follow-up',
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
