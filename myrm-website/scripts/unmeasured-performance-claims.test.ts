import { describe, expect, test } from 'bun:test';
import {
  PERFORMANCE_CLAIM_ALLOWANCES,
  appendUnmeasuredPerformanceViolations,
  findPerformanceClaims,
  findRawPerformanceClaims,
} from './unmeasured-performance-claims';

function violations(content: string, relPath = 'sample'): string {
  const errors: string[] = [];
  appendUnmeasuredPerformanceViolations(content, relPath, errors);
  return errors.join('\n');
}

describe('unmeasured performance claims', () => {
  test.each([
    // Milliseconds and microseconds: any figure that is not configuration.
    'in-process hybrid search under 10ms with zero IPC',
    'Local SQLite direct output (< 2ms)',
    '<0.005ms per-token check overhead',
    'It adds 100-500ms per snapshot',
    'dHash perceptual comparison (~2ms, zero-cost change detection)',
    'resulting in noticeable latency (100–300ms+)',
    'costs about 50–60 μs when the path exists',
    'a lookup finishes in 120 microseconds',
    'checked in &lt;0.2ms with zero extra LLM cost',
    '| **Fast Path** | Default | 5-10ms | Playwright native `ariaSnapshot()` |',
    '关系点查延迟低于 50ms',
    '仅需 2 毫秒完成检测',
    '応答15ms未満で復帰します',
    '응답이 15 밀리초 이내로 끝납니다',
    // Seconds only when estimated, bounded or ranged.
    'TTFT from a 2-5s cold start down to 0.5-1s',
    'a temporary HTTPS URL is generated in ~5–15 seconds',
    'imports external histories within 3 seconds',
    'takes about 30 seconds on a cold start',
    '约 5–15 秒后生成临时 HTTPS 地址',
    '会话が 30〜120 秒空回りすることはありません',
    '| Audio Only | ~1-2s | Via Agent Bridge |',
    // Latency bounds stated without a number.
    'sub-second Quick Lane direct output',
    'Sub-millisecond startup (no container image pull)',
    '亚毫秒级启动（无需拉取容器镜像）',
    'サブ秒原子ロールバック',
    '서브초 Quick Lane 직출',
    // Multiples next to what got faster, cheaper or smaller.
    'it helps you reduce running costs by 10x to 60x',
    'accelerating execution by up to 100x',
    'Ditch the 3× bloat of universal PTC wrappers',
    '5x memory reduction for stealth tasks',
    '帮您将运行成本降低 10 倍到 60 倍',
    '执行速度提升 100 倍',
    '実行コストを 10 倍から 60 倍まで削減します',
    '비용을 3배 절감합니다',
    // Absolute accuracy and latency statements.
    'Zero False Positives for Toolchains',
    'a Dual-Tier Zero False-Positive Funnel',
    'ensures 0 false positives on large tables',
    'zero false-alarm approval cards',
    '大段 SQL/JSON 生成 0 误杀',
    '零误杀原生 Cursor/Claude Code/SDK',
    '双阶零误报漏斗',
    '毫秒响应+0语法错误',
    '誤検知ゼロの承認カード',
    '| **Direct** | Under budget | Full tool schemas loaded upfront | Zero-latency tool calls |',
    'at **zero LLM cost, zero latency, and without touching the prompt cache**',
    'memory retrieval remains intact with zero lag or data loss',
    'the reply continues with slightly less compression quality but zero delay',
    'typing is decoupled from parsing for silky-smooth, 0-latency input',
    '完整 schema 预加载 | 零延迟调用',
    '且零 LLM 成本、零时延、不触碰提示词缓存',
    '使用瀏覽器原生語音合成，零成本零延遲',
    '本文は遅延ゼロで透過',
    'ブラウザ標準の音声合成を使用します。コストゼロ・レイテンシゼロです',
    '기본 브라우저 음성 합성 사용, 제로 레이턴시',
    '무료이며 지연 시간 없음',
    'Verwendet native Browser-Sprachsynthese, keine Kosten und keine Latenz',
    // Latency bounds with a spelled-out number.
    'responds in under a second',
    'finishes within a second even on large repos',
    'completes in less than one second',
    '一秒内完成检测',
    '两秒钟内返回结果',
    // Multiples worded without the "N×" sign.
    '3 times faster than the baseline',
    'three times faster on large repos',
    'ten times the throughput of a polling loop',
    'a 3-fold reduction in token usage',
    'several-fold lower memory use',
    'several times faster on cold repos',
    'twice as fast as the previous release',
    'an order of magnitude faster',
    'orders of magnitude cheaper than a full re-index',
    'Doubles your productivity',
    'triples throughput for batch jobs',
    'cuts costs in half',
    'halves the token usage',
    'cut latency by half',
    'half the memory footprint',
    '效率翻倍',
    '成本直接翻倍',
    '转化率提升数倍',
    '成倍提升复杂决策的上限',
    '成本减半',
    '内存占用折半',
    '性能提升十倍',
    '成本減半',
    'コストを半減できます',
    '処理が数倍速くなります',
    '비용이 절반으로 줄었습니다',
    '처리 속도가 두 배 빨라집니다',
    '비용을 수 배 절감합니다',
    // Absolute availability and durability statements.
    'zero downtime deployments',
    'upgrades with no downtime',
    'guarantees zero data loss',
    'recovers with no data loss',
    '零停机升级',
    '零宕机部署',
    '确保零数据丢失',
    'ゼロダウンタイムで更新します',
    'データ損失ゼロを実現',
    '다운타임 없음',
    '데이터 손실 없음',
  ])('flags "%s"', (content) => {
    expect(violations(content)).toContain('Unmeasured performance claim');
  });

  test.each([
    // Configuration values.
    'a 100ms debounce and a 50ms render wait',
    'throttled to 300ms between updates',
    'retries after a 500ms backoff',
    'the HTTP timeout is 1500ms',
    'polls every 250ms',
    'humanized typing delay of 30–100ms per character',
    'a 90 seconds TTL for cached results',
    'the debounce is 3 seconds, so a ~2s pause never shows the bar',
    '默认 5-10ms 的轮询间隔',
    'default 300ms',
    '300ms by default',
    '再試行は 200ms のバックオフで待機します',
    '타임아웃은 1500ms입니다',
    'archived items stay undoable within 30s',
    '30秒以内なら元に戻せます',
    '源配置保活值低于 5 秒会被忽略',
    // Tier and product multipliers, not speed-ups.
    '| DEGRADED_1 | 2× | Slightly slower updates |',
    'FactTrustPolicy Truth 1.2x/Draft 0.3x/Deprecated 0.1x score multipliers',
    'keep+continue+boost 2x/3x/4x, cap 32768',
    'progressive output budget boost (2x → 3x → 4x)',
    'Retina 2x DPR capture for fine-detail verification',
    '**STANDARD** (e.g. GPT-4o, Claude Sonnet) — 3× WU per token',
    'a 4x tolerance multiplier during active tool calls',
    '1000× paired bootstrap confidence intervals',
    '1.2x available space headroom preflight',
    // Plain seconds and durations that are not estimates.
    'archive items expire after 30 seconds',
    'sends a probe every 4 minutes against the 5-minute TTL',
    'a 600s total wall clock',
    // Numberless idioms stay out of scope; "wait" and "overhead" are not latency figures.
    '毫秒级唤醒与秒级回滚',
    'instant restore with zero-flash cold start',
    '"stat": "Zero wait", "statLabel": "No TLD wait · derived from the domain you already have"',
    '快捷命令零等待，/stop 瞬间生效',
    'zero LLM cost and zero IPC overhead for hybrid search',
    'Zero-LLM direct output of quota diagnostics',
    // Accuracy wording that names a mechanism instead of an absolute.
    'native dev toolchains and wildcard bindings pass through',
    'keeps large SQL tables from being mistaken for repetition',
    // Words that merely look like multiples: counts, idioms, UI gestures and design rules.
    'Double-click a milestone title to rename it',
    'a value containing double quotes is preserved byte for byte',
    'a triple-layer security gate in front of every tool call',
    'network errors are retried up to twice',
    'the same source twice: remove or fix the duplicate row',
    'prevents double agent execution and duplicate LLM costs',
    'doubles as a scratchpad for notes about memory',
    'shows how many times the agent actually called memory tools',
    'the hard timeout is three times its configured timeout_seconds',
    'two halves of the screen share one cost summary',
    // A multiple that is a configured rule: the back-off, retry or interval grows by design.
    'the backoff doubles after each failed retry',
    'the polling interval doubles while the tab is hidden, which saves battery',
    '指数退避倍增休眠间隔（30s → 1m → 2m → 5m）',
    '重试间隔翻倍以节省 Token',
    // Mechanism guarantees and German idioms are outside the gate.
    '配 100 轮就是真实 100 轮，绝不静默减半',
    'Honored literally: 100 rounds is 100 real rounds, never silently halved',
    '消息零丢失：休眠期间收到的消息自动进入队列',
    '数值参数零丢失：大整数精确到每一位',
    'the store switches to in-memory mode with no interruption',
    'Lief {duration} s und damit mehr als doppelt so lange wie der Durchschnitt',
    'restarts without downtime for in-flight requests',
  ])('keeps "%s"', (content) => {
    expect(violations(content)).toBe('');
  });

  test('markdown fences hold sample output and are skipped, locale JSON has no fences', () => {
    const doc = 'intro\n```\nLCP 2460ms needs-improvement\nfirst paint ~1-2s\n```\nBoth 80ms and 2x faster stay in the fence.\n';
    expect(violations(doc, 'guide.mdx')).toContain('guide.mdx:6');
    expect(violations('```\nLCP 2460ms\n```\n', 'guide.mdx')).toBe('');
    expect(violations('```\nLCP 2460ms\n```\n', 'en.json')).toContain('en.json:2');
  });

  test('reports the line of the claim and the matched text', () => {
    const message = violations('intro\nSnapshots take 5-10ms\n');
    expect(message).toContain('sample:2');
    expect(message).toContain('5-10ms');
    expect(message).toContain('PERFORMANCE_CLAIM_ALLOWANCES');
  });

  test('counts each claim once and keeps separate claims separate', () => {
    expect(findPerformanceClaims('reduces latency by 5-10x and answers in under 20ms')).toHaveLength(2);
    expect(findPerformanceClaims('this saves 5-10x of the cost')).toHaveLength(1);
  });

  test('every registered allowance is a real claim shape, excuses itself and names its reason', () => {
    const seen = new Set<string>();
    for (const { snippet, reason } of PERFORMANCE_CLAIM_ALLOWANCES) {
      expect(reason.length).toBeGreaterThan(10);
      expect(seen.has(snippet)).toBe(false);
      seen.add(snippet);
      expect(findRawPerformanceClaims(snippet).length).toBeGreaterThan(0);
      expect(violations(`prefix ${snippet} suffix`)).toBe('');
    }
  });

  test('an allowance only excuses its own figure', () => {
    const line = 'retrieval past 150ms is dropped for that turn, and answers arrive in under 20ms';
    expect(findPerformanceClaims(line).map((c) => c.text)).toEqual(['20ms']);
  });
});
