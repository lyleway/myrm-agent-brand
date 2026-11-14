import { describe, expect, test } from 'bun:test';
import {
  PERCENT_CLAIM_ALLOWANCES,
  appendUnmeasuredPercentViolations,
  findPercentClaims,
  findRawPercentClaims,
} from './unmeasured-percent-claims';

function violations(content: string): string {
  const errors: string[] = [];
  appendUnmeasuredPercentViolations(content, 'sample', errors);
  return errors.join('\n');
}

describe('unmeasured percentage claims', () => {
  test.each([
    'cutting bandwidth by 90% compared to raw VNC',
    'Fast Lane (~30-50% faster)',
    'to save up to 85% context tokens',
    'This reduces response latency by ~30-50% for everyday chat',
    'Prompt caching reduces input token costs by up to 90% when cache hits occur',
    '| **Fast Path** | 90% of pages | 5-10ms |',
    'lightweight metadata (99.8% size drop)',
    '**✅ Pure-Python Lexer (95.9% Coverage)**',
    'regression test; 92% line coverage.',
    'slashing idle token costs by 90%.',
    'with token usage reduced by **83%**',
    'the first real message hits a warm cache, reducing TTFT by up to 52%',
    '"myrmAgent": "50% saved"',
    'roughly 80% fewer manual steps',
    'competitor bug dropped production cache hit to about 57%',
    '节省 90% 空转 Token。',
    '网络带宽较传统 VNC 暴降 90%',
    '重复访问提速 30-50%',
    '内容体积缩减 65–74%（实测）',
    '输入 Token 成本最高可降 90%',
    '读取网页时约少 40–50% Token',
    '99% 的请求瞬间完成分类',
    '| **快速路径** | 90% 页面 | 5-10ms |',
    '系统自动过滤大体积 Base64 图片为轻量元数据（体积减 99.8%）',
    '| 单元测试覆盖 | **115 项测试, 96%** | 未知 |',
    '交互往返轮次降低 50%',
    '竞品同 bug 导致生产 cache hit 暴跌至约 57%',
    'リレー通信コストを 85% 以上削減します',
    '容量65–74%削減（実測）',
    'CPU 消費を 83% 削減した',
    '대역폭 90% 절감',
    '수동 단계가 약 80% 줄어듭니다',
    '연속 상호 작용에서 80% 이상의 토큰 절약',
    '网络抖动 429 → 自动重试 → 成功率 +85%',
    'Initial call cost drops from 8000 tokens to 100 tokens (-99%)',
    'task success rate +35% after the change',
    'follow-up snapshots ↓ 40% in continuous interaction',
    '将复杂长链路 Web 任务的成功率从 ~40% 飙升至 90%+。',
    'task success rate jumped from 40% to 90% after the change',
    'a hit rate of 85.3% on repeated pages',
    '命中率 85.3%',
    'accuracy reaches 97% on the benchmark',
    '正解率が 95% に到達',
    '성공률이 90%로 올랐습니다',
    'revenue surged 120% in a quarter',
    '收入增长 25%',
    '97% accuracy on the held-out set',
    'delivers an 85% hit rate',
    '92% 的命中率',
    '99.9% uptime guaranteed',
    'with 99.99% availability',
    'an uptime of 99.9% across regions',
    '95% accurate on real tasks',
    '50% more accurate than before',
    'a 30% increase in productivity',
    'delivers a 40% boost',
    '35% uplift in retention',
    '可用性达到 99.9%',
    '100% accurate on real tasks',
    '100% reliable in production',
    '100% uptime across regions',
  ])('flags "%s"', (content) => {
    expect(violations(content)).toContain('Unmeasured percentage claim in sample:1');
  });

  test.each([
    'compression starts at 50% and the safety net fires at 90% of the window',
    'coverage is below 95%, sessions are still pending',
    'All tests pass, code coverage > 80%, no new linting errors',
    'a 95% confidence interval over three runs',
    'Statistically significant improvement confirmed at 95% confidence with non-zero-crossing CI',
    '在 95% 置信度下通过配对检验，新版本具备确定性统计优势',
    '95% 信頼度でペア検定に合格し、信頼区間がゼロを跨ぎません',
    '95% 신뢰수준에서 쌍체 검정을 통과하고',
    'Retains 100% full raw observation output for zero-degradation decisions',
    '100% GUI, zero CLI',
    '100% offline self-contained bundle',
    'exponential backoff with ±15% jitter',
    'the control plane sets the CPU quota to 25% of the plan’s CPU allocation',
    'Eco mode multiplies the compression threshold by 0.8',
    '压缩与摘要在 90% 以下让位，仅因空闲过久不会触发 Cache TTL 剪枝',
    '覆盖率低于 95%、仍有会话待索引时附带提示',
    '调用成功率过低（少于 30%，样本 ≥5 次）的技能会被质量复查标记',
    '先将 CPU 降至套餐核数的 25%，继续空闲达到阈值后再进入休眠',
    '已纠正的旧记忆自动降权 90%，不会再被优先召回',
    '呼び出し成功率が低い（30% 未満、標本 5 回以上）スキル',
    'about 18,000 users and 118,000 stars',
    'range wording such as 2×–7× or a 0.86 ratio',
    'the slider runs from 0%-100% and snaps at 25% steps',
    'a 10–20% jitter window is applied to retries',
    '- 25% of the quota is reserved for the system',
    'skills whose success rate falls below 30% are queued for review',
    'a success rate under 30% flags the skill',
    '命中率阈值默认 30%',
    '成功率低于 30% 的技能进入审查',
    'prompts the user when the balance drops below 20%',
    'accuracy is at least 90% before a release is cut',
    'Aligned across Intent (20%), Tool Precision (15%), Execution Correctness (25%)',
    '对齐意图理解（20%）、工具精度（15%）、执行正确性（25%）',
    '(e.g., ≥3 executions, ≥70% success rate) before being shared',
    'a skill needs at least 70% success rate to be shared',
    '技能需满足最低阈值（如 ≥3 次执行、≥70% 成功率）才可共享',
    '至少 70% 成功率才可共享',
    '100% available offline',
    '| **Size Guard** | Maximum 120% growth ratio | Code bloat and complexity creep |',
  ])('keeps "%s"', (content) => {
    expect(violations(content)).toBe('');
  });

  test('a bare 100% coverage statement is still a claim', () => {
    expect(violations('100% Execution Surface Coverage')).toContain('Unmeasured percentage claim');
    expect(violations('核心模块实现 100% 满分语句覆盖。')).toContain('Unmeasured percentage claim');
  });

  test('reports the line of the claim and the matched text', () => {
    const message = violations('intro\nTokens drop by 40% overall\n');
    expect(message).toContain('sample:2');
    expect(message).toContain('drop by 40%');
  });

  test('collapses overlapping matches of one claim into a single violation', () => {
    expect(findPercentClaims('cutting bandwidth by 90% saves 90% of cost')).toHaveLength(2);
    expect(findPercentClaims('this saves 85% fewer tokens')).toHaveLength(1);
  });

  test('every registered allowance excuses its own figure and names a reason', () => {
    for (const { snippet, reason } of PERCENT_CLAIM_ALLOWANCES) {
      expect(reason.length).toBeGreaterThan(10);
      expect(snippet).toMatch(/\d\s?[%％]/);
      expect(violations(`prefix ${snippet} suffix`)).toBe('');
    }
  });

  test('an allowance only excuses its own figure', () => {
    for (const { snippet } of PERCENT_CLAIM_ALLOWANCES) {
      const line = `our engine saves 70% tokens; ${snippet}`;
      expect(findPercentClaims(line).map((c) => c.text)).toEqual(['saves 70%']);
    }
  });

  test('the raw finder reports what the ledger then excuses', () => {
    const line = 'It raised the score from 13.3% to 38.3%';
    expect(findRawPercentClaims(line)).toHaveLength(1);
    expect(findRawPercentClaims('no figure here')).toEqual([]);
    expect(findRawPercentClaims('a 100% offline bundle')).toEqual([]);
  });
});
