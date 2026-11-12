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
    ['reducing 4 round-trips (<2s vs 25s)', 'PTC speed or token-saving percentages'],
    ['耗时从 25 秒降至 2 秒内', 'PTC speed or token-saving percentages'],
    ['an 85% token reduction', 'PTC speed or token-saving percentages'],
    ['(90% faster, 85% fewer tokens)', 'PTC speed or token-saving percentages'],
    ['耗时缩短 90%、Token 降 85%', 'PTC speed or token-saving percentages'],
    ['Token 消耗节省 85%', 'PTC speed or token-saving percentages'],
    ['orchestrated execution saves about half the input tokens', 'about half of the input tokens'],
    ['编排执行比直连工具再省约一半输入用量', 'about half of the input tokens'],
    ['입력 토큰을 약 절반 정도 절약합니다', 'about half of the input tokens'],
    ['Tokenomics Lite single-layer 8–15%/turn', 'Tokenomics Lite savings range'],
    ['Tokenomics Lite 单层 8–15%/轮', 'Tokenomics Lite savings range'],
  ])('flags "%s"', (content, label) => {
    expect(violations(content)).toContain(label);
  });

  test.each([
    'up to 186% faster',
    'a 0.86% error rate',
    'range wording such as 2×–7×',
    'the id 12,167 and the total 2,1678',
    'about 18,000 users and 118,000 stars',
    'a 190% faster build with a 2s timeout',
    '85%+ Reduction in Parent Notification Tokens',
    'Token 账单立降 ~85%',
    'Tokenomics Lite is a closed-source engine',
  ])('keeps "%s"', (content) => {
    expect(violations(content)).toBe('');
  });

  test('reports the line of the first match', () => {
    expect(violations('intro\nMyrm uses 1,765 tokens\n')).toContain('sample:2');
  });
});
