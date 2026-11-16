/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - UNNAMED_COMPETITOR_ALLOWANCES, findUnnamedCompetitorClaims, findRawUnnamedCompetitorClaims, appendUnnamedCompetitorViolations
 *
 * [POS]
 * 无具名竞品断言门禁：「竞品没有 / 只有……」「多数 Agent 不……」「传统方案……」「朴素 Agent……」「业界唯一」「市场上最……」这类不指名对象的绝对化说法，
 * 读者无从核对，我们也没有出处；对比必须指名并能在竞品仓库或文档里查到，所以门禁只拒绝句式，由作者改成指名的、
 * 带来源的陈述或只写 Myrm 自己的机制；validate-docs-slugs.ts 与 validate-marketing-locales.ts 共用。
 */

/**
 * A sentence that holds "competitors do X", "most agents lack Y", "traditional approaches Z", "naive agents fail",
 * "the only agent that W" or "the most transparent panel in the market" compares Myrm with nobody in particular:
 * no reader can check it and nothing stands behind it. The gate
 * flags the claim shape in English, Chinese, Korean and Japanese; the author either names the product and the
 * source or states only what Myrm does.
 *
 * Not claims, and therefore not flagged: a named product ("Hermes has no GUI"), headings and links that merely
 * contain the word ("Competitor Comparison"), "typical" in a neutral sense ("Typical use"), "traditional" as a
 * language or script name, the Chinese "其他 Agent" (peer sub-agents, migration sources) and fenced code.
 * Sentences that deny the claim shape (a disclaimer, a quoted example) are registered in
 * UNNAMED_COMPETITOR_ALLOWANCES.
 */

const EN_NOUN = String.raw`(?:agents?|assistants?|frameworks?|products?|platforms?|solutions?|systems?|vendors?|tools?|architectures?|apps?|runtimes?)`;
const EN_MOD = String.raw`(?:(?:open-source|cloud|AI|coding|agent|Agent|memory|CLI|desktop|hosted|chat|personal)\s+){0,2}`;
/** Start of a clause: line start, sentence or cell punctuation, or a conjunction that opens a comparison. */
const EN_BOUND = String.raw`(?:^|(?<=[.!?;:|>—–,("“”’)\]*]\s)|(?<=[.!?;:|>—–,("“”’)\]*])|\b(?:that|which|while|whereas|than|unlike|but)\s+)\s*(?:\*\*)?`;
const EN_PREDICATE = String.raw`(?:only|just|merely|simply|either|often|usually|typically|generally|naively|always|never|rarely|market|lack|lacks|miss|skip|skips|force|forces|require|requires|rely|relies|offer|offers|show|shows|ship|ships|treat|treats|make|makes|suggest|suggests|don't|doesn't|cannot|can't|fail|fails|bind|binds|lock|locks|ignore|ignores|leave|leaves|restart|restarts|kill|kills|put|puts|run|runs|do not|does not|have no|has no)`;
const EN_GENERIC_VERB = String.raw`(?:do(?:es)? not|don't|doesn't|cannot|can't|lack|miss|skip|fail|never|only|just|still|support|offer|have|ship|treat|make|require|rely|leave|kill|force|bind|lock|restart|ignore|show|suggest)`;
const EN_COMPARISON_WORD = String.raw`(?:unlike|versus|vs\.?|than|beyond|beats?|crush(?:es)?|outperform(?:s|ing)?|compared (?:to|with)|against)`;
/** An explicit list: a bare "-est" pattern would also read "the request", "the manifest" and "the latest" as claims. */
const EN_SUPERLATIVE = String.raw`(?:most|best|deepest|strongest|safest|fastest|simplest|cheapest|easiest|richest|widest|broadest|smartest|highest|lowest|largest|biggest|smallest|lightest|strictest|greatest|finest|cleanest|tightest|leanest|newest)`;

const EN: readonly RegExp[] = [
  // An unnamed competitor as the subject of a claim.
  new RegExp(String.raw`\b(?:competitors?|rivals?)['’]?s?\s+(?:[\w-]+\s+){0,2}?${EN_PREDICATE}\b`, 'giu'),
  /\bcompetitors?(?:['’]s?)?\s+(?:tools?|agents?|frameworks?|platforms?|orchestration|defaults?)\b/giu,
  // A contrast against unnamed competitors.
  new RegExp(
    String.raw`\b${EN_COMPARISON_WORD}\s+(?:(?:most|many|all|any|other|every|typical|the)\s+)?(?:competitors?|rivals?|competing)\b`,
    'giu',
  ),
  /\bno (?:competitor|rival)s?\b|\b(?:every|all|most|many|some)\s+(?:competitors?|rivals?)\b/giu,
  /\bcompeting\s+(?:[\w-]+\s+)?(?:agents?|assistants?|frameworks?|products?|platforms?|systems?|vendors?|tools?)\b/giu,
  // A generic contrast subject opening a clause or following a comparison word.
  new RegExp(String.raw`${EN_BOUND}(?:most|many|some|typical|traditional|conventional|legacy|other)\s+${EN_MOD}${EN_NOUN}\b`, 'giu'),
  new RegExp(
    String.raw`\b(?:in|for|across|than|unlike|versus)\s+(?:most|some|traditional|conventional|typical)\s+${EN_MOD}${EN_NOUN}\b`,
    'giu',
  ),
  // A pejorative baseline that no reader can identify with a product.
  new RegExp(String.raw`\bnaive\s+${EN_MOD}${EN_NOUN}\b`, 'giu'),
  // A generic contrast subject anywhere in the sentence.
  new RegExp(String.raw`\b(?:most|many|some)\s+${EN_MOD}${EN_NOUN}\s+${EN_GENERIC_VERB}\b`, 'giu'),
  /\b(?:traditional|conventional|typical)\s+(?:[\w-]+\s+){0,2}(?:approach(?:es)?|methods?|solutions?|systems?|frameworks?|products?|tools?|platforms?|agents?|assistants?|architectures?|designs?|implementations?|interfaces?|verifiers?|SaaS|deployments?)\b/giu,
  /\b(?:traditional|conventional)\s+(?:[\w-]+\s+){0,2}workflows?\b/giu,
  /\bcentrali[sz]ed\s+(?:commercial\s+)?(?:agents?|vendors?|platforms?|giants?|assistants?|services?)\b/giu,
  /\bcommon\s+(?:competitor|rival)s?\b|\b(?:competitor|rival)s?\s+(?:failure|pain|weakness|limitation|gap)(?:es|s)?\b/giu,
  // Exclusivity and superlatives.
  /\b(?:ships?|offers?|provides?|delivers?|is|are)\s+the\s+only\b/giu,
  /\bindustry[- ](?:first|leading|exclusive)\b|\bworld[- ]first\b|\bfirst[- ]of[- ]its[- ]kind\b|\bunrivall?ed\b|\bunparalleled\b|\bunmatched\b|\bsecond to none\b/giu,
  /\bthe only (?:one|tool|product|agent|platform|framework|solution|system)\b|\bonly Myrm\b|\bMyrm-only\b|\bno other (?:agent|tool|product|framework|platform|solution|system)s?\b|\bnobody else\b|\bno one else\b/giu,
  /\b(?:Myrm|industry|market)[- ]exclusive\b|\bexclusive (?:to|for) (?:Myrm|MyrmAgent|us)\b|\b(?:our|an?|the|its)\s+exclusive\s+(?:[\w-]+\s+){0,3}?(?:snapshot|rollback|engine|technology|design|capability|feature|mechanism|architecture)\b/giu,
  // A superlative that holds against the whole market, or against any product of a kind.
  new RegExp(
    String.raw`\bthe\s+${EN_SUPERLATIVE}\b[^.!?;\n|]{0,60}?\b(?:in|on|across|of)\s+(?:the|any|all)\s+(?:[\w-]+\s+){0,3}?(?:market|industry|space|category)\b`,
    'giu',
  ),
  new RegExp(String.raw`\bthe\s+${EN_SUPERLATIVE}\b[^.!?;\n|]{0,60}?\bof any\s+(?:[\w-]+\s+){0,3}?${EN_NOUN}\b`, 'giu'),
  /\bthe most (?:complete|comprehensive|advanced|powerful|sophisticated|secure|transparent|private|capable)\s+(?:[\w-]+\s+){0,2}?(?:implementations?|platforms?|solutions?|frameworks?|systems?|agents?|assistants?|products?)\b/giu,
];

const ZH_NOUN = String.raw`(?:Agent|agent|智能体|助手|框架|产品|工具|平台|方案|系统|应用|厂商|软件|架构|记忆系统)`;
const ZH_BOUND = String.raw`(?:^|(?<=[。！？；：，、（(|>*"“「]))\s*(?:\*\*)?`;
const ZH_GENERIC = String.raw`(?:多数|大多数|大部分|传统|常见|一般|同类)`;
/**
 * 「其他」在中文文案里常指对等子 Agent、迁移来源或同一 Agent 的其余工具，所以只有句首的「其他 + 产品类名词 + 绝对化谓语」
 * 才算对未指名竞品的断言；「其他 Agent」不当作竞品主语。
 */
const ZH_OTHER_NOUN = String.raw`(?:工具|产品|框架|方案|厂商|助手|记忆系统)`;
const ZH_OTHER_PREDICATE = String.raw`(?:都|普遍|通常|往往|大多|多数|基本|只|仅|没有|没|无|缺|不|必须|需要|依赖|强制|绑定|一律)`;

const ZH: readonly RegExp[] = [
  /(?:竞品|竞争对手|友商|同行)(?:们)?(?:都|普遍|通常|往往|常常|经常|大多|多数|基本|只|仅|还|却|并|没有|没|无|缺|不|要么|必须|需要|依赖|强制|绑定|锁|把|将|让|给|靠|用|做|会|能|已|一般|一律|是|有|喜欢|爱|擅长|主打|宣传|声称|号称)/gu,
  /(?:比|像|对比|相比|不同于|区别于|超越|碾压|胜过|优于|领先|对标)(?:各家|所有|大多数|多数|其他)?(?:竞品|竞争对手|友商|同行)|(?:各家|所有|大多数|多数|普遍|多家)(?:竞品|竞争对手|友商)|竞品(?:式|通病)|无竞品|没有竞品|(?:在|于)(?:竞品|竞争对手|友商|同行)(?:中|里|那边)/gu,
  new RegExp(String.raw`${ZH_BOUND}(?:别人|别家|别的|多数|大多数|大部分|很多|许多|传统|常见|一般|同类)(?:的)?\s?(?:AI ?)?${ZH_NOUN}`, 'gu'),
  new RegExp(String.raw`${ZH_BOUND}(?:其他|其它|其余)(?:的)?\s?(?:AI ?)?${ZH_OTHER_NOUN}(?:们)?\s?${ZH_OTHER_PREDICATE}`, 'gu'),
  new RegExp(String.raw`(?:在|对于|相比|不同于|区别于|而非|不像)${ZH_GENERIC}(?:的)?\s?(?:AI ?)?${ZH_NOUN}`, 'gu'),
  new RegExp(
    String.raw`(?:多数|大多数|大部分|很多|许多|多家)(?:开源|商业|闭源)?\s?(?:AI ?)?${ZH_NOUN}|传统(?:的)?\s?(?:AI ?)?(?:${ZH_NOUN}|方式|做法|工作流|审查者|验证者|界面|聊天界面|熔断器|云端|部署)|中心化(?:大厂|商业)|典型\s?(?:记忆\s?)?(?:SaaS|${ZH_NOUN})|朴素\s?(?:AI ?)?${ZH_NOUN}`,
    'gu',
  ),
  /(?:业界|业内|行业)(?:唯一|首创|首个|首款|首家|领先|顶尖|第一)|全球(?:唯一|首创|首个|首款|首家)|独家|独有|独创|首创|绝无仅有|无出其右|别无二家|唯一(?:一个|一款)?(?:支持|提供|具备|实现|做到)/gu,
  // A superlative that holds against the whole market.
  new RegExp(
    String.raw`(?:市场(?:上|中)|市面上|业界|行业内|同类产品中|所有产品中)[^。！？；\n|]{0,24}?最(?:完整|全面|先进|强大|强|安全|透明|私密|深|广|丰富|可靠|成熟|灵活|严格|高效|快|便宜|省钱|好|优秀|智能|专业|彻底|细|佳(?!实践))`,
    'gu',
  ),
  /最(?:完整|全面|先进|强大|安全|透明|私密|可靠|成熟)的[^。！？；\n|]{0,8}?(?:实现|平台|方案|系统|产品|工具|框架|Agent|助手)/gu,
];

const KO: readonly RegExp[] = [
  /경쟁(?:사|업체|자|\s?제품)(?:는|은|들|이|가|의|들은|들이|들의|과|와|도|만)/gu,
  /타사(?:는|가|의|들|제품)/gu,
  /(?:^|(?<=[.!?;:,—·"“*(]))\s*(?:\*\*)?(?:다른|대부분의|많은|일반적인|기존)\s?(?:AI\s)?(?:에이전트|제품|프레임워크|도구|서비스|메모리 시스템|플랫폼|솔루션)(?:는|은|들은)/gu,
  /(?:전통적인|기존의?)\s?(?:AI\s)?(?:에이전트|제품|프레임워크|도구|서비스|플랫폼|솔루션|방식)(?:는|은|들은)/gu,
  /업계 (?:최초|유일|최고|선도)|세계 최초|유일무이|\(독점\)|독점 기능|독자 기술/gu,
  /(?:시장|업계)(?:에서|내|에서는)\s?[^.\n|]{0,20}?가장/gu,
];

const JA_NOUN = String.raw`(?:AI)?(?:エージェント|製品|ツール|フレームワーク|サービス|システム|プラットフォーム|アーキテクチャ|アシスタント)`;

const JA: readonly RegExp[] = [
  /(?:競合|他社)(?:製品|ツール)?(?:は|のほとんど)|(?:競合|他社)(?:と違|にはない)/gu,
  new RegExp(String.raw`(?:他の|ほとんどの|多くの|従来の|一般的な)${JA_NOUN}(?:は|が|では)`, 'gu'),
  /(?:多くの|ほとんどの|大半の|一部の|従来の|一般的な|典型的な)[^。\n|]{0,24}?(?:エージェント|製品|ツール|フレームワーク|サービス|システム|プラットフォーム|アーキテクチャ|アシスタント|SaaS|構成|ワークフロー|検証者|UI)(?:は|が|では|の)/gu,
  /(?:^|(?<=[|。]))\s*(?:多くは|ほとんどは|大半は)|どこにも(?:ない|無い)|どこも(?:ない|無い)/gu,
  /業界(?:初|唯一|最高|最先端)|世界初|唯一無二|他に類を見ない/gu,
  /(?:市場|業界)(?:で|において|の中で|では)[^。\n|]{0,20}?最も|業界最(?!近)/gu,
];

const CLAIM_SHAPES: readonly RegExp[] = [...EN, ...ZH, ...KO, ...JA];

/**
 * Sentences that contain a claim shape without making the claim. `snippet` is the exact text around the shape;
 * the reason says why the sentence is not a comparison with an unnamed competitor.
 */
export interface UnnamedCompetitorAllowance {
  readonly snippet: string;
  readonly reason: string;
}

const DISCLAIMER = 'a disclaimer that denies the claim shape: it limits what the comparison page asserts';
const NAMED_FINDING =
  'a dated source-read finding about one named product (the Pi cell of the comparison page), not a claim about competitors in general';
const QUOTED_EXAMPLE =
  'quotes the kind of conclusion that needs evidence, as the example the verification playbook is about';
const TUTORIAL_PATTERN =
  'describes how published tutorials set up agent teams (the pattern Myrm replaces), not what a competing product does';

export const UNNAMED_COMPETITOR_ALLOWANCES: readonly UnnamedCompetitorAllowance[] = [
  { snippet: 'a Discord plugin is the only chat surface found', reason: NAMED_FINDING },
  { snippet: 'not a claim that the competitor lacks the capability', reason: DISCLAIMER },
  { snippet: 'not proof that the competitor lacks it', reason: DISCLAIMER },
  { snippet: '并非说竞品不具备该能力', reason: DISCLAIMER },
  { snippet: '不等于竞品没有', reason: DISCLAIMER },
  { snippet: 'better than competitor defaults', reason: QUOTED_EXAMPLE },
  { snippet: '优于竞品默认体验', reason: QUOTED_EXAMPLE },
  { snippet: '常见 Agent Team 教程描述', reason: TUTORIAL_PATTERN },
];

export interface UnnamedCompetitorClaim {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

function allowedSpans(line: string): [number, number][] {
  const spans: [number, number][] = [];
  for (const { snippet } of UNNAMED_COMPETITOR_ALLOWANCES) {
    for (let from = line.indexOf(snippet); from !== -1; from = line.indexOf(snippet, from + snippet.length)) {
      spans.push([from, from + snippet.length]);
    }
  }
  return spans;
}

/** Every claim shape on the line, before the allowance ledger is applied; overlapping matches collapse to the earliest. */
export function findRawUnnamedCompetitorClaims(line: string): UnnamedCompetitorClaim[] {
  const found: UnnamedCompetitorClaim[] = [];
  for (const shape of CLAIM_SHAPES) {
    for (const match of line.matchAll(shape)) {
      const start = match.index ?? 0;
      found.push({ text: match[0].trim(), start, end: start + match[0].length });
    }
  }
  found.sort((a, b) => a.start - b.start);
  return found.filter((claim, i) => i === 0 || claim.start >= found[i - 1].end);
}

/** Claims on one line, minus the sentences registered in the allowance ledger. */
export function findUnnamedCompetitorClaims(line: string): UnnamedCompetitorClaim[] {
  const allowed = allowedSpans(line);
  return findRawUnnamedCompetitorClaims(line).filter(
    ({ start, end }) => !allowed.some(([from, to]) => start < to && from < end),
  );
}

/** Markdown fences hold code and sample output, which is not product copy. */
export function appendUnnamedCompetitorViolations(content: string, relPath: string, errors: string[]): void {
  const isMarkdown = /\.mdx?$/.test(relPath);
  let inFence = false;
  content.split('\n').forEach((line, index) => {
    if (isMarkdown && /^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) return;
    for (const claim of findUnnamedCompetitorClaims(line)) {
      errors.push(
        `Unnamed competitor claim in ${relPath}:${index + 1} ("${claim.text}"); ` +
          'name the product and a source you can point to, or state only what Myrm does; ' +
          'a sentence that merely denies the claim goes in UNNAMED_COMPETITOR_ALLOWANCES',
      );
    }
  });
}
