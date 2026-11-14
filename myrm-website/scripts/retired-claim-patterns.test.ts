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
    ['95%+ prompt cache locking cuts token bills by 80%', 'prompt-cache hit or lock rate'],
    ['Golden Prefix with 95%+ persistent cache hits', 'prompt-cache hit or lock rate'],
    ['KV Cache 命中率 99%+', 'prompt-cache hit or lock rate'],
    ['Prompt Cache 100% 锁定', 'prompt-cache hit or lock rate'],
    ['protects 100% cloud KV cache', 'prompt-cache hit or lock rate'],
    ['프롬프트 캐시 접두사를 100% 고정', 'prompt-cache hit or lock rate'],
    ['sustaining a 90%+ Prompt Prefix Cache hit rate', 'prompt-cache hit rate of 80%+ or 90%+'],
    ['keeps Prompt Cache hit rates above 90%', 'prompt-cache hit rate of 80%+ or 90%+'],
    ['Prompt Cache 命中率稳固在 90% 以上', 'prompt-cache hit rate of 80%+ or 90%+'],
    ['Prompt Cache のヒット率を 90% 以上に保ちます', 'prompt-cache hit rate of 80%+ or 90%+'],
    ['实测缓存命中率稳定在 80%+', 'prompt-cache hit rate of 80%+ or 90%+'],
    ['cuts token bills by 80%', 'token-bill or task-cost saving'],
    ['reducing complex task costs by 80%~90%', 'token-bill or task-cost saving'],
    ['slashes vision token costs by up to 80%', 'token-bill or task-cost saving'],
    ['saving 60% retrieval tokens', 'token-bill or task-cost saving'],
    ['降本 80%', 'token-bill or task-cost saving'],
    ['省下 80% 账单', 'token-bill or task-cost saving'],
    ['成本降低 80%~90%', 'token-bill or task-cost saving'],
    ['视觉 Token 支出直降 80%', 'token-bill or task-cost saving'],
    ['长程任务成本压降 60%~80%', 'token-bill or task-cost saving'],
    ['시각적 토큰 비용을 80% 줄입니다', 'token-bill or task-cost saving'],
    ['디버깅 비용을 80% 이상 절감합니다', 'token-bill or task-cost saving'],
    ['Token 支出を 80% まで下げます', 'token-bill or task-cost saving'],
    ['compress context size by 70%~90%', 'pre-compaction ratio of 70%~90%'],
    ['Pre-compact 预压缩 70%~90%', 'pre-compaction ratio of 70%~90%'],
    ['长会话压缩 70%~90%', 'pre-compaction ratio of 70%~90%'],
    ['compressed by 98% on the client side', '98% client-side image compression'],
    ['单图体积速压 98%', '98% client-side image compression'],
    ['98%를 ms 단위로 압축', '98% client-side image compression'],
    ['achieving a 4x token economic advantage', '4x token-economics advantage'],
    ['兼顾顶级推理能力与 4x 经济学优势', '4x token-economics advantage'],
    ['Delegating routine tasks to Hands models cuts token bills by 4x', '4x token-economics advantage'],
    ['总体 Token 账单节省高达 4 倍', '4x token-economics advantage'],
    ['Balanced（4x 经济优势）', '4x token-economics advantage'],
    ['Balanced (4x economic advantage)', '4x token-economics advantage'],
    ['Cuts token spend by ~85% with lightning-fast latency', 'Frugal recipe token-spend cut'],
    ['Frugal: lightweight models, reducing token costs by 85%+;', 'Frugal recipe token-spend cut'],
    ['Token 账单立降 ~85%，执行毫秒级响应', 'Frugal recipe token-spend cut'],
    ['极简轻量，Token 成本降低 85%+；', 'Frugal recipe token-spend cut'],
    ['0ms Fast UI instant restore', 'literal 0ms latency'],
    ['fails in **0ms** instead of retrying', 'literal 0ms latency'],
    ['终端挑战记忆，0 毫秒 快速失败', 'literal 0ms latency'],
    ['background durable queues maintain dynamic lease heartbeats', 'dynamic execution-lease heartbeat'],
    ['后台长任务动态租约心跳防误杀', 'dynamic execution-lease heartbeat'],
    ['动态执行租约心跳（Execution Lease Heartbeat）', 'dynamic execution-lease heartbeat'],
    ['Durable execution lease heartbeats for long-running workflows', 'dynamic execution-lease heartbeat'],
    ['实行 Guarded-Finally 绝对释放', 'Guarded-Finally busy-state release'],
    ['guarded-finally busy state release protocol', 'Guarded-Finally busy-state release'],
    ['各专职 Agent 拥有分域 Plans 树', 'per-agent Plans tree'],
    ['子代理拓扑透明化 + 独立 Plans 树', 'per-agent Plans tree'],
    ['memory buckets and scoped Plans trees', 'per-agent Plans tree'],
    ['Subagent Topology Transparency + Scoped Plan Trees', 'per-agent Plans tree'],
    ['模型路由 Preflight API Key 严格清洗', 'preflight API-key sanitization'],
    ['Preflight API Key sanitization before routing', 'preflight API-key sanitization'],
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
    'Keeps token spend and latency low for routine work.',
    'Tokenomics Lite is a closed-source engine',
    'reduces input token costs by up to 90% when cache hits occur',
    'Prompt 缓存命中时输入 Token 成本最高可降 90%',
    'Prompt Cache auto-breakpoint for Claude/Qwen (90% cost saving on cache hit)',
    'cache hit rate improves from about 60% to about 87% (OpenAI documented figures)',
    'a competitor bug dropped production cache hit to about 57%',
    'compression starts at 50% and the safety net fires at 90% of the window',
    '压缩与摘要在 90% 以下让位，仅因空闲过久不会触发 Cache TTL 剪枝',
    'coverage is below 95%, sessions are still pending',
    'a 95% confidence interval over three runs',
    "progressive output boost (2x → 3x → 4x, bounded by the model's output limit)",
    'About 4x physical memory compression for int8 vectors',
    '| DEGRADED_2 | 4× | Noticeable delay, still responsive |',
    'a 100ms debounce and a 50ms render wait',
    'throttled to 10ms with 0.5ms jitter, see 20ms and 300ms limits',
    'a lease expires after the configured TTL',
    'each run keeps its own Plans panel',
    'Plans 面板按步骤列出进度',
    'the finally block releases the busy flag',
    'API keys are trimmed when pasted into the form',
  ])('keeps "%s"', (content) => {
    expect(violations(content)).toBe('');
  });

  test('tells a retired number from a retired capability', () => {
    expect(violations('Cuts first-turn tokens by 86%')).toContain('drop the number');
    expect(violations('后台长任务动态租约心跳防误杀')).toContain('no such mechanism');
  });

  test('reports the line of the first match', () => {
    expect(violations('intro\nMyrm uses 1,765 tokens\n')).toContain('sample:2');
  });
});
