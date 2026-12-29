# myrm-website/scripts 模块架构

## 文件清单

| 文件 | 地位 | 职责 | I/O/P |
|------|------|------|-------|
| `brand-url-patterns.ts` | 核心 | 禁止 legacy 域名/org 的正则；`copy-gates.ts` 把它接入官网 locale 与文档站 | ✅ |
| `retired-claim-patterns.ts` | 核心 | 已撤回宣称的入口：把数字类与能力类两份清单依次拼成完整清单 `RETIRED_CLAIM_PATTERNS`（报错顺序固定），`appendRetiredClaimViolations` 对每条规则取内容里的首个命中，连同行号与原因报错，区分「缺测量」与「缺机制」；机制落地的那次提交里删掉对应条目；`copy-gates.ts` 把它接入官网 locale 与文档站 | ✅ |
| `retired-claim-types.ts` | 核心 | 撤回宣称清单共用的 `RetiredClaim` 类型，以及「缺测量」「缺机制」两种报错原因 | ✅ |
| `retired-measurement-claims.ts` | 核心 | 数字类撤回宣称（未实测）：首轮 86% 降本、97% 缓存命中、~7× 任务量、Myrm/Hermes/OpenClaw 首轮提示词 token 数、PTC 耗时与 token 节省百分比、编排执行省约一半输入、Tokenomics Lite 节省区间、Prompt Cache 命中/锁定率 95%+·99%+·100%·90%+、由其推出的账单与任务成本节省 60%~80%、手脑配方 4x Token 经济学、极简配方 Token 成本降 85%、预压缩 70%~90%、端侧图片速压 98%、字面量 0ms；报错原因缺省为「缺测量」 | ✅ |
| `retired-capability-claims.ts` | 核心 | 能力类撤回宣称（代码里不存在的机制与相左的事实说法，每条带 reason）：动态执行租约心跳、Guarded-Finally 状态释放协议、子代理独立 Plans 树、Preflight API Key 清洗、智能体中心页、助手治理（闲置/重叠巡检与合并向导）、Fleet KPI 看板与 Pending 卡片、Agent 模板市场、痛点装配向导、测试覆盖受 CI 门禁约束、输入守卫与规则文件扫描做 Base64 解码、不可信发送者的「物理剥离 / 零特权访问」、`learning_eligible` 物理阻断记忆投毒、入站邮件的物理免疫 / 跳数上限 / 礼貌回执静默 / 出站审批门禁、4 元组物理会话飞地、每个 Agent 独立邮箱地址与别名路由 / 改名释放 / 自有发信域名与 SPF·DKIM 管理、邮件激活链接自动提取并点击、Agent 对外身份与逐 Agent 入站开关 / 可信对端名单、由稳定标识派生的短地址与自带域名、浏览器元素引用的自愈定位器、经 Remotion / HyperFrames 的代码驱动时间轴视频、桌面控制的三平台后台输入 / 坐标过期保护 / 工具定义省 4,000 token / 窗口还原等待根除空树崩溃、17 个渠道 Bot API 直发文件附件、检测到意图时按需加载工具并每轮省约 4,000 token，以及 Cron 关闭时「可发现加载 / 识别意图后加载 / 约 0 cron token / Discover on intent」（`cron_manage_tool` 只在开关打开时首轮挂载，没有按意图加载的步骤），以及跨引擎精排门与「重排序」开关（召回没有精排步骤，检索增强只配置嵌入模型） | ✅ |
| `unmeasured-percent-claims.ts` | 核心 | 未实测百分比宣称的通用门禁：「效果词 + 百分数」（省/降/提速/命中率/覆盖率/可用性·uptime/暴跌/「N% 的页面」/「N% increase·boost·uplift·accurate」及中文对应句式）一律拒绝，改写成机制表述；阈值与配置默认值、置信度等统计术语、比较式放行，裸 100% 只在断言覆盖率、准确率、可靠性或可用性时才算宣称；效果词的作用域只在句末的句号处截断，版本号与小数里的点不截断；有公开出处或由配置推出的数字登记在 `PERCENT_CLAIM_ALLOWANCES`（片段 + 来源理由，只放行该片段自己的数字）；`findRawPercentClaims` 给出放行前的原始命中；与 `retired-claim-patterns.ts` 互补（后者按具体已撤回数字，本门禁按句式）；`copy-gates.ts` 把它接入官网 locale、文档站与应用内 locale | ✅ |
| `unmeasured-performance-claims.ts` | 核心 | 未实测性能宣称的通用门禁（百分比之外的另一半）：毫秒/微秒数字、带估计/区间/上界的秒数、「sub-second」类无数字上界、「under a second」「一秒内」类带数字的上界、紧挨提速/降本/压缩词的「N 倍」、不带「×」的倍数说法（3 times faster、several-fold、twice as fast、doubles/halves、in half、an order of magnitude、翻倍/成倍/减半/数倍；紧挨提速降本或效率转化类结果词才算）、「零误杀 / 0 误报」类绝对准确率宣称与「零延迟 / zero latency」「零停机 / zero downtime」「零数据丢失 / zero data loss」类绝对时延、可用性与持久性宣称一律拒绝，改写成机制表述；超时/去抖/重试/TTL/轮询/档位倍率等配置值、按设计加倍的退避/重试/间隔、围栏代码块与无标记的纯秒数放行；有公开出处、由配置常量推出或写明测量方法的数字登记在 `PERFORMANCE_CLAIM_ALLOWANCES`（片段 + 来源理由，只放行该片段自己的数字）；「毫秒级」「秒级」这类不带数字的量级俗语、「零等待」与单个机制的保证（「消息零丢失」「数值参数零丢失」）不在范围内；`copy-gates.ts` 把它接入官网 locale、文档站与应用内 locale | ✅ |
| `unnamed-competitor-claims.ts` | 核心 | 无具名竞品断言门禁：「竞品没有 / 只有……」「多数 Agent 不……」「其他工具需要……」「传统方案……」「业界唯一 / 独家」这类不指名对象的绝对化说法一律拒绝（中英句式：不指名的竞品作主语、对不指名竞品的对比与「在竞品中」、句首与比较词后的泛指对比主语、「the only …」「industry-first」「业界首创」类唯一与最高级、「in the AI agent market」「of any … platform」「市场上最……」类限定在整个市场的最高级、「naive agents」「朴素 Agent」类假想的对照对象；中文「其他」只在句首接产品类名词并带绝对化谓语时命中，「其他 Agent」指对等子 Agent 或迁移来源，不拦）；对比必须指名并能在竞品仓库或文档里查到出处，所以门禁只拒绝句式，由作者改成指名且带来源的陈述，或只写 Myrm 自己的机制；指名的产品（「Hermes has no GUI」）、标题与链接里的「Competitor Comparison」、中性的「Typical use」、竞品调研这类用户自己的任务、围栏代码块放行；否认该句式的句子（免责声明、被引用的示例、描述公开教程的句子）登记在 `UNNAMED_COMPETITOR_ALLOWANCES`（片段 + 理由，只放行该句自己的命中）；门禁只能核对句式，核对不了出处，出处靠作者对照竞品克隆；`findRawUnnamedCompetitorClaims` 给出放行前的原始命中；`copy-gates.ts` 把它接入官网 locale 与文档站 | ✅ |
| `roadmap-citation-claims.ts` | 核心 | 竞品对比页的路线图条目号门禁：`(#251)`、`（#167 / #215 / #478）` 这类括号内的两三位条目号一律拒绝；条目号属于私有规划，贴在能力描述旁等于把待分析的草案当成现货，放在别处则暴露内部路线图的规模与进度，对比页只写「在路线图上」；单位数与四位数不算条目号；`copy-gates.ts` 只对各语言的 `competitor-comparison.mdx` 接线 | ✅ |
| `emphasis-markers.ts` | 核心 | locale 里 `**加粗**` 标记的契约：标记成对（集成列表按 chip 成对），且只出现在经 `<Emphasis>` 渲染的字段（`EMPHASIS_RENDER_SITES`）；给新字段写标记前，先让它的组件走 `Emphasis` 再登记路径；`copy-gates.ts` 只把它接入官网 locale | ✅ |
| `compare-cell-markers.ts` | 核心 | 对比表竞品格的 `_no` / `_yes` 标记契约：组件只把这两个整串值渲染成图标，其余带下划线前缀的文案（译成别的语言的标记、`_no` 后面跟说明）会原样印在页面上，因此一律拒绝；只检查竞品列，行标题与 Myrm 列不检查；validate 脚本共用 | ✅ |
| `native-emoji.ts` | 核心 | locale 文案不得带原生 emoji：各平台渲染不一致，页面用文字或图标组件表达；按行报告默认以 emoji 呈现的字符与把文字符号变成 emoji 的 U+FE0F 选择符，`©`、`™`、箭头与间隔号是普通文字，放行；只扫官网 locale 原文，文档站与应用内 locale 不在其内（`copy-gates.ts` 的接线） | ✅ |
| `test-count-claims.ts` | 核心 | locale 文案不得带逐功能测试计数：写在功能旁的测试数与通过比会随提交过期，每次回归都得重数；按行拒绝带计数词的测试名词（`300+ … tests`、`44 项 pytest`、`语音与后台任务测试 700+ 项`）、紧贴数字的中文测试名词（`534+ 技能安全测试`；数字与「测试」之间隔着「与 / 和 / 及」的是别的计数，不算）、`E2E 7/7` / `2/2 通过` 类通过比、`3 Chrome E2E`、`E2E 6 场景` 与 `N unit + integration`；各领域的汇总口径（`N tests in this area` / `本项相关测试 N 项`）、端口号、功能数量与紧贴数字的尺寸单位（`50K 行测试日志`）放行；所有量词都有上界，恶意长行不拖慢构建；只扫官网 locale 原文，文档站与应用内 locale 不在其内（`copy-gates.ts` 的接线） | ✅ |
| `cp-billing-contract.json` | 核心 | 独立仓 CI 云定价回退（对齐 CP catalog/plans） | — |
| `cloud-pricing-contract.ts` | 核心 | cloud 定价文案（美元价、WU 额度）与 CP `catalog.py`/`plans.py` 数值对账（本地优先读 CP，否则读 contract）；文案所在的官网根可选，默认本官网，夹具测试传临时目录 | ✅ |
| `locale-files.ts` | 核心 | locale JSON 读取（`ROOT`、取自 `src/i18n/config.ts` 的 `LOCALES`、loaders；loaders 的 root 可选，默认官网根）+ 点路径取值与键断言；locale 校验脚本共用 | ✅ |
| `copy-gates.ts` | 核心 | 文案门禁的唯一接线表：按文案面登记各自要跑的门禁与顺序——官网 locale 八道（legacy URL、已撤回宣称、未实测百分比、未实测性能、无具名竞品断言、加粗标记、原生 emoji、逐功能测试计数），文档站五道通用门禁（legacy URL 至无具名竞品断言）外加竞品对比页的路线图条目号，应用内 locale 两道（未实测百分比、未实测性能）；新增、移除或改接一道文案门禁只改这里，接线测试按「文案面 × 门禁」逐格证明该跑的会拦截、不该跑的不跑；validate-marketing-locales.ts、validate-docs-slugs.ts 与 check-marketing-claims.ts 调用 | ✅ |
| `copy-gate-samples.ts` | 辅助 | 文案门禁样例库：每道门禁一条会触发它的样例文案与该门禁自己的报错前缀，接线测试与三个校验脚本的夹具测试共用 | ✅ |
| `scratch-tree.ts` | 辅助 | 夹具测试的临时目录助手：按「相对路径 → 内容」建一棵临时树，在它的根路径上同步运行回调后删除（回调抛错也删除），三个校验脚本的夹具测试与命令行契约测试共用 | ✅ |
| `validate-marketing-locales.ts` | 核心 | locales 键契约（zh/en 全量；`locales/` 只允许 `en.json` 与 `zh.json`）+ 竞品格标记契约；文案扫描（legacy URL / 已撤回宣称 / 未实测百分比 / 耗时 / 倍数 / 无具名竞品断言 / 加粗标记 / 原生 emoji / 逐功能测试计数）委托 `copy-gates.ts`；cloud 定价对账委托 `cloud-pricing-contract.ts`；`collectLocaleViolations(root?)` 收集全部违规，只有直接运行本文件才打印并以非零退出码失败（命令行第一个参数可指定 root），被 import 时不执行 | ✅ |
| `validate-docs-slugs.ts` | 核心 | 营销 slug ↔ Mintlify nav ↔ MDX orphan（en/zh 双语，`docs.json` 的 `navigation.languages` 必须恰为 en、zh）+ 文档文本禁止项扫描（legacy URL、已撤回宣称、未实测百分比 / 耗时 / 倍数、无具名竞品断言；竞品对比页另扫括号内的路线图条目号，一律拒绝）委托 `copy-gates.ts`；zh 竞品对比页另过英文句零容忍门禁；`collectDocsViolations(docsRoot?)` 收集全部违规与摘要行用的页数，只有直接运行本文件才打印并以非零退出码失败（命令行第一个参数可指定 docsRoot），被 import 时不执行 | ✅ |
| `bake-desktop-release.ts` | 核心 | 构建前写入 `public/desktop-release.json` | ✅ |
| `bake-build-info.ts` | 核心 | 构建前写入 `public/build-info.json`（本次构建的提交：Cloudflare Pages 给的 `CF_PAGES_COMMIT_SHA`，没有则取 `git rev-parse HEAD`；不是 40 位提交号就让构建失败） | ✅ |
| `verify-live-build.ts` | 核心 | 发布工作流在部署钩子之后轮询线上 `build-info.json`，等到它的提交等于或晚于标签提交（晚于由 GitHub 比较接口判定）才算发布成功，超时退出 1：Cloudflare Pages 构建失败时线上保持旧版、钩子早已回了 2xx，没有这一步工作流就是绿的 | ✅ |
| `release-website.ts` | 核心 | 本地应急：preflight（claims + build + test）+ push tag（GHA POST Hook）+ `verify:live-build` 等线上站点写着这次的提交，作业没启动或构建失败时以非零退出 | ✅ |
| `marketing-claim-registry.ts` | 核心 | 数量型宣称注册表（概念 → 代码锚点 → 期望值 → 中英官网取数正则）；新增或调整一条数量宣称只改这里，由 `check-marketing-claims.ts` 消费。官网文案里「预配置服务数 / 类别数 / 内联工件类型数 / 设计系统数 / 信息图布局·风格·组合数 / 记忆类型数 / 子进程环境过滤与 MCP 预检的名字数 / MCP 威胁类型数」不在这里：它们要数 JSON 清单、数目录文件、取名字表的并集、差值与乘积，登记在文档侧 `myrm-docs/scripts/doc-count-claim-registry.ts`，由 `validate:count-claims` 核对 | ✅ |
| `monorepo-root.ts` | 核心 | 跨仓校验共用的 monorepo 根目录解析器：依次按 `MYRM_MONOREPO_ROOT`、检出父目录、`.git` worktree `commondir` 追溯主检出父目录定位并列的 `myrm-agent/`（或 `myrm-control-plane/`），让单仓兄弟 worktree 无需硬编码 `myrm-agent-brand` 目录名也能直接运行跨仓门禁；找不到时兜底返回检出父目录由调用方 fail-closed 报错 | ✅ |
| `monorepo-root.test.ts` | 辅助 | `resolveMonorepoRoot` / `resolveGitCommonDir` 单测：覆盖环境变量覆盖、直接父目录并列、子模块兄弟 worktree 经 `.git/modules/<name>` 追溯、独立克隆兄弟 worktree 追溯与无并列仓时的 fail-closed 回退 | — |
| `check-marketing-claims.ts` | 核心 | 营销宣称守门：注册表里的数量型宣称对照并列的 `myrm-agent/…` 代码锚点（默认从本检出读官网文案并经 `monorepo-root.ts` 定位并列 `myrm-agent/`，单仓兄弟 worktree 也可直接运行），中英官网每一处对应数字都要与代码一致、已登记句式必须仍能命中；轮播磁贴的 stat 不得是百分比，官网不得含归属拔高措辞与未交付能力词，公开仓库应用内 locales（`myrm-agent-frontend/locales/*.json`）同样经 `copy-gates.ts` 过未实测百分比与耗时/倍数门禁；`collectClaimViolations(roots?)` 收集全部违规与应用内 locale 文件数，只有直接运行本文件才打印并以非零退出码失败（命令行第一个参数可指定 monorepo 根），被 import 时不执行；锚点不在本仓库里，所以在 `brand-check.yml`（并列检出公开仓库）与 `release:website` 的本地 preflight 运行，不进 `bun run build` | ✅ |
| `check-fractal-docs.ts` | 核心 | 品牌仓 _ARCH 存在 + 核心文件 IOP 门禁 | ✅ |
| `docs-contract.test.ts` | 辅助 | docs-contract locale 单测 | — |
| `desktop-release.test.ts` | 辅助 | desktop-release 解析单测 | — |
| `detect-user-platform.test.ts` | 辅助 | 平台与 Mac 架构检测单测：返回形状、iPadOS 伪装成 macOS 回退未知、WebGL 渲染器判定 Apple Silicon 与 Intel（含 AMD）及其是否需要下载引导；Chromium 架构提示（`userAgentData` 的 arm / x86 确认；缺少 API、被拒、未知值与超过 1 s 上限都保持「未确认」；已落定的提示不留定时器；已确认的平台不再请求提示）；桩住 `navigator`、`document` 与定时器，与纯函数解析测试隔离 | — |
| `baked-manifest-smoke.test.ts` | 辅助 | bake 后 manifest 与 `build-info.json` 冒烟；未 bake 时（PR 检查、新克隆）跳过，`REQUIRE_BAKED_RELEASE=1`（发布流水线）下缺失或为空即失败，`build-info.json` 还必须写着检出的提交 | — |
| `bake-build-info.test.ts` | 辅助 | 构建提交的取值（Cloudflare Pages 给的优先、回退到 git、大小写归一、非提交号拒绝）与 `build-info.json` 的内容 | — |
| `verify-live-build.test.ts` | 辅助 | 线上构建等待：一次读到即返回、旧版时继续轮询直到追上、更晚的提交放行、读不到时继续、超时与分叉都失败并点名两个提交；探针在 1,000 次轮询后抛错，忽略期限的等待会失败而不是卡死 | — |
| `deploy-paths.test.ts` | 辅助 | deploy-paths 单测 | — |
| `release-website.test.ts` | 辅助 | release-website 单测 | — |
| `check-fractal-docs.test.ts` | 辅助 | fractal 门禁单测 | — |
| `detect-browser-locale.test.ts` | 辅助 | 首访 navigator 语言检测单测：支持语种的映射，不支持的浏览器语言与已存的无效 locale 回退默认语种 | — |
| `retired-claim-patterns.test.ts` | 辅助 | 撤回宣称正则的命中与放行（含 Cron 关闭时「可发现加载」类旧说法被标出、改后的新说法放行）、两份清单拼成的完整清单顺序、「缺测量」与「缺机制」报错区分单测 | — |
| `roadmap-citation-claims.test.ts` | 辅助 | 括号内条目号（单个与列表、中英措辞）命中；不带编号的路线图句、单位数、四位数与无括号引用放行；按行报错单测 | — |
| `unmeasured-percent-claims.test.ts` | 辅助 | 句式命中（含可用性/准确率/增幅词）、阈值/比较式/统计术语/「100% 离线可用」放行、重叠合并与允许清单契约单测 | — |
| `unmeasured-performance-claims.test.ts` | 辅助 | 中英句式命中（含不带「×」的倍数、带数字的上界、零停机与零数据丢失）、配置值/档位倍率/按设计加倍的退避/纯秒数/UI 手势与计数用语放行、围栏跳过、重叠计数与允许清单契约（每条都是真实宣称句式、能放行自身、写明理由）单测 | — |
| `unmeasured-percent-vocabulary.test.ts` | 辅助 | 百分比门禁词表契约：每个效果动词/名词、速率名词、比较词与排除词各一条样例（删词即失败），「降至 / 少量」类设置语放行、引用跨度与句末截断（版本号与小数里的点不截断）单测 | — |
| `unmeasured-performance-vocabulary.test.ts` | 辅助 | 性能门禁词表契约：时长单位与上界、带符号与不带符号的倍数、配置词与默认值、按设计加倍的退避、绝对宣称与围栏跳过逐词样例单测 | — |
| `unnamed-competitor-claims.test.ts` | 辅助 | 中英句式命中、指名产品/标题链接/中性「Typical use」/竞品调研任务放行、围栏跳过、重叠计数与允许清单契约（每条都是真实句式、能放行自身、写明理由、只放行自己的句子）单测 | — |
| `unnamed-competitor-vocabulary.test.ts` | 辅助 | 无具名竞品断言英文词表契约：竞品作主语的谓词、对比词、泛指主语的名词与修饰词、句首边界、传统/典型/中心化名词、「naive」假想对照、唯一与最高级、限定在整个市场的最高级（市场范围词、介词与形容词逐词）逐词样例（删词即失败），「competing solutions」这类指同一任务内的备选放行 | — |
| `unnamed-competitor-vocabulary-zh.test.ts` | 辅助 | 无具名竞品断言中文词表契约：竞品/泛指词、「朴素」假想对照、唯一与最高级、限定在整个市场的最高级逐词样例（删词即失败），「其他 + 产品名词 + 谓语」命中与「其他 Agent」「其他」作句中限定词放行，「业界最佳实践」放行 | — |
| `claim-allowances-live.test.ts` | 辅助 | 允许清单保鲜：百分比、性能与无具名竞品断言三张清单的每一条都必须仍在官网文案、文档站或并列检出的应用内 locales 里放行一条真实宣称句式，句子改写或删除后留下的陈旧条目会失败；应用内 locales 缺席时只校验其余条目 | — |
| `emphasis.test.ts` | 辅助 | 加粗标记切分、`Emphasis` 组件渲染与字段登记契约单测 | — |
| `compare-cell-markers.test.ts` | 辅助 | 竞品格标记契约单测：整串 `_no` / `_yes` 与普通文案放行，译成别的语言的标记与带说明的 `_no` 被拒绝，只检查竞品列，缺失或畸形行忽略，各 locale 的现有文案全部可渲染 | — |
| `native-emoji.test.ts` | 辅助 | 原生 emoji 门禁单测：灯泡、放大镜、回形针、对勾与叉、带选择符的盾牌与警告符号被拒绝，版权与商标符号、箭头、间隔号、乘号、CJK 文字与数学符号放行，逐行报告行号 | — |
| `test-count-claims.test.ts` | 辅助 | 逐功能测试计数门禁单测：中英计数句式（含 pytest / vitest 与紧贴数字的中文测试名词）、通过比、E2E 计数与场景数逐类样例被拒绝，各领域汇总口径、端口号、功能数量、隔着连词的维度数、紧贴数字的尺寸单位、表格单元边界与远离数字的 smoke tests 放行，报错带命中片段与行号且每行只报一次，恶意长行保持线性耗时 | — |
| `copy-gates.test.ts` | 辅助 | 文案门禁接线单测：「官网 locale / 文档站 / 应用内 locale」×「九道门禁」共 27 格，每格用该门禁自己的样例证明：该跑的报出自己的错误（删掉一行接线即失败），不该跑的不报；路线图条目号门禁只在各语言的竞品对比页上跑；干净文案在三个文案面都放行 | — |
| `validate-marketing-locales.test.ts` | 辅助 | locales 校验夹具测试：临时目录里放最小的 zh/en locale 与一份多余的 locale 文件，证明官网 locale 门禁、竞品格标记契约与云定价对账都报出自己的错误，locale 各段与 `locales/` 清单都读自传入的 root，缺失的价格、WU 额度与集成列表各报自己的错误；另放一份处处越界的 zh/en locale（清单外的 Bento、对比行、轮播磁贴、用例与 FAQ 条目，超限的 Bento 要点、轮播标签与描述、集成 chip，已撤回的旧段落，与计费目录不符的 WU 额度，两种语言 chip 数不等），逐条证明每条越界规则都报出自己的错误 | — |
| `validate-docs-slugs.test.ts` | 辅助 | 文档站校验夹具测试：临时 Mintlify 项目里证明文档门禁扫描 `docs.json` 与每个页面、路线图条目号门禁只扫竞品对比页，zh 英文句门禁只扫 zh 竞品对比页，导航、页面与移动端枢纽标题都读自传入的 docsRoot，摘要行用的页数与磁盘一致；另放一份偏离契约的 Mintlify 项目（导航只有一种语言且不含营销页、磁盘上有导航外的页面、桌面端页面缺移动端枢纽小节或小节标题的锚点与链接不符），逐条证明导航与标题规则都报出自己的错误 | — |
| `check-marketing-claims.test.ts` | 辅助 | 营销宣称守门夹具测试：临时目录里证明应用内 locale 过未实测百分比与性能两道门禁、不受其他文案面的门禁约束，官网 locale、代码锚点与应用内 locale 目录都读自传入的 roots，摘要行用的应用内 locale 文件数与磁盘一致；另放一份宣称与锚点、官网文案都对不上的树（字面量、求和、目录计数与模式计数四种锚点复现不了期望值，轮播磁贴数字与官网数字和代码不符，已登记句式在文案里消失，官网出现归属拔高措辞与未交付能力词，应用内 locales 目录缺失），逐条证明每种不一致都报出自己的错误 | — |
| `validator-cli.test.ts` | 辅助 | 三个校验脚本的命令行契约：直接运行入口，把根指向有违规的临时目录，进程以退出码 1 失败，stderr 带各自的失败横幅与具体违规行；收集函数的夹具测试看不到打印与退出码，入口丢了 `process.exit` 或横幅它们照样全绿 | — |

## 构建链

`bun run build` → `validate:locales` → `validate:docs-slugs` → `bake:release` → `bake:build-info` → `next build`

CF Pages / 本地 `bun run build` 按序执行 `validate:locales` → `validate:docs-slugs` → `bake:release` → `bake:build-info` → `next build`。`validate:claims` 需要并列的 `myrm-agent/` 锚点，CF Pages 构建与 `website-release.yml` 的单仓检出里没有，因此不进 build：日常由 `brand-check.yml` 并列检出公开仓库后运行，发布前由 `release:website` 的本地 preflight 先于 build 运行。

**部署仅两条路径**（见仓根 `ARCHITECTURE.md`）：

1. `git push origin website-v1.2.0` → GHA `website-release.yml`（`CF_PAGES_DEPLOY_HOOK` 仅 GHA Secret）；钩子之后由 `verify:live-build` 等到线上站点就是这次提交的构建
2. 本地应急：`bun run release:website -- website-v1.2.0`（preflight + push tag，不 POST Hook）

禁止：`wrangler pages deploy`、Vercel、GHA `workflow_dispatch`、本地/跨仓直接 POST Hook。

安全校验（不 push tag）：`bun run release:website:dry-run -- website-v1.2.0 --dry-run`（**禁止**不带 `--dry-run` 跑 release）

## 类型检查

`bun run lint` 依次跑两个类型程序，任何一个有诊断即失败；`brand-check.yml` 的 Typecheck 步骤跑的就是它：

- **站点程序**：站点根的 `tsconfig.json`，覆盖 `src/`、站点根的 TypeScript 文件与 locale JSON，也是 `next build` 检查的范围。
- **脚本程序**：`scripts/tsconfig.json`，继承站点配置，类型包为 `@types/bun`，检查本目录的 TypeScript 文件与它们 import 到的 `src/` 文件。

脚本不并进站点程序：`next build` 会检查站点程序里的全部文件，脚本里的类型错误会因此拦住线上构建。
