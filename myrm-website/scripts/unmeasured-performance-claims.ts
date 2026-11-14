/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - PERFORMANCE_CLAIM_ALLOWANCES, findPerformanceClaims, findRawPerformanceClaims, appendUnmeasuredPerformanceViolations
 *
 * [POS]
 * 未实测性能宣称的通用门禁：unmeasured-percent-claims.ts 管百分比，本模块管耗时数字（毫秒/微秒、
 * 带估计或区间的秒数）、「N 倍」式提速/降本/压缩倍数，以及「零误杀」「零延迟」这类绝对准确率与绝对时延宣称；
 * validate-docs-slugs.ts、validate-marketing-locales.ts 与 check-marketing-claims.ts 共用。
 */

/**
 * A latency, a speed-up multiple or an absolute such as "zero false positives" or "zero latency" is a
 * measurement claim.
 * Public copy may only carry one when a reproducible measurement or a named source stands behind
 * it, so the gate flags the claim shape and the author either words the mechanism instead or
 * registers the sourced figure in PERFORMANCE_CLAIM_ALLOWANCES.
 *
 * Not claims, and therefore not flagged: configuration values (a timeout, debounce, retry
 * back-off, TTL, polling interval, throttle, tier multiplier, grace period), fenced code and
 * sample output, and plain seconds ("30 seconds") that carry neither an estimate marker nor a range.
 */

const NUM = String.raw`\d+(?:[.,]\d+)?`;
const RANGE_SEP = String.raw`\s?(?:[–~〜～-]|±)\s?`;
const SPAN = String.raw`(?:${NUM}${RANGE_SEP})?${NUM}`;
const MS_UNIT = String.raw`(?:ms|[μµ]s|milliseconds?|microseconds?|毫秒|微秒|ミリ秒|マイクロ秒|밀리초|마이크로초)(?![a-zA-Z])`;
const SEC_UNIT = String.raw`(?:s|sec|seconds?|秒|초)(?![a-zA-Z])`;
const BOUND_BEFORE = String.raw`(?:~|≈|about |around |roughly |approximately |under |within |less than |<=?\s?|&lt;|≤|约|約|약 ?|低于|不到)\s?`;
const BOUND_AFTER = String.raw`\s?(?:以内|以內|이내|未満|미만|内|以下|이하)`;

/**
 * Every millisecond or microsecond figure; seconds only when estimated, bounded or given as a
 * range; and "sub-second" style bounds, which state a latency without a number.
 */
const TIME_PATTERNS: readonly RegExp[] = [
  new RegExp(String.raw`(?<![\w.,])${SPAN}\s?${MS_UNIT}`, 'giu'),
  new RegExp(
    String.raw`(?<![\w.,])(?:${BOUND_BEFORE}${SPAN}|${NUM}${RANGE_SEP}${NUM})\s?${SEC_UNIT}|(?<![\w.,])${SPAN}\s?${SEC_UNIT}${BOUND_AFTER}`,
    'giu',
  ),
  /\bsub-?(?:second|millisecond)s?\b|亚秒|亚毫秒|サブ秒|서브초/giu,
];

const MULTIPLIER = new RegExp(String.raw`(?<![\w.,])~?${SPAN}\s?(?:[x×]|倍|배)(?![\w])`, 'giu');

/** A multiple only becomes a claim next to a word that says what got faster, cheaper or smaller. */
const EFFECT = new RegExp(
  [
    String.raw`faster|quicker|speed|accelerat|cheaper|\bcosts?\b|reduc|\bcuts?\b|saving|\bsaves?\b|fewer|smaller|compress|memory|bloat|overhead|throughput|latency|footprint|shrink`,
    String.raw`提速|加速|降低|节省|成本|更快|压缩|内存|开销|体积|缩短|倍速|减少|提升|瘦身|膨胀`,
    String.raw`高速|削減|短縮|圧縮|軽減|向上|コスト|メモリ`,
    String.raw`절감|단축|압축|빨라|감소|향상|비용|팽창`,
  ].join('|'),
  'iu',
);

/** Words that mark a number as a configured value or product rule rather than a measured result. */
const CONFIG = new RegExp(
  [
    String.raw`time-?outs?|deadline|debounc|throttl|back-?off|interval|delay|window|\bTTL\b|\bSLO\b|\bSLA\b|budget|\bcaps?\b|capped|limit|poll|retr(?:y|ies)|sleep|\bwaits?\b|waiting|grace|cool-?down|expir|lease|heartbeat|\btick|jitter|configur|setting|threshold|tolerance|settle|animation|duration|\bfade|transition|dwell|stagger|\bevery\b|typing|click|scroll|pauses?|multiplier|\btier|per-?char|safety net|boost|stall|undo|keep-?alive|valid for|retention`,
    String.raw`超时|截止|防抖|消抖|节流|退避|轮询|间隔|窗口|预算|上限|可配置|等待|重试|心跳|宽限|冷却|过期|租约|抖动|阈值|容忍|打字|点击|停顿|滚轮|动画|过渡|时长|周期|倍率|乘子|档位|保活|撤销|有效期`,
    String.raw`タイムアウト|デバウンス|スロットル|スロットリング|バックオフ|間隔|ウィンドウ|待機|リトライ|しきい値|上限|アニメーション|猶予|倍率|キープアライブ|元に戻`,
    String.raw`타임아웃|디바운스|스로틀|백오프|간격|윈도우|대기|재시도|임계|상한|배율`,
  ].join('|'),
  'iu',
);

/** "default 300ms" and "300ms by default" configure; a table row that merely says "Default" does not. */
const DEFAULT_NEAR_NUMBER = new RegExp(
  String.raw`(?:defaults?|默认(?:值)?|既定(?:値)?|기본값?)\s?(?:to |of |is |=|:|：|为|是|は|는|은)?\s?~?${NUM}|${NUM}\s?[^\s\d]{0,12}\s?(?:by default|default|默认|既定|기본)`,
  'iu',
);

/** Absolutes (no false positives, no latency) cannot be measured, so they are claims in any wording. */
const ABSOLUTE_CLAIMS: readonly RegExp[] = [
  /\b(?:zero|0|no)[- ]false[- ](?:positives?|kills?|alarms?|negatives?)\b/gi,
  /(?:零|0 ?)(?:误杀|誤殺|误报|誤報|误伤|誤傷)/g,
  /(?:0|零|zero) ?(?:语法错误|syntax errors?)/gi,
  /誤(?:検知|検出|報)ゼロ|오탐 ?(?:0|제로|없)/g,
  /\b(?:zero|0|null)[- ](?:latency|delay|lag)\b|\bkeine (?:Latenz|Verzögerung)\b/gi,
  /零(?:延迟|延遲|时延|時延|延时|延時|卡顿|卡頓)/g,
  /遅延ゼロ|レイテンシゼロ|ゼロレイテンシ|ゼロ遅延/g,
  /제로 ?레이턴시|지연 ?제로|지연 시간 ?(?:0|제로|없)/g,
];

const CONTEXT_RADIUS = 48;

/**
 * Figures that carry a source or are a configured value the nearby words do not name. `snippet`
 * is the exact text around the figure; the reason names the measurement or the configuration.
 * A figure we measured ourselves needs its method in the sentence (machine, runs, date) and a
 * reason here that says so.
 */
export interface PerformanceClaimAllowance {
  readonly snippet: string;
  readonly reason: string;
}

const INT8_RATIO = 'float32 to int8 is a fixed 4-to-1 byte ratio';
const ARC_AGI_3_RESULT =
  "OpenAI's published ARC-AGI-3 result (https://openai.com/index/how-two-settings-tripled-our-arc-agi-3-scores/)";
const RETRIEVAL_DEADLINE =
  'the proactive pack retrieval deadline (_RETRIEVAL_TIMEOUT_SECONDS = 0.150 in myrm-agent-server app/services/agent/stream_session/proactive_pack.py)';
const PREWARM_JOIN =
  'the turn prewarm join timeout (_DEFAULT_JOIN_TIMEOUT_SECONDS = 0.3 in myrm-agent-server app/services/agent/execution_cache/prewarm/coordinator.py)';
const RENDER_FRAME_DELAY =
  'AdaptiveScheduler frame delay: 16 ms for short text, 50 ms past 500 characters, 100 ms past 2000 (myrm-agent-frontend src/store/chat/adaptiveScheduler.ts)';
const COMPRESSION_INDICATOR_DEBOUNCE =
  'the compression progress indicator debounce (_DEBOUNCE_SECONDS = 3.0 in myrm-agent-harness summarize_processor/guard.py)';
const INTENT_ROUTER_MEASURED =
  'measured on the development machine: scan_dangerous_intent takes about 0.03 ms for a short prompt and 2.7 to 3.1 ms for an 8 KB paste (five runs each)';
const CAPABILITY_GUARD_MEASURED =
  'measured on the development machine; the sentence states the method (range of four runs of 20,000 calls)';
const METRIC_DEFINITION = 'describes what the metric counts (only tool calls that were invoked), not a detector accuracy';
const TUNNEL_STALE_SCAN = 'derived from the two values in the same row: a 60-second stale threshold plus a 30-second scan interval';
const VOICE_HANDOFF =
  'the voice supervisor hand-off timeout (_VOICE_SUPERVISOR_TIMEOUT_S = 15.0 in myrm-agent-server app/api/voice/agent_bridge/common.py)';
const WIKI_POLL =
  'the wiki ingest event bus poll interval (poll_interval_seconds = 5.0 in myrm-agent-server app/services/wiki/ingest_events.py)';
const STOP_THINKING_ABORT =
  'the stop-thinking request abort timeout (10_000 ms in myrm-agent-frontend ReasoningProcessAccordion.tsx)';
const EVAL_LAYERS = 'the benchmark re-runs the same sampled tasks in four layers, so the cost is four times the task count by construction';

export const PERFORMANCE_CLAIM_ALLOWANCES: readonly PerformanceClaimAllowance[] = [
  { snippet: 'about 4x physical memory compression', reason: INT8_RATIO },
  { snippet: '约 4x 物理内存压缩', reason: INT8_RATIO },
  { snippet: '약 4배 물리 메모리 압축', reason: INT8_RATIO },
  { snippet: 'About 4x Memory Compression', reason: INT8_RATIO },
  { snippet: 'About 4x Physical Memory Compression', reason: INT8_RATIO },
  { snippet: '约 4x 内存压缩比', reason: INT8_RATIO },
  { snippet: '约 4 倍物理内存压缩比', reason: INT8_RATIO },
  { snippet: 'retrieval past 150ms is dropped for that turn', reason: RETRIEVAL_DEADLINE },
  { snippet: '检索超过 150ms 就放弃本轮注入', reason: RETRIEVAL_DEADLINE },
  { snippet: '검색이 150ms를 넘으면 해당 턴의 주입을 포기', reason: RETRIEVAL_DEADLINE },
  { snippet: 'send joins ≤0.3s', reason: PREWARM_JOIN },
  { snippet: '发送 join ≤0.3s', reason: PREWARM_JOIN },
  { snippet: '조인 전송 ≤0.3초', reason: PREWARM_JOIN },
  { snippet: '(16ms→100ms)', reason: RENDER_FRAME_DELAY },
  { snippet: '输出 Token 减少约 6 倍', reason: ARC_AGI_3_RESULT },
  { snippet: '출력 토큰이 약 6배 감소', reason: ARC_AGI_3_RESULT },
  { snippet: '| Nothing — fast compression completes silently | &lt;3s |', reason: COMPRESSION_INDICATOR_DEBOUNCE },
  { snippet: '| (隐藏) | 无——快速压缩静默完成 | &lt;3s |', reason: COMPRESSION_INDICATOR_DEBOUNCE },
  { snippet: '(about 3 ms for an 8 KB paste on the development machine)', reason: INTENT_ROUTER_MEASURED },
  { snippet: '短提示词耗时远低于 1 毫秒（在开发机上，约 8 KB 的粘贴文本约 3 毫秒）', reason: INTENT_ROUTER_MEASURED },
  {
    snippet:
      'costs about 8–16 μs for a path that does not exist yet and about 50–60 μs when the path exists and must be resolved (range of four runs of 20,000 calls on the development machine)',
    reason: CAPABILITY_GUARD_MEASURED,
  },
  { snippet: 'no false positives from "enabled but never used" memory', reason: METRIC_DEFINITION },
  { snippet: 'offline tunnels are detected and marked within 90 seconds', reason: TUNNEL_STALE_SCAN },
  { snippet: 'a voice turn that runs past ~15 seconds is handed to a background task', reason: VOICE_HANDOFF },
  { snippet: '单次语音回合超过约 15 秒会自动移交后台任务继续执行', reason: VOICE_HANDOFF },
  { snippet: 'compile circuit state (~5s)', reason: WIKI_POLL },
  { snippet: 'compile 熔断状态（约 5s）', reason: WIKI_POLL },
  { snippet: '若后端 10 秒内无响应', reason: STOP_THINKING_ABORT },
  { snippet: 'Cost scales by roughly 4× the sampled tasks', reason: EVAL_LAYERS },
  { snippet: 'コストはサンプル数の約4倍になります', reason: EVAL_LAYERS },
  { snippet: '비용은 샘플 작업 수의 약 4배', reason: EVAL_LAYERS },
  { snippet: '成本約為抽樣任務數的 4 倍', reason: EVAL_LAYERS },
  { snippet: '成本约为抽样任务数的 4 倍', reason: EVAL_LAYERS },
];

export interface PerformanceClaim {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

function allowedSpans(line: string): [number, number][] {
  const spans: [number, number][] = [];
  for (const { snippet } of PERFORMANCE_CLAIM_ALLOWANCES) {
    for (let from = line.indexOf(snippet); from !== -1; from = line.indexOf(snippet, from + snippet.length)) {
      spans.push([from, from + snippet.length]);
    }
  }
  return spans;
}

function isConfigured(line: string, start: number, end: number): boolean {
  const context = line.slice(Math.max(0, start - CONTEXT_RADIUS), end + CONTEXT_RADIUS);
  return CONFIG.test(context) || DEFAULT_NEAR_NUMBER.test(context);
}

/** Every claim shape on the line, before the allowance ledger is applied. */
export function findRawPerformanceClaims(line: string): PerformanceClaim[] {
  const found: PerformanceClaim[] = [];
  const add = (match: RegExpMatchArray): void => {
    const start = match.index ?? 0;
    found.push({ text: match[0].trim(), start, end: start + match[0].length });
  };
  for (const pattern of TIME_PATTERNS) {
    for (const match of line.matchAll(pattern)) {
      if (!isConfigured(line, match.index ?? 0, (match.index ?? 0) + match[0].length)) add(match);
    }
  }
  for (const match of line.matchAll(MULTIPLIER)) {
    const start = match.index ?? 0;
    const context = line.slice(Math.max(0, start - CONTEXT_RADIUS), start + match[0].length + CONTEXT_RADIUS);
    if (EFFECT.test(context) && !isConfigured(line, start, start + match[0].length)) add(match);
  }
  for (const pattern of ABSOLUTE_CLAIMS) {
    for (const match of line.matchAll(pattern)) add(match);
  }
  return found;
}

/** Claims on one line, minus allowed figures; overlapping matches collapse to the earliest one. */
export function findPerformanceClaims(line: string): PerformanceClaim[] {
  const allowed = allowedSpans(line);
  const found = findRawPerformanceClaims(line)
    .filter(({ start, end }) => !allowed.some(([from, to]) => start < to && from < end))
    .sort((a, b) => a.start - b.start);
  return found.filter((claim, i) => i === 0 || claim.start >= found[i - 1].end);
}

/** Markdown fences hold code and sample output, which is not product copy. */
export function appendUnmeasuredPerformanceViolations(content: string, relPath: string, errors: string[]): void {
  const isMarkdown = /\.mdx?$/.test(relPath);
  let inFence = false;
  content.split('\n').forEach((line, index) => {
    if (isMarkdown && /^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    for (const claim of findPerformanceClaims(line)) {
      errors.push(
        `Unmeasured performance claim in ${relPath}:${index + 1} ("${claim.text}"); ` +
          'word the mechanism instead of a figure or an absolute, or register a sourced figure in PERFORMANCE_CLAIM_ALLOWANCES',
      );
    }
  });
}
