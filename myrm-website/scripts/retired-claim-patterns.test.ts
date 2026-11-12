import { describe, expect, test } from 'bun:test';
import { appendRetiredClaimViolations } from './retired-claim-patterns';

function violations(content: string): string {
  const errors: string[] = [];
  appendRetiredClaimViolations(content, 'sample', errors);
  return errors.join('\n');
}

describe('retired claim patterns', () => {
  test.each([
    ['Cuts first-turn tokens by 86%', '86% fewer tokens'],
    ['缓存命中率 97％', '97% cache hit or savings'],
    ['about ~7x more tasks', '~7x tasks'],
    ['任务量提升 7倍', '7x tasks, zh/ja/ko wording'],
    ['Myrm starts at about 1,765 tokens', 'first-turn prompt-token counts'],
    ['Hermes Agent: ~15,520 prompt tokens', 'first-turn prompt-token counts'],
    ['Myrm 2,167, then the rest', 'first-turn prompt-token counts'],
    ['首轮工具披露约 2,167。', 'first-turn prompt-token counts'],
    ['Turn1 ~8,063 토큰 도구 계층', 'first-turn prompt-token counts'],
    ['OpenClaw ~ 18,000', 'first-turn prompt-token counts'],
  ])('flags "%s"', (content, label) => {
    expect(violations(content)).toContain(label);
  });

  test.each([
    'up to 186% faster',
    'a 0.86% error rate',
    'range wording such as 2×–7×',
    'the id 12,167 and the total 2,1678',
    'about 18,000 users and 118,000 stars',
  ])('keeps "%s"', (content) => {
    expect(violations(content)).toBe('');
  });

  test('reports the line of the first match', () => {
    expect(violations('intro\nMyrm uses 1,765 tokens\n')).toContain('sample:2');
  });
});
