# myrm-docs/scripts 模块架构

## 架构概述

Mintlify 文档站的校验门禁与导航维护脚本。校验门禁在 `brand-check.yml` 的 docs-check（PR、推送 `main`、每日定时）与本地运行；`check-docs-symbols.ts`、`check-product-doc-links.ts` 与 `check-doc-count-claims.ts` 需要 `myrm-agent/` 与本仓库并列的布局，docs-check 会先把公开仓库浅克隆到检出目录旁；导航维护脚本仅在导航结构批量变更时运行。

## 文件清单

| 文件 | 地位 | 职责 | I/O/P |
|------|------|------|-------|
| `check-fractal-docs.ts` | 核心 | 分形 `_ARCH.md` + 导航页 + EN/zh 分区对齐、zh 分区不含未登记分区门禁 | ✅ |
| `check-fractal-docs.test.ts` | 测试 | 门禁 smoke test | — |
| `check-doc-references.ts` | 核心 | 架构文档引用门禁：文档里的文件路径、相对链接、`bun run` 脚本名必须存在，每个 `_ARCH.md` 登记所在目录的全部条目；文件清单取工作树现状（已跟踪文件减去已删除文件，再加未跟踪且未忽略的文件）（整个品牌仓，PR 里的 docs-check 运行） | ✅ |
| `check-doc-references.test.ts` | 测试 | 死路径 / 死链接 / 未知脚本名 / 未登记条目的判定单测、已删除但未暂存的文件不算存在 + 全仓无违规 | — |
| `check-private-references.ts` | 核心 | 私有引用门禁：被跟踪文件里不得出现私有规划目录、内部素材文件名、规划条目编号（整个品牌仓，PR 里的 docs-check 运行） | ✅ |
| `check-private-references.test.ts` | 测试 | 匹配形状单测（含贴着中文文字的编号）+ 全仓无命中 | — |
| `check-mdx-syntax.ts` | 核心 | MDX 语法门禁：全部页面用 MDX 编译器（GFM + 行内公式）解析，失败逐页打印「文件:行:列 原因」（PR 里的 docs-check 运行） | ✅ |
| `check-mdx-syntax.test.ts` | 测试 | 裸 `<5ms` / `<=600` / `<http://…>` 被拒并带位置；转义写法通过；全站页面可解析 | — |
| `check-docs-links.ts` | 核心 | 站内链接门禁：任意语言页面的站内链接必须落到真实页面；`docs.json` 须为每个顶层目录配置 `/x/:slug*` → `/docs/x/:slug*` 重定向（站点把页面发布在 `/docs` 下，站内路径靠它落到真实页面）（PR 里的 docs-check 运行） | ✅ |
| `check-product-doc-links.ts` | 核心 | 产品文档链接门禁：并列的 `myrm-agent/` 前端生产代码（不含 `__tests__` 与 `*.test.*`）里每处 `getDocsUrl` 调用的第一个实参必须是字面量页面路径，且该页面在英文与 `zh/` 两套页面里都存在（文档站没有根页面，根路径与带语言前缀的路径都算错误）；调用点用 TypeScript 语法树识别，页面清单复用 `check-docs-links.ts` 的 `pageIds` | ✅ |
| `check-product-doc-links.test.ts` | 测试 | 字面量与非字面量实参、定义/注释/字符串/引用不算调用、JSX 内的调用与行号、页面路径判定、测试目录与测试文件被排除（临时目录夹具）；monorepo 布局下对真实产品代码做全量核对 | — |
| `check-docs-symbols.ts` | 核心 | 符号门禁：文档与官网文案里每个行内代码标识符（函数、类、工具、环境变量、指标、配置键，含 `*` 通配）、以及「符号 + 代码文件」锚点，必须在并列的 `myrm-agent/` 代码、配置或文档文件名中存在，或在 `external-symbols.ts` 登记 | ✅ |
| `external-symbols.ts` | 数据 | 不属于 `myrm-agent/` 的标识符白名单（闭源控制面部署项、发行 compose 变量、竞品、第三方 API、示例取值），每一项登记原因 | — |
| `check-docs-symbols.test.ts` | 测试 | 标识符提取与解析、锚点提取、路径后缀解析、符号整词匹配、白名单理由单测；monorepo 布局下对真实文案做全量核对 | — |
| `check-doc-count-claims.ts` | 核心 | 数量门禁：文档页与官网文案里「N 个渠道 / 提供商 / 工件类型…」这类数量型宣称按 `doc-count-claim-registry.ts` 逐项断言——代码里数出的值等于期望值，中英两套文档页与官网 `locales/{en,zh}.json` 里每一处已登记句式都命中且数字等于期望值（捕获组可以是拼写出来的数词：`six`、`七类`）；代码变了而注册表没跟、措辞改了而句式没跟、捕获读不成数字，都会失败 | ✅ |
| `doc-count-claim-registry.ts` | 数据 | 数量型宣称注册表（概念 → 代码取法 → 期望值 → 文档页与官网文案里的中英句式）：平台类宣称（渠道、提供商、系统指令、记忆类型、地址形态…）写在这里，并汇总设计与安全两个分册；新增或调整宣称只改注册表或对应分册 | ✅ |
| `doc-count-claim-types.ts` | 类型 | 注册表条目的形状（宣称、文档页句式、官网句式）；注册表只放数据，守门脚本与单测只依赖这里的形状 | ✅ |
| `doc-count-claims-design.ts` | 数据 | 设计与工件类宣称分册：工件类型、设计系统模板、信息图布局 / 风格 / 组合 | ✅ |
| `doc-count-claims-security.ts` | 数据 | 安全类宣称分册：子进程环境过滤的名字表（安全名、具名变量、凭据字段、前缀）、MCP 静态预检的危险变量名与前缀族、MCP 配置扫描的威胁类型、技能安装包扫描的类别与规则数 | ✅ |
| `doc-count-anchors.ts` | 数据 | 各分册共用的代码锚点路径前缀（server、frontend、harness、harness 测试、预置技能库） | ✅ |
| `doc-count-numerals.ts` | 核心 | 把句式捕获到的词读成整数：阿拉伯数字、英文数词（zero–twenty）、中文数字（零–九十九）；读不出来返回 undefined，由守门报错而不是当作 0 | ✅ |
| `doc-count-counters.ts` | 核心 | 代码取法的实现：在源文件里按块（字典、列表、枚举）数条目，或累计一个目录下多个源文件里的条目（规则分写在多个文件里，新增文件自动纳入），或数 JSON 清单（可去重、可排除），或数目录里的文件（内容库一个条目一个文件），或取若干清单的并集（同名只算一个：名字表分写在两处、同一类型出现在多个调用点），或取两个取法之差（「全部 N 种」减去满足某条件的），或取若干取法之积（布局数 × 风格数）；锚点缺失或形状变了就抛错，不返回猜测值 | ✅ |
| `check-doc-count-claims.test.ts` | 测试 | 文档页与官网文案各类违规的判定（含拼写数词、读不成数字的捕获）、注册表自洽（id 唯一，每个句式中英都有且恰一个捕获组）（临时目录夹具）；monorepo 布局下对真实页面与官网文案做全量核对 | — |
| `doc-count-counters.test.ts` | 测试 | 块截断（兄弟字典、缩进列表、含空行的枚举）、JSON 取法、目录文件取法（后缀过滤、子目录与同名目录不算、缺目录抛错）、目录文本累计、并集取法（同名只算一次，按捕获组或整段匹配取身份）、差值取法、乘积取法（临时目录夹具） | — |
| `doc-count-numerals.test.ts` | 测试 | 阿拉伯数字、英文数词（不分大小写）、中文数字（十一、二十三、两）与读不成数字的输入 | — |
| `doc-count-test-layout.ts` | 辅助 | 上面两个数量门禁测试共用的夹具：在临时目录里搭一个 monorepo 布局，结束时清理 | ✅ |
| `build-zh-navigation.ts` | 辅助 | 从 EN 导航生成 zh 页面路径列表 | — |

## 运行方式

```bash
cd myrm-docs
bun run dev                      # mint dev
bun run lint                     # 脚本类型检查
bun run validate:fractal-docs
bun run validate:private-refs
bun run validate:mdx             # 需先 bun install
bun run validate:links
bun run validate:product-links   # 需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局
bun run validate:doc-refs
bun run validate:symbols         # 需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局
bun run validate:count-claims    # 需要 myrm-agent/ 与 myrm-agent-brand/ 并列的布局
bun run test
bun run build-zh-nav             # 新增 EN 页面后同步 zh 路径
```

`build-zh-nav` 运行后须人工检查 `docs/zh/**/*.mdx` 是否已翻译，并执行 `myrm-website` 侧 `bun run validate:docs-slugs`。

## 类型检查

`bun run lint` 即 `tsc --noEmit -p scripts/tsconfig.json`，检查本目录全部 `.ts`（门禁与单测），有诊断即失败；`brand-check.yml` 的 docs-check 在装完依赖后、跑校验器之前执行它。Bun 只转译、不检查类型，类型错误只会在这一步暴露。

- 本目录是独立的类型程序，不并进官网的脚本程序：`check-mdx-syntax.ts` 的三条 import（`@mdx-js/mdx`、`remark-gfm`、`remark-math`）按文件位置解析到 `myrm-docs/node_modules`，官网 job 只装 `myrm-website` 的依赖，并入后这三条报 TS2307。
- `scripts/tsconfig.json` 开 `strict`；`isolatedModules` 与 Bun 逐文件转译一致；类型包只有 `@types/bun`，测试模块与 Node 内置模块的类型都来自它；`skipLibCheck` 必须保留，否则 `@types/mdx` 报缺少 `JSX` 命名空间。
- 新增 `.ts` 脚本由 `include` 的 `./**/*.ts` 自动纳入；`typescript` 与 `@types/bun` 是 `package.json` 的开发依赖，版本由 `bun.lock` 锁定。

## 约束

- 新增 `docs/` 或 `docs/zh/` 顶层分区时，须同步更新 `check-fractal-docs.ts` 内 `DOC_SECTIONS` 常量
- orphan MDX 仍以 `validate-docs-slugs.ts` 为 SSOT；本门禁不替代 slug 契约校验
- 正文里的字面小于号写成 `&lt;`（或放进行内代码），网址写成 `[文字](网址)`；托管站只要有一个被改动的页面解析失败，整次推送都不会部署，`validate:mdx` 在推送前拦下这类页面
- 架构文档里的文件路径写成仓库里真实存在的后缀；不在本仓的构建产物与其他仓库的文件，须在 `check-doc-references.ts` 的 `EXTERNAL_FILE_MENTIONS` 里登记原因
- 文档引用代码位置时写 `符号` in `路径`（zh 写 `路径` 的 `符号`），不写行号；`validate:symbols` 逐条核对符号仍在该文件里
- `符号` 与 `路径` 紧邻（连接词见 `check-docs-symbols.ts` 头部，至多隔一个空格）就会被当作锚点；只是并列提到两者时用顿号或逗号隔开
- 产品代码里 `getDocsUrl` 的第一个实参写字面量页面路径（不带 `/docs` 与语言前缀，不是根路径），英文页与 `zh/` 页都必须存在；改名、移动或删除文档页时，`validate:product-links` 会指出仍指向旧路径的产品代码
- 行内代码里的标识符都会被当作对代码的断言：写在围栏代码块外的 snake_case、UPPER_SNAKE、CamelCase、camelCase 名字必须能在 `myrm-agent/` 里找到；确属闭源控制面、发行 compose、竞品或第三方 API 的名字，在 `external-symbols.ts` 按类别登记原因；登记项不再被任何文案使用时门禁报错，须删除该项
- 文档页与官网文案里能从代码数出来的数字（渠道、提供商、工件类型、系统指令、设计系统与信息图条目、条目清单这类「N 个…」），在 `doc-count-claim-registry.ts` 登记：代码取法 + 期望值 + 中英句式（文档页，或官网 `locales/{en,zh}.json`）；新增条目或改了措辞时，`validate:count-claims` 指出要同步的位置。只登记从清单、字面量数组或内容库目录直接数出的数；宣称是「全部 N 种里去掉不满足某条件的」时，用差值取法把条件的代码判定也登记进去，不按名字硬排除；宣称由几个数相乘得来时（21 种布局 × 21 种风格 = 441），用乘积取法把每个因子都登记进去；由登记数推出来的数字（点名几个、「另外 N 个」）不在登记范围，改文案时一并核对；第三方项目的数字（推荐的 MCP 服务器有多少工具）取不到我们的代码，不登记，写成下限（「40+」）而不是写死；测试用例数既不登记也不写进文案（随提交过期，写数据文件里的行数，如「40 种地址形态」）；多张名字表合起来才是一个数时用并集取法（同名只算一个），规则分写在一个目录的多个文件里时用目录文本取法（新增文件自动纳入）；文案把数字拼写出来时（`six prefixes`、`七类记忆`），句式直接捕获数词，守门读成数字，读不成数字的报错；句式要写到排除同处的竞品数字与示例数字，每个句式恰好一个捕获组（只取一个数字），该处每一处命中都必须等于期望值。官网文案里的同类数字若已在 `myrm-website` 的 `marketing-claim-registry.ts` 登记，不在这里重复登记

## 模块依赖

- `docs.json`（POS: Mintlify 站点配置与导航 SSOT）
- `myrm-website/scripts/validate-docs-slugs.ts`（orphan MDX、legacy URL、已撤回宣称、未实测百分比 / 耗时 / 倍数门禁，以及竞品对比页的路线图条目号门禁）
- `myrm-website/package.json`（`check-doc-references.ts` 用其 scripts 核对文档里的脚本名）与 `myrm-website/locales/*.json`（`check-docs-symbols.ts` 读取官网文案；`check-doc-count-claims.ts` 核对其中已登记的数量句式）
- `myrm-agent/` 的 server / frontend / harness 源码、配置与文档文件名（`check-docs-symbols.ts` 由它建成标识符词表；`check-product-doc-links.ts` 只读前端生产代码里的 `getDocsUrl` 调用；`check-doc-count-claims.ts` 只读注册表登记的那些锚点（清单 JSON、字面量数组、字典、枚举、名字表、扫描规则文件、测试数据行、内容库目录）；本地 monorepo 或 docs-check 的浅克隆）
