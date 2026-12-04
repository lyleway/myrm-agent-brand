/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - RETIRED_CLAIM_PATTERNS: 已撤回宣称的正则清单，每条带 label；能力类另带 reason，缺省按「缺测量」报错
 * - appendRetiredClaimViolations: 每条规则取内容中的首个命中，连同行号与原因写入 errors
 *
 * [POS]
 * 已撤回宣称禁止项（未实测的数字、代码里不存在的能力说法）；copy-gates.ts 把它接入官网 locale 与文档站。
 */

interface RetiredClaim {
  pattern: RegExp;
  label: string;
  /** Why the claim is retired; defaults to the missing measurement. */
  reason?: string;
}

const NO_MEASUREMENT = 'it has no reproducible measurement, drop the number';
const NO_MECHANISM = 'the code has no such mechanism, describe what exists instead';

/**
 * First-turn 86% fewer tokens, 97% cache hit and ~7x task throughput have no
 * reproducible measurement behind them, and neither have the first-turn
 * prompt-token counts quoted for Myrm, Hermes Agent and OpenClaw. Feature names
 * (prompt caching, layered compression) are allowed; only these figures are
 * rejected.
 *
 * `(?<![\d.%])` skips longer numbers such as 186% or 0.86%; the `x` form needs
 * the tilde so range wording like "2×–7×" is not flagged. The token counts match
 * as whole comma-grouped numbers, so 12,167 or 2,1678 do not trip them.
 *
 * The programmatic-tool-calling speed and token-saving percentages, the "about
 * half the input tokens" saving of orchestrated execution and the savings range
 * of a third-party engine (Tokenomics Lite) are not reproducible either; the
 * mechanism wording is allowed, the figures are rejected. The percentage forms
 * need the unit word right behind them, so 190% faster or 85%+ Reduction in
 * another metric do not trip them.
 *
 * Prompt-cache hit and lock rates (95%+, 99%+, 100%, "90%+ hit rate"), the savings
 * credited to them (80% of token bills, visual-token or debugging costs, 60%~80% of
 * long-horizon task cost, 60% of retrieval tokens), the 4x token-economics
 * advantage of Brain and Hands, the ~85% token-spend cut of the Frugal recipe, the
 * 70%~90% pre-compaction ratio and the 98% client-side image compression are not
 * measured either. The hit
 * rate a session really got is shown in the chat context panel, so copy describes
 * prefix stability and the rule the code applies (2048px, 4MB, WebP quality 0.82)
 * instead of numbers. Provider-published discounts (90% on a cache hit) and
 * thresholds (compaction starts at 50%, the safety net at 90%) are not covered: the
 * hit-rate forms need a cache or hit-rate word in the same clause, and the saving
 * forms need a bill, task-cost, token or cost noun right next to the figure.
 *
 * A literal "0ms" (instant restore, fast-fail) is never a measured latency; copy
 * says "immediately" instead. The lookbehind skips 10ms, 100ms and 0.5ms.
 *
 * Capabilities the code does not ship are retired the same way: the dynamic
 * execution-lease heartbeat of background queues, the Guarded-Finally busy-state
 * release protocol, a Plans tree per subagent, the preflight sanitizing of API
 * keys, the Agents Hub page, agent governance (idle and overlap checks, merge
 * wizard), the Fleet KPI board with its Pending card, the agent template
 * marketplace and the pain-point assembly wizard of the skill gateway. Copy
 * describes the mechanism that exists instead.
 * The heartbeat form needs "dynamic" or the feature's own name, so ordinary lease
 * or TTL wording is not flagged. An entry is deleted in the commit that ships its
 * mechanism.
 *
 * The skill list is token-budgeted, never zero: the first turn carries a catalog with
 * a size ceiling, so zero-token and ends-context-bloat wording is retired together
 * with three statements about others that the source contradicts (OpenClaw's Skill
 * Workshop has off, propose and auto modes; Hermes loads a skill by name on demand;
 * Hermes /learn also runs from its gateway and dashboard), the claim that every skill
 * change waits for approval (a low-risk, high-confidence change merges on its own),
 * and the migration preview card that compared token use before and after.
 *
 * "Test coverage gated by CI" is retired as well: harness sets fail_under=80, but no
 * workflow runs pytest with --cov and none calls the coverage scripts, so the threshold
 * only binds a coverage run started by hand. Copy leaves coverage out; the entry is
 * deleted in the commit that wires a CI job to evaluate it.
 *
 * Base64 decoding as a scanning step is retired too: the input guard behind user
 * messages and rule files folds leet speak, invisible Unicode and whitespace in its
 * second pass but never decodes Base64, and the skill scanner only flags scripts that
 * call a Base64 decoder. The forms need an obfuscation, scan, detect, injection,
 * Unicode or whitespace word in the same clause, so ordinary Base64 mentions (image
 * payload eviction, `base64 -d` as a shell risk, a skill script calling a decoder)
 * are not flagged; the entry is deleted in the commit that adds a decode pass.
 *
 * Security and isolation wording stays at what the code does. The untrusted ingress
 * fence denies a fixed list of tools when the model calls them: the tools stay
 * registered and every tool outside the list passes, so "physically stripped, removed
 * or blocked" for guests, unpaired, untrusted or non-admin senders and "zero access to
 * privileged tools" are retired. The forms need a sender word in the same clause, so
 * other uses of the word are not flagged. `learning_eligible` is
 * read only by the behavior measurement and a settings count, so it is no physical
 * block on poisoning the long-term memory or the vector index. The mail channel skips
 * automated senders and sends each email to one address: it has no physical immunity
 * for inbound mail, no hop counter, no courtesy-acknowledgement suppression and no
 * approval gate on outgoing mail (draft review is an opt-in topic mode). The session
 * key is `SessionKey` (channel, conversation type, peer, thread, agent), not a
 * 4-tuple physical enclave.
 *
 * Mail addresses stay at what the channel does: it reads and sends through the IMAP
 * and SMTP account the user configures. There is no per-agent address, alias or
 * plus-address routing, no address rename or release window, no custom sending
 * domain or SPF/DKIM management, and nothing extracts or opens a sign-up
 * verification link on its own. Each entry is deleted in the commit that ships its
 * mechanism.
 *
 * Browser element refs are assigned by the browser and bound to the element itself; an
 * action on a ref whose element left the page fails with a clear message and never lands
 * on a replacement, so self-healing locator wording is retired as well.
 *
 * Video comes from the video generation tool and is saved to the media library; myrm-agent
 * has no Remotion or HyperFrames integration, so copy that names either toolchain is retired.
 * The entry is deleted in the commit that ships a timeline renderer.
 *
 * Desktop control wording stays at what the code does. Only macOS delivers the coordinate
 * fallback straight to the target process and refuses when the foreground application
 * changed; Windows and Linux send global input, so background input on all three platforms
 * is retired. After a slow approval the element path re-reads the target application, while
 * the coordinate path only takes a new screenshot and compares nothing, so stale-coordinate
 * protection is retired. The three desktop tool definitions measure about 1,400 tokens in
 * total and no other tool set was measured next to them, so a saving on tool definitions is
 * retired. The restore wait is a fixed 50 ms, so an end to empty-tree crashes is retired, and
 * no declaration count in the channel providers equals 17, so that file-attachment channel
 * count is retired. An entry is deleted in the commit that ships its mechanism or measurement.
 *
 * Connected MCP services are not synced into memory: the sync daemon, the bridge provider, the
 * Integration memory type, its Settings page and the wiki integration-mirror source are gone, and memory
 * has seven types. Copy that names the sync, the bridge or the page is retired; the entry is deleted in
 * the commit that ships such a sync.
 */
export const RETIRED_CLAIM_PATTERNS: ReadonlyArray<RetiredClaim> = [
  { pattern: /(?<![\d.%])86\s*[%％]/, label: '86% fewer tokens' },
  { pattern: /(?<![\d.%])97\s*[%％]/, label: '97% cache hit or savings' },
  { pattern: /~\s*7\s*[x×]/i, label: '~7x tasks' },
  { pattern: /(?<![\d.%])7\s*倍/, label: '7x tasks, zh wording' },
  {
    pattern: /(?<![\d,.])(?:1,765|2,167|15,520|8,063)(?!\d|,\d)|~\s*18,000(?!\d|,\d)/,
    label: 'first-turn prompt-token counts of Myrm, Hermes Agent or OpenClaw',
  },
  {
    pattern:
      /\b2\s*s\s+vs\.?\s+25\s*s\b|25\s*秒降至\s*2\s*秒|(?<![\d.])(?:85\s*[%％]\s*(?:token reduction|fewer tokens)|90\s*[%％]\s*faster)|耗时缩短\s*90\s*[%％]|Token\s*(?:消耗)?(?:降|节省)\s*85\s*[%％]/i,
    label: 'PTC speed or token-saving percentages',
  },
  {
    pattern: /about half the input tokens|再省约一半输入用量/i,
    label: 'orchestrated execution saving about half of the input tokens',
  },
  {
    pattern: /Tokenomics(?: Lite)?[^\n]{0,60}?\d+\s*(?:[–-]\s*\d+\s*)?[%％]/i,
    label: 'Tokenomics Lite savings range',
  },
  {
    pattern:
      /(?<![\d.])(?:95|99|100)\s*[%％]\+?[^\n;；。]{0,28}?(?:cache|缓存)|(?:cache|缓存)[^\n;；。]{0,28}?(?<![\d.])(?:95|99|100)\s*[%％]/i,
    label: 'prompt-cache hit or lock rate of 95%+, 99%+ or 100%',
  },
  {
    pattern:
      /(?:hit rates?|命中率)[^\n;；。]{0,20}?(?<![\d.])(?:80|90)\s*[%％]|(?<![\d.])(?:80|90)\s*[%％]\+?[^\n;；。]{0,28}?(?:hit rates?|命中率)|(?<![\d.])(?:80|90)\s*[%％]\+[^\n;；。]{0,24}?(?:cache|缓存)/i,
    label: 'prompt-cache hit rate of 80%+ or 90%+',
  },
  {
    pattern:
      /(?:token bills?|task costs?|visual token costs?|vision token costs?|iteration costs?)\s[^\n;；。]{0,14}?(?<![\d.])(?:70|80)\s*[%％]|\b(?:saving|saves|cutting|cuts|reducing|reduces)\s(?:up to\s)?(?:60|70|80)\s*[%％]\+?\s[^\n;；。]{0,24}?tokens?\b|(?:降本|省下|立省|成本降低|成本暴降|成本压降|成本直降|支出直降|直降|暴降)[^\n;；。]{0,10}?(?<![\d.])(?:60|70|80)\s*[%％]/i,
    label: 'token-bill or task-cost saving of 60%-80%',
  },
  {
    pattern:
      /(?:pre-?compact|预压缩|compress(?:es|ed|ing)?|压缩)[^\n;；。]{0,30}?(?<![\d.])70\s*[%％]\s*[~～–-]\s*90\s*[%％]/i,
    label: 'pre-compaction ratio of 70%~90%',
  },
  {
    pattern:
      /(?:compress(?:es|ed|ion)?|压缩|速压)[^\n;；。]{0,16}?(?<![\d.])98\s*[%％]/i,
    label: '98% client-side image compression',
  },
  {
    pattern:
      /(?:token bills?|token economic(?:s| advantage)?)[^\n;；。]{0,20}?(?<![\d.])4\s*[x×](?![\w])|(?<![\d.])4\s*[x×](?![\w])[^\n;；。]{0,16}?(?:token economic|经济学|经济优势|economic advantage)|Token\s*账单[^\n;；。]{0,10}?4\s*倍/i,
    label: '4x token-economics advantage of Brain and Hands',
  },
  {
    pattern:
      /(?:cuts?|reduc(?:es?|ing)|lowers?|saves?)\s+(?:the\s+)?token\s+(?:spend|costs?|bills?)\s+by\s+(?:~|about\s+|up to\s+)?85\s*[%％]|Token\s*(?:账单|成本|费用)[^\n;；。，,]{0,6}?(?:立降|降低|直降)\s*~?\s*85\s*[%％]/i,
    label: 'Frugal recipe token-spend cut of 85%',
  },
  {
    pattern: /(?<![\d.,])0\s?(?:ms|毫秒)(?![a-z])/i,
    label: 'literal 0ms latency',
  },
  {
    pattern: /Execution Lease Heartbeat|动态(?:执行)?租约心跳|dynamic (?:execution )?lease heartbeats?/i,
    label: 'dynamic execution-lease heartbeat of background queues',
    reason: NO_MECHANISM,
  },
  {
    pattern: /Guarded[-\s]Finally/i,
    label: 'Guarded-Finally busy-state release protocol',
    reason: NO_MECHANISM,
  },
  {
    pattern: /(?:分域|独立|专属)\s*Plans\s*树|(?:scoped|dedicated|independent)\s+Plans?\s+trees?/i,
    label: 'per-agent Plans tree',
    reason: NO_MECHANISM,
  },
  {
    pattern: /Preflight\s+API\s*Key\s*(?:严格清洗|sanitiz)/i,
    label: 'preflight API-key sanitization',
    reason: NO_MECHANISM,
  },
  {
    pattern: /Agents?\s+Hub\b|智能体中心/i,
    label: 'Agents Hub page',
    reason: NO_MECHANISM,
  },
  {
    pattern: /Agent governance|助手治理|merge wizard|合并向导/i,
    label: 'agent governance (health check, overlap detection, merge wizard)',
    reason: NO_MECHANISM,
  },
  {
    pattern: /Fleet\s+(?:KPI|Pending)|Fleet\s*概览|舰队概览/i,
    label: 'Fleet KPI board or Pending card',
    reason: NO_MECHANISM,
  },
  {
    pattern: /Template\s+Marketplace|模板市场/i,
    label: 'agent template marketplace',
    reason: NO_MECHANISM,
  },
  {
    pattern: /pain-point[- ](?:driven|wizard)|Bottleneck Alignment|痛点(?:驱动|对齐|向导|装配)|痛点起点/i,
    label: 'pain-point agent assembly wizard',
    reason: NO_MECHANISM,
  },
  {
    pattern: /0 initial token pollution|首轮\s*0\s*(?:Token\s*)?污染|Zero Turn-1 schema bloat/i,
    label: 'zero first-turn tokens for skills',
    reason: 'the first turn carries a token-budgeted skill catalog, not zero; describe the budget instead',
  },
  {
    pattern:
      /eliminat\w*\s+(?:LLM\s+)?(?:context bloat|Tool Confusion)|ultra-low token consumption|极低\s*Token\s*消耗|告别上下文爆炸|根治\s*Tool Confusion|拒绝上下文爆炸|Zero Context Bloat/i,
    label: 'progressive loading that ends context bloat or tool confusion',
    reason: 'no measurement shows it; describe the bounded catalog and on-demand loading instead',
  },
  {
    pattern: /On\/off toggle only|仅布尔开关/i,
    label: 'OpenClaw skill learning as an on/off toggle only',
    reason: 'OpenClaw ships Skill Workshop with off, propose and auto modes and a review page',
  },
  {
    pattern: /Hard Switch \(Error Prone\)|硬切换\s*\(易报错\)/i,
    label: 'Hermes skill loading as an error-prone hard switch',
    reason: 'Hermes lists skills by category and loads a skill by name on demand; state that instead',
  },
  {
    pattern: /Hermes\s+`?\/learn`?\s+requires arguments|Hermes\s+`?\/learn`?\s+必须传参/i,
    label: 'Hermes /learn as argument-only or CLI-only',
    reason: 'Hermes /learn runs from the CLI, the gateway and the dashboard',
  },
  {
    pattern:
      /All background changes still require your approval|所有后台变更仍需你批准|nothing deploys without your say-so|未经你同意，任何技能都不会上线/i,
    label: 'every skill change waits for approval',
    reason: 'a low-risk, high-confidence change merges on its own through the risk gate; describe the gate instead',
  },
  {
    pattern:
      /Token Economics: Compare token usage before and after migration|对比迁移前后的 token 用量/i,
    label: 'migration token-comparison card',
    reason: NO_MECHANISM,
  },
  {
    pattern:
      /coverage\s+(?:is\s+)?(?:gated|enforced)\s+(?:by|in)\s+CI|CI[-\s](?:gated|enforced)\s+(?:test\s+)?coverage|覆盖率?\s*受\s*CI\s*门禁约束|CI\s*覆盖率门禁/i,
    label: 'test coverage gated by CI',
    reason:
      'no workflow of the public myrm-agent harness evaluates a coverage threshold (fail_under only applies to a manual --cov run); leave coverage out of the copy',
  },
  {
    pattern:
      /(?:obfuscat|inject|scan|detect|unicode|whitespace)[^\n;.]{0,80}?Base64[-\s]decod(?:ing|ed)\b|Base64[-\s]decod(?:ing|ed)\b[^\n;.]{0,80}?(?:obfuscat|inject|scan|detect|unicode|whitespace)|(?:混淆|注入|扫|检测|Unicode|空白)[^\n;；。]{0,40}?Base64\s*解码|Base64\s*解码[^\n;；。]{0,40}?(?:混淆|注入|扫|检测|Unicode|空白)/i,
    label: 'Base64 decoding in prompt-injection scanning',
    reason: NO_MECHANISM,
  },
  {
    pattern:
      /physically\s+(?:stripped|removed|blocked)\b[^\n.;]{0,80}?\b(?:guests?|unpaired|untrusted|non-admin)|\b(?:guests?|unpaired|untrusted|non-admin)[^\n.;]{0,80}?physically\s+(?:strip|remov|block|prevent)|zero access to privileged|(?:访客|未配对|陌生人|非管理员|不可信)[^\n；。]{0,80}?物理(?:剥离|阻断|禁止|拦截|下线)|物理(?:剥离|阻断|禁止|拦截)[^\n；。]{0,50}?(?:访客|未配对|陌生人|非管理员|不可信)/i,
    label: 'physical tool stripping or zero privileged access for untrusted senders',
    reason: 'the ingress fence denies the listed tools when the model calls them and leaves other tools open; say that instead',
  },
  {
    pattern:
      /learning_eligible[^\n]{0,60}?(?:vector|向量|long-term memory|长期记忆)|防投毒物理栅栏|物理阻断[^\n；。]{0,40}?(?:Prompt 注入|投毒|污染)|physically\s+block\w*[^\n.;]{0,60}?(?:poison|pollut|inject)/i,
    label: 'learning_eligible as a physical block on memory poisoning',
    reason:
      'the flag is read by behavior measurement and a settings count only; describe the memory compartment and the write scan instead',
  },
  {
    pattern:
      /physically\s+neutraliz|物理免疫|\b4-hop\b[^\n]{0,200}?reply-all|4\s*跳硬拦截|Reply-All\s*门禁|Outbound\s+Reply-All\s+Intercept|X-Myrm-Hop-Count|Strict\s+4-Hop\s+Limit|4\s*跳硬上限|Courtesy\s+Ack|礼貌回执|Outbound\s+Human\s+Approval|出站人机审批门禁/i,
    label: 'physical email immunity, hop limit, courtesy-ack suppression or outbound approval gate',
    reason:
      'the mail channel skips automated senders and sends each email to one address; describe that, and draft review as an opt-in mode',
  },
  {
    pattern:
      /routing_enclave_key|parse_enclave_key|tenant_id,\s*channel,\s*peer_id,\s*agent_profile_id|\b4-?tuple\b[^\n]{0,60}?(?:physical|enclave)|4\s*元组[^\n]{0,30}?(?:物理|飞地)|物理飞地|三重物理|physical\s+(?:session\s+)?enclave/i,
    label: '4-tuple physical session enclave',
    reason: 'the session key is SessionKey (channel, conversation type, peer, thread, agent); describe that instead',
  },
  {
    pattern:
      /(?:every|each)\s+agent\s+(?:gets|has)\s+its\s+own\s+(?:dedicated\s+)?(?:email\s+)?address|Per-Bot\s+Independent\s+Routing|tombstone\s+(?:guarantees?|releases?)|\bBYOD\b|SPF\s*\/\s*DKIM\s+(?:compliance|certification|authentication)|sandbox\s+seats\s+and\s+dedicated\s+email|(?:每个|每只)\s*Agent\s*都有自己的地址|多\s*Bot\s*独立分流|独立别名|加号别名|墓碑回收|企业级\s*SPF|工位与专属邮箱/i,
    label: 'per-agent email address, alias routing, address rename or release, BYOD domain or SPF/DKIM management',
    reason:
      'the email channel connects the IMAP and SMTP account the user configures; no per-agent address, alias, rename or release flow and no sender-domain or DKIM management exists; say that instead',
  },
  {
    pattern:
      /Magic\s*Link\s*Auto|(?:verification|activation|confirmation)\s+(?:e?mails?\s+)?links?\s+extracted|sandboxed\s+browser\s+automatically\s+extracts|邮件激活链接|(?:自动提取|自动识别)[^\n；。]{0,10}(?:激活|验证)\s*(?:URL|链接)|沙箱[^\n；。]{0,10}自动提取链接/i,
    label: 'automatic extraction and activation of sign-up verification links',
    reason:
      'no code extracts or opens a verification link on its own; the agent opens a link with the browser tool only when it decides to, so do not describe a closed-loop sign-up flow',
  },
  {
    pattern:
      /outward\s+(?:identity|passport)|identity\s+today|(?:per-agent|inbound)\s+switch[^\n]{0,60}?trusted|short\s+address[^\n]{0,80}?(?:own\s+domain|derived|stable\s+identifier)|对外身份|对外开关|可信对端名单|今天就有自己的身份|短地址[^\n]{0,40}?(?:自有域名|派生)/i,
    label: 'agent outward identity, inbound trusted-peer gate or a short address on your own domain',
    reason:
      'no code gives an agent an outward identity, a per-agent inbound switch, a trusted-peer list or a short address; a readable public address is designed, not shipped, so say that instead',
  },
  {
    pattern:
      /WebXR|Sherpa-ONNX|OpenWakeWord|Hey\s+Hermes|FaceTime-Style|仿\s*FaceTime|STAR\s+(?:mock\s+)?interview|STAR\s*模拟面试|cadence\s+radar|复盘雷达图|Persona\s+Invariant|人格不变量|In-Call\s+Sandbox|通话中沙箱|通话联动沙箱|Hands-?free\s+Wake\s+Word|免提唤醒|端侧唤醒|Pre-Roll\s+RingBuffer|预拾音环形缓冲|(?:Hardware|硬件(?:级)?)\s*AEC|Thinking\s+Out\s+Loud|大声思考/i,
    label:
      'offline wake-word engine, WebXR spatial audio, FaceTime-style call windows, mock-interview coach, in-call sandbox charting, persona invariant or hardware AEC',
    reason:
      'the code ships none of these; voice starts from the microphone button or the desktop push-to-talk key, and only Discord voice channels take wake words, matched on the transcript; the voice guide lists what exists',
  },
  {
    pattern:
      /(?:next|later)\s+voice\s+session|back\s+in\s+a\s+voice\s+session|下一次语音会话|下次语音会话|回来听结论|session-scoped\s+dedup|会话级去重|without\s+server-side\s+Agent\s+relay|无需服务端\s*Agent\s*中转|reducing\s+CPU\s+overhead|显著降低\s*CPU|zero\s+mouse\s+interception/i,
    label:
      'voice completion announced in a later session, per-window deduplication, tool calls without a server-side agent, or a CPU saving for the pet window',
    reason:
      'a finished voice task is read out only if a voice session is open in its chat at that moment, otherwise it is just posted to the chat; Realtime tool calls other than background-task and reminder calls run in a single-tool agent run on the server; there is no per-window deduplication and no CPU measurement; the voice guide describes what happens',
  },
  {
    pattern: /self[-\s]?healing\s+locators?|SelfHealingLocator|locator_self_healed|自愈[^\n；。，,]{0,4}定位/i,
    label: 'self-healing locator of browser element refs',
    reason:
      'a ref is bound to its element by the browser and an action on a ref whose element left the page fails with a clear message, so no locator heals or guesses a replacement; describe the bound ref and the clear failure instead',
  },
  {
    pattern: /Remotion|HyperFrames/i,
    label: 'code-driven timeline video through Remotion or HyperFrames',
    reason:
      'myrm-agent has no Remotion or HyperFrames integration; video comes from the video generation tool and is saved to the media library, so say that instead',
  },
  {
    pattern:
      /background\s+input\s+on\s+all\s+(?:3|three)\s+platforms|后台静默输入[（(]\s*三平台|三平台[，,]\s*不抢焦点/i,
    label: 'background input on all three platforms',
    reason:
      'only macOS delivers the coordinate fallback straight to the target process and refuses when the foreground application changed; Windows and Linux send global input, so say that instead',
  },
  {
    pattern: /stale[-\s]coordinate\s+(?:guard|protection)|审批延迟自动重验防误点|坐标过期保护/i,
    label: 'stale-coordinate protection after an approval delay',
    reason:
      'after a slow approval the element path re-reads the target application and refuses a gone element, but the coordinate path only takes a new screenshot and compares nothing, so say that instead',
  },
  {
    pattern:
      /(?:saves?|saved|saving|节省|省)\s*(?:~|约)?\s*4,?000\+?\s*tokens?[^\n。.]{0,40}(?:tool\s+definitions?|工具定义|session|会话|request|请求)|4,?000\+?\s*tokens?\s+(?:saved|saving)\b|(?:tool\s+definitions?|工具定义)[^\n。.]{0,40}4,?000\+?\s*tokens?/i,
    label: '4,000 tokens saved on desktop tool definitions',
    reason:
      'the three desktop tool definitions measure about 1,400 tokens in total and no other tool set was measured next to them, so drop the saving',
  },
  {
    pattern:
      /loaded\s+on\s+demand\s+when\s+intent\s+is\s+detected|检测到意图时按需加载|saves?\s+approximately\s+4,?000\s+tokens?\s+per\s+turn|每轮可节省约\s*4,?000\s*Token/i,
    label: 'tools loaded on demand when intent is detected, saving 4,000 tokens per turn',
    reason:
      'Myrm has no tool-level deferred loading: every mounted tool, computer use included, is bound on the first turn and its definition is part of every request, and the intent of a turn only narrows which bound tools the model may call, so say how tools are mounted instead',
  },
  {
    pattern: /Cron\s+default\s+is\s+OFF\s*\(discoverable\)|Cron\s*默认关闭[（(]可发现加载[）)]/i,
    label: 'cron tool discoverable on demand while the Cron switch is off',
    reason:
      'cron_manage_tool is mounted only when the Cron switch is on (enable_cron_eager) and bound on the first turn; no discovery step loads it otherwise, so say that the switch decides instead',
  },
  {
    pattern: /(?:completely|fully)\s+eliminat\w+\s+empty[-\s]tree|彻底告别空树崩溃|空树崩溃/i,
    label: 'empty-tree crashes eliminated by the restore wait',
    reason:
      'the restore waits a fixed 50 ms; a window that renders more slowly can still return an empty tree, and the snapshot then answers with an error message, so say that instead',
  },
  {
    pattern: /\b17\s+channel\s+Bot\s+APIs?|17\s*(?:个)?渠道\s*Bot\s*API/i,
    label: 'file attachments through 17 channel Bot APIs',
    reason:
      'no count of channels that declare file_upload or media equals 17, so name the channels that send file attachments instead of counting them',
  },
  {
    pattern:
      /Integration\s+[Mm]emory|Integrated Memory|MCPBridgeProvider|IntegrationSyncDaemon|IntegrationMemoryService|集成记忆|[Ii]ntegration\s+mirror|集成镜像/,
    label: 'sync of connected MCP services into memory or wiki raw pages (integration memory, bridge provider, integration mirror)',
    reason:
      'the sync of connected MCP services into long-term memory and wiki raw pages was taken offline: no sync daemon, bridge provider, Integration memory type, Settings page or wiki integration-mirror source exists, so describe the seven memory types and the wiki sources that do exist instead',
  },
  {
    pattern: /Server\s+tools\s*(?:≤|<=|>)\s*threshold|服务工具数\s*(?:≤|<=|>)\s*阈值/i,
    label: 'MCP routing decided by a per-server tool-count threshold',
    reason:
      'there is no per-server threshold: MCP servers and OpenAPI services share one 15,000-token schema budget and, when their sum exceeds it, the largest service moves to scripts whole, so state the budget instead',
  },
  {
    pattern:
      /treats\s+every\s+MCP\s+server\s+as\s+a\s+Skill|把每个\s*MCP\s*服务当作一个技能|MCP\s+tools\s+support\s+\*{0,2}deferred\s+loading|撑爆系统提示词，支持\s*\*{0,2}延迟加载/i,
    label: 'every MCP server routed as a Skill, or MCP tools deferred one by one',
    reason:
      'only a server that does not fit the shared schema budget moves to scripts as a Skill and the others are bound as ordinary tools on the first turn; a Skill-routed server is deferred whole and no tool is deferred on its own, so say which route applies when',
  },
  {
    pattern: /Tool\s+Search\s+Prompt\s+Cache\s+Alignment|工具搜索与\s*Prompt\s*缓存对齐|长会话动态工具按需暴露/i,
    label: 'a tool search that exposes dynamic tools on demand',
    reason:
      'Myrm has no tool search or tool catalog: every mounted tool is bound on the first turn, with the core tools first in a fixed order and external tools after them, so describe that ordering instead',
  },
  {
    pattern:
      /NVMe[-\s]*(?:to|直(?:连|通))[-\s]*(?:VRAM|显存)|sparse[-\s]*MoE\s+streaming|稀疏\s*MoE\s*流式|(?:100B\+?|百亿)[^.。\n]{0,40}16\s*GB[^.。\n]{0,12}(?:laptop|笔记本)/i,
    label: 'streaming a large MoE model from NVMe on a small laptop',
    reason:
      'Myrm has no local inference engine: it calls providers and private endpoints over their APIs, so describe bring-your-own-key and private endpoints instead',
  },
  {
    pattern:
      /exchange[-\s]*side\s+hard[-\s]*stop|交易所(?:端)?硬止损|daily\s+drawdown[^.。\n]{0,20}kill\s*switch|日回撤[^。\n]{0,12}(?:熔断|断路)|financial\s+circuit\s+breaker|财务断路器|no-lookahead\s+backtest|无前视回测/i,
    label: 'exchange-side trading risk controls',
    reason:
      'Myrm ships no trading risk-control suite (exchange hard stops, drawdown kill switch, backtest sandbox); describe the approval, diff and rollback gates that exist instead',
  },
  {
    pattern:
      /four-tier\s+cognitive\s+hierarchy|四层认知(?:解耦|层级)|Ebbinghaus\s+decay\s+gate|艾宾浩斯[^。\n]{0,6}(?:门|闸)|causal\s+graph\s+(?:contradiction\s+)?prun|因果图(?:谱)?[^。\n]{0,4}剪枝/i,
    label: 'a four-tier memory hierarchy with an Ebbinghaus decay gate and causal pruner',
    reason:
      'memory has three domains and nine categories, a retention score with protected entries and a conflict queue; there is no four-tier hierarchy, decay gate or causal pruner, so describe those mechanisms instead',
  },
  {
    pattern: /\.myrmpkg/i,
    label: 'the .myrmpkg portable package',
    reason:
      'there is no .myrmpkg format: the whole-app backup is one file that is checked and previewed before a restore, so describe that instead',
  },
  {
    pattern: /\$(?:200|500)\s*\/\s*(?:\$500|mo\b|month)|\$200\+/i,
    label: 'a $200 or $500 monthly price attributed to closed assistants',
    reason:
      'Meta Muse has a free tier with $20 and $100 plans and OpenAI Dots is included in ChatGPT Plus at $20 a month (vendor pages, checked 2026-12-04), so price is not the difference: quote the competitor plan with its date, or compare ownership and data path instead',
  },
  {
    pattern: /harvest(?:ing)?\s+your\s+private\s+life|出卖你的个人隐私/i,
    label: 'accusing closed assistants of harvesting private data',
    reason:
      'Meta states that Muse conversations are not shared with its ad systems, so the data-path difference is who runs the agent and holds the keys, not an accusation we cannot prove',
  },
];

export function appendRetiredClaimViolations(
  content: string,
  relPath: string,
  errors: string[],
): void {
  for (const { pattern, label, reason = NO_MEASUREMENT } of RETIRED_CLAIM_PATTERNS) {
    const match = pattern.exec(content);
    if (match) {
      const line = content.slice(0, match.index).split('\n').length;
      errors.push(`Retired claim (${label}) in ${relPath}:${line}; ${reason}`);
    }
  }
}
