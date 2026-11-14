/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - PERCENT_CLAIM_ALLOWANCES, findRawPercentClaims, findPercentClaims, appendUnmeasuredPercentViolations
 *
 * [POS]
 * 未实测百分比宣称的通用门禁：retired-claim-patterns.ts 禁止已撤回的具体数字，本模块禁止这类宣称的句式本身
 * （「节省/降低/提速/更快 … N%」「N% 的页面」「N% 覆盖率」「N% 可用性 / accurate」「N% increase / boost / uplift」）；
 * validate-docs-slugs.ts、validate-marketing-locales.ts 与 check-marketing-claims.ts 共用。
 */

/**
 * A percentage that states a saving, speed-up, size drop, increase, hit rate, coverage, accuracy or
 * uptime is a measurement claim. Public copy may only carry one when a reproducible measurement or a
 * named source stands behind it, so the gate flags the claim shape and the author either
 * words the mechanism instead or registers the sourced figure in PERCENT_CLAIM_ALLOWANCES.
 *
 * Not claims, and therefore not flagged: configuration thresholds and defaults ("compress at
 * 50%", "below 30% with at least 5 samples"), statistical terms ("95% confidence"), and a
 * bare 100% that describes a design property (100% GUI, 100% offline bundle). A 100% statement
 * about coverage, accuracy, reliability or uptime is still a claim.
 */

/**
 * One percentage token, not part of a longer number (186%, 0.86%); a trailing "+" belongs to it.
 * A confidence level ("95% confidence", "95% 置信区间") is a statistical term, not a result.
 */
const PCT = String.raw`(?<![\d.])\d{1,3}(?:\.\d+)?\s?[%％]\+?(?!\s*(?:confidence|CI\b|置信|信[賴頼赖]|신뢰))`;

const EN_EFFECT_VERB = String.raw`(?:rais(?:e|es|ed|ing)|increas(?:e|es|ed|ing)|reduc(?:e|es|ed|ing|tion)|sav(?:e|es|ed|ing|ings)|cut(?:s|ting)?|slash(?:es|ed|ing)?|shav(?:e|es|ed|ing)|trim(?:s|med|ming)?|shrink(?:s|ing)?|lower(?:s|ed|ing)?|decreas(?:e|es|ed|ing)|improv(?:e|es|ed|ing|ement)|boost(?:s|ed|ing)?|speed(?:s|ed|ing)?[- ]?up|faster|quicker|soar(?:s|ed|ing)?|surg(?:e|es|ed|ing)|skyrocket(?:s|ed|ing)?|leap(?:s|ed|ing)?)`;
const EN_EFFECT_NOUN = String.raw`(?:faster|quicker|fewer|less|smaller|cheaper|lower|higher|better|reduction|saving|savings|saved|speedup|improvement|increase|boost|gain|uplift|lift|drop|decrease|shorter|leaner|off|overhead)`;
const EN_EFFECT_FILLER = String.raw`(?:more|token|cost|size|latency|bandwidth|CPU|memory|performance|extra)`;
const EN_COVERAGE_COMPARATOR = String.raw`(?:is\s+|are\s+)?(?:below|above|under|over|exceeds?|at least|[<>≥≤])`;
const ZH_EFFECT_VERB = String.raw`(?:降(?!至|级|权)|减(?!至)|节约|省|缩减|缩短|削减|压降|提升|提高|提速|加速|加快|骤降|暴降|直降|立降|下降|飙升|飙涨|暴涨|猛增|激增|跃升|增长|(?<![至最])少(?!数|量|许|于|於))`;
const ZH_EFFECT_NOUN = String.raw`(?:提速|加速|节省|降低|减少|缩短|更快|更少|更省|更小|提升|提高|缩减|下降|削减|算力|成本|开销|体积|带宽)`;
const JA_KO_EFFECT = String.raw`(?:削減|節約|短縮|向上|高速化|軽減|改善|低減|절감|감소|단축|향상|절약|개선|줄|빨라)`;
const RATE_NOUN_EN = String.raw`(?:(?:success|hit|pass|conversion|retention|error|failure|completion|detection|block(?:ing)?|reuse|adoption|resolution|false[- ]positive|false[- ]negative)\s+rates?|(?:accuracy|recall|precision|uptime|availability|reliability)(?!\s*[(（]\s*\d))`;
const RATE_NOUN_CJK = String.raw`(?:成功率|命中率|准确率|準確率|精确率|精確率|召回率|可用性|可用率|可靠性|稼働率|가용성|신뢰성|通过率|通過率|转化率|轉化率|留存率|错误率|錯誤率|失败率|失敗率|拦截率|攔截率|识别率|識別率|完成率|采纳率|採納率|复用率|複用率|误报率|誤報率|漏报率|漏報率|解决率|解決率|正解率|再現率|エラー率|성공률|적중률|정확도|재현율|통과율|오류율|실패율)`;
// A comparator between a rate and its percentage turns the figure into a threshold ("success rate below 30%").
// "≥70% success rate" and "at least 70% success rate" set a bar; they do not report a result.
const NOT_AFTER_COMPARATOR = String.raw`(?<![<>≥≤]\s?)(?<!\b(?:at least|at most|below|above|under|over|more than|less than)\s)(?<!(?:至少|至多|低于|高于|超过|不足)\s?)`;
// A period ends the scope of a phrase only at a sentence end; the dots in "5.6", "v1.2" and "e.g" stay inside it.
const SCOPE_CHAR = String.raw`(?!\.\s)[^\n;。；]`;
const EN_RATE_GAP = String.raw`(?:(?!\b(?:below|above|under|over|exceeds?|at least|at most|less than|more than|threshold|default)\b|[<>≥≤])${SCOPE_CHAR}){0,40}?`;
const CJK_RATE_GAP = String.raw`(?:(?!低于|低於|高于|高於|少于|少於|多于|多於|大于|大於|小于|小於|不足|不到|不满|不滿|超过|超過|至少|至多|阈值|閾值|门槛|門檻|上限|下限|默认|預設|초과|[<>≥≤])[^\n;。；]){0,14}?`;
// "30% 未満" / "30% 이하" put the comparator after the figure.
const CJK_RATE_TAIL = String.raw`(?!\s*(?:未満|以下|以上|以内|以內|미만|이하|이상|이내))`;

const PATTERN_SOURCES: readonly { source: string; flags: string }[] = [
  // English: effect verb, then the percentage ("cutting bandwidth by 90%", "saves up to 85%").
  { source: String.raw`\b${EN_EFFECT_VERB}\b(?:${SCOPE_CHAR}){0,40}?${PCT}`, flags: 'gi' },
  // English: the percentage, then the effect noun ("30-50% faster", "99.8% size drop").
  { source: String.raw`${PCT}\s*(?:${EN_EFFECT_FILLER}\s+){0,2}${EN_EFFECT_NOUN}\b`, flags: 'gi' },
  { source: String.raw`${PCT}\s+of\s+(?:all\s+)?(?:pages|requests|cases|sites|queries|messages|calls|sessions)\b`, flags: 'gi' },
  { source: String.raw`${PCT}\s+(?:more\s+)?(?:accurate|precise|reliable|efficient|effective|productive)\b`, flags: 'gi' },
  { source: String.raw`\b(?:up to|as much as|as high as)\s*~?${PCT}`, flags: 'gi' },
  { source: String.raw`\b(?:drop(?:s|ped)?|fell|falls?|plung\w+|collaps\w+)\b(?:(?!\b(?:below|under|beneath|less than)\b)${SCOPE_CHAR}){0,40}?${PCT}`, flags: 'gi' },
  // A named rate with its value ("hit rate of 85%", "成功率从 ~40% 飙升至 90%+").
  { source: String.raw`${RATE_NOUN_EN}\b${EN_RATE_GAP}${PCT}`, flags: 'gi' },
  { source: String.raw`${NOT_AFTER_COMPARATOR}${PCT}\s+(?:[\w-]+\s+){0,2}${RATE_NOUN_EN}\b`, flags: 'gi' },
  // Coverage: "95.9% Coverage", "92% line coverage", "coverage of 92%", but not "coverage is below 95%".
  { source: String.raw`${PCT}\s*(?:[\w-]+\s+){0,3}coverage\b`, flags: 'gi' },
  { source: String.raw`\bcoverage(?!\s*${EN_COVERAGE_COMPARATOR})(?:${SCOPE_CHAR}){0,24}${PCT}`, flags: 'gi' },
  // Chinese.
  { source: String.raw`${ZH_EFFECT_VERB}[^\n;。；]{0,19}?${PCT}`, flags: 'g' },
  { source: String.raw`${PCT}\s*[^\n;。；]{0,18}?${ZH_EFFECT_NOUN}`, flags: 'g' },
  { source: String.raw`(?:高达|最高(?:可)?(?:达|降|省|节省)?)\s*~?${PCT}`, flags: 'g' },
  { source: String.raw`${PCT}\s*(?:的)?\s*(?:页面|请求|场景|案例|站点|消息|会话|调用)`, flags: 'g' },
  { source: String.raw`(?:暴跌|骤跌|跌)[^\n;。；]{0,10}?${PCT}`, flags: 'g' },
  { source: String.raw`(?:(?:测试|单元|语句|行|分支|代码)覆盖(?:率)?|覆盖率)(?!\S{0,6}(?:低于|高于|不足|超过|达到|至少|[<>≥≤]))[^\n;。；]{0,20}?${PCT}|${PCT}[^\n;。；]{0,8}覆盖`, flags: 'g' },
  { source: String.raw`${RATE_NOUN_CJK}${CJK_RATE_GAP}${PCT}${CJK_RATE_TAIL}`, flags: 'g' },
  { source: String.raw`${NOT_AFTER_COMPARATOR}${PCT}\s*的?\s*${RATE_NOUN_CJK}`, flags: 'g' },
  // Japanese and Korean.
  { source: String.raw`${JA_KO_EFFECT}[^\n;。；]{0,16}${PCT}|${PCT}[^\n;。；]{0,12}${JA_KO_EFFECT}`, flags: 'g' },
  // A signed or arrowed delta states a change by itself ("success rate +85%", "(-99%)", "↓ 40%");
  // a range ("0%-100%", "10-20%") and a list bullet ("- 25% of the quota") are not deltas.
  { source: String.raw`(?:(?<![\w.%])[+＋\-−–]|[↑↓⬆⬇▲▼]\s?)\d{1,3}(?:\.\d+)?\s?[%％]`, flags: 'g' },
];

const PATTERNS: readonly RegExp[] = PATTERN_SOURCES.map(({ source, flags }) => new RegExp(source, flags));
const PERCENT_ON_LINE = /\d\s?[%％]/;
const PCT_TOKEN = new RegExp(PCT, 'g');
const CLAIM_WORD = /coverage|覆盖|accura|precis|reliab|uptime|availability|准确|精确|可靠|可用性/i;

/**
 * Percentages that carry a source or are arithmetic of stated facts. `snippet` is the exact
 * text around the figure; the reason names the source or the derivation. A figure we measured
 * ourselves does not belong here: publish the benchmark, then register the link.
 */
export interface PercentClaimAllowance {
  readonly snippet: string;
  readonly reason: string;
}

const ARC_AGI_3_RESULT = "OpenAI's published ARC-AGI-3 result (https://openai.com/index/how-two-settings-tripled-our-arc-agi-3-scores/)";
const INT8_RATIO = 'float32 to int8 is a fixed 4-to-1 byte ratio';
const TEAM_BOT_POST = 'attributed in the sentence to the Grok Bot Team Bot post of 2026-11-02';
const VERDICT_THRESHOLD = 'the efficiency-breakthrough verdict threshold (token_diff_pct < -0.15 in harness eval/significance.py)';
const COMPRESSION_START =
  'the 50% marker equals the default compression-start threshold (compress_threshold = max_context_tokens * 0.5 in harness ContextConfig)';

export const PERCENT_CLAIM_ALLOWANCES: readonly PercentClaimAllowance[] = [
  { snippet: '>=15% reduction in token usage', reason: VERDICT_THRESHOLD },
  { snippet: '確定的に 15% 以上削減しました', reason: VERDICT_THRESHOLD },
  { snippet: '확정적으로 15% 이상 절감했습니다', reason: VERDICT_THRESHOLD },
  { snippet: '確定性降低超過 15% 的 Token 消耗', reason: VERDICT_THRESHOLD },
  { snippet: '确定性降低超过 15% 的 Token 消耗', reason: VERDICT_THRESHOLD },
  { snippet: '上下文低於 50% 時模型推理品質最佳且成本最低', reason: COMPRESSION_START },
  { snippet: '上下文低于 50% 时模型推理质量最佳且成本最低', reason: COMPRESSION_START },
  { snippet: 'from 13.3% to 38.3%', reason: ARC_AGI_3_RESULT },
  { snippet: '从 13.3% 提升到 38.3%', reason: ARC_AGI_3_RESULT },
  { snippet: 'by roughly 75% (e.g. a 1024-dim vector', reason: INT8_RATIO },
  { snippet: '约节省 75% 内存', reason: INT8_RATIO },
  { snippet: '60% of messages for', reason: TEAM_BOT_POST },
  { snippet: '剩余空间 50%/20%/10% 分级降低压缩收益线', reason: 'progress-aware compression tiers are configuration, not a gain' },
];

export interface PercentClaim {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

/** A bare 100% names a design property; only coverage, accuracy, reliability and uptime statements keep it a claim. */
function isDesignProperty(matched: string): boolean {
  if (CLAIM_WORD.test(matched)) return false;
  const tokens = matched.match(PCT_TOKEN) ?? [];
  return tokens.length > 0 && tokens.every((token) => /^100(?:\.0+)?\s?[%％]\+?$/.test(token));
}

function allowedSpans(line: string): [number, number][] {
  const spans: [number, number][] = [];
  for (const { snippet } of PERCENT_CLAIM_ALLOWANCES) {
    for (let from = line.indexOf(snippet); from !== -1; from = line.indexOf(snippet, from + snippet.length)) {
      spans.push([from, from + snippet.length]);
    }
  }
  return spans;
}

/** Every claim shape on the line, before the allowance ledger is applied. */
export function findRawPercentClaims(line: string): PercentClaim[] {
  if (!PERCENT_ON_LINE.test(line)) return [];
  const found: PercentClaim[] = [];
  for (const pattern of PATTERNS) {
    for (const match of line.matchAll(pattern)) {
      if (isDesignProperty(match[0])) continue;
      const start = match.index ?? 0;
      found.push({ text: match[0].trim(), start, end: start + match[0].length });
    }
  }
  return found;
}

/** Claims on one line, minus allowed figures; overlapping matches collapse to the earliest one. */
export function findPercentClaims(line: string): PercentClaim[] {
  const raw = findRawPercentClaims(line);
  if (raw.length === 0) return [];
  const allowed = allowedSpans(line);
  const found = raw
    .filter(({ start, end }) => !allowed.some(([from, to]) => start < to && from < end))
    .sort((a, b) => a.start - b.start);
  return found.filter((claim, i) => i === 0 || claim.start >= found[i - 1].end);
}

export function appendUnmeasuredPercentViolations(content: string, relPath: string, errors: string[]): void {
  content.split('\n').forEach((line, index) => {
    for (const claim of findPercentClaims(line)) {
      errors.push(
        `Unmeasured percentage claim in ${relPath}:${index + 1} ("${claim.text}"); ` +
          'word the mechanism instead of a number, or register a sourced figure in PERCENT_CLAIM_ALLOWANCES',
      );
    }
  });
}
