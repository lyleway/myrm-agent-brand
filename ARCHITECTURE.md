# myrm-agent-brand 模块架构

## 架构概述

闭源品牌与文档仓：营销官网与产品文档分目录维护、分托管发布。MIT 开源产品在 [lyleway/myrm-agent](https://github.com/lyleway/myrm-agent)；本仓负责 `myrmagent.ai` 与 `docs.myrmagent.ai`。官网跳转 SaaS（`app.myrmagent.ai`）与文档站经 `deploy-mode.ts` 统一 URL。

文档约定（分形自文档）：仓根 `ARCHITECTURE.md`（整体架构）；跨模块方案 `xxx_SYSTEM.md`（如 `myrm-website/DUAL_PAGE_SYSTEM.md`）；各模块文件夹 `_ARCH.md`（模块文件清单与职责）；核心源码文件头部 `INPUT` / `OUTPUT` / `POS` 注释（文件定位）。**仅仓根允许 `README.md` 作 clone 入口**，子模块不用 README。

## 目录清单

| 路径 | 地位 | 职责 | 部署 |
|------|------|------|------|
| `_ARCH.md` | 核心 | 仓级目录索引（链至 ARCHITECTURE 与子包） | — |
| `README.md` | 入口 | Clone 与常用命令 | — |
| `CONTRIBUTING.md` | 辅助 | 贡献指南（链至 docs 详细说明） | — |
| `ARCHITECTURE.md` | 核心 | 仓级架构 SSOT | — |
| `myrm-website/` | 核心 | Next.js 营销站、下载页、法务页 | Cloudflare Pages → `myrmagent.ai` |
| `myrm-docs/` | 核心 | Mintlify 文档（MDX + `docs.json` + `package.json`） | Mintlify → `docs.myrmagent.ai` |

## Cloudflare Pages（生产）

**唯一部署路径：Cloudflare Pages。** 构建与部署在 CF Pages 完成；GHA 保留 **`website-release.yml`**（tag preflight + Deploy Hook）与 **`brand-check.yml`**（PR、推送 `main`、每周一定时的校验，不部署）。禁止 Vercel、`workflow_dispatch` 或其他 deploy workflow。

### Dashboard 配置（已生效）

| 项 | 值 |
|----|-----|
| Production branch | `main` |
| Automatic deployments | **Disabled**（push 不触发构建） |
| Preview deployments | **None** |
| Deploy hook | `website-release` → branch `main` |
| Build command | `bun install && bun run build && bun run test` |
| Build env（可选） | `GITHUB_TOKEN` — 提高 bake 时 GitHub API 限额；`REQUIRE_BAKED_RELEASE=1`（GHA preflight 已设）— 空 manifest 时 bake exit 1 |
| Root directory | `myrm-website` |
| Output directory | `out` |

### 发布流程（仅两条路径）

1. 日常：`git push origin main` → 仅更新代码，不上线（CF 可能显示 skipped 记录，可忽略）
2. **正式发布**：`git tag website-v1.2.0 && git push origin main && git push origin website-v1.2.0` → Actions `website-release.yml` preflight → **assert origin/main == tag** → POST Deploy Hook → CF 构建部署 → `verify:live-build` 轮询线上 `build-info.json`，等到它写着这次的提交才算成功（CF 构建失败时线上保持旧版，钩子早已回了 2xx，没有这一步工作流是绿的）
3. **本地应急**：`bun run release:website -- website-v1.2.0` → 本地 preflight + push tag → GHA POST Hook → 轮询线上 `build-info.json`，站点写着这次的提交脚本才成功退出（见 [`release-website.ts`](myrm-website/scripts/release-website.ts)）；tag 已在 HEAD 时删远程 tag 后重推以重新触发 GHA

标签推送后工作流作业在 1 至 2 秒内失败、没有任何步骤，注解写着「recent account payments have failed or your spending limit needs to be increased」：这是 GitHub 账号的付款失败或额度不足挡住了私有仓库的 Actions，不是代码问题，到 Settings 的 Billing & plans 处理后重跑 `release:website`；处理之前它会在等线上站点时超时失败并点出这一原因。发布不改走 wrangler、Vercel 或直接 POST Hook。

| Secret | 仓库 | 用途 |
|--------|------|------|
| `CF_PAGES_DEPLOY_HOOK` | **myrm-agent-brand**（仅 GHA） | `website-release.yml` POST Hook |

| 文件 | 职责 |
|------|------|
| `myrm-website/wrangler.toml` | CF Pages 项目元数据（`pages_build_output_dir = "out"`）；**非** CLI 上传入口 |
| `myrm-website/public/_redirects` | `/install.sh`、`/install.ps1` → `lyleway/myrm-agent` 安装脚本 |
| `myrm-website/scripts/release-website.ts` | 本地应急：preflight + push tag（不 POST Hook）+ 等线上站点写着这次的提交 |
| `myrm-website/scripts/bake-build-info.ts`、`myrm-website/scripts/verify-live-build.ts` | 构建时写入 `public/build-info.json`（本次构建的提交）；发布工作流在钩子之后轮询线上的它，确认站点就是这次发布的提交 |

`myrm-website/next.config.ts` 使用 `output: 'export'`，`next build` 静态产物在 `myrm-website/out/`。

`release-website.ts` 的本地 preflight 依次运行 `validate:claims`（锚点在 monorepo 的 `myrm-agent/` 里；CF Pages 构建与 `website-release.yml` 只检出本仓库，运行不了）、`build`、`test`；GHA `website-release.yml` 的 preflight 为 `build` + `test`。日常的 `validate:claims` 由 `brand-check.yml` 把公开仓库并列检出后运行。禁止 `wrangler pages deploy`、Vercel、GHA `workflow_dispatch`、本地/跨仓直接 POST Hook。

## 模块架构文档索引

| 文档 | 范围 |
|------|------|
| [`_ARCH.md`](_ARCH.md) | 仓级目录索引 |
| [`.github/_ARCH.md`](.github/_ARCH.md) | GitHub Actions CI 根 |
| [`.github/workflows/_ARCH.md`](.github/workflows/_ARCH.md) | PR 校验与 tag 发布 workflow |
| [`myrm-website/_ARCH.md`](myrm-website/_ARCH.md) | Next.js 营销站模块 |
| [`myrm-docs/_ARCH.md`](myrm-docs/_ARCH.md) | Mintlify 文档站 |
| [`myrm-website/scripts/_ARCH.md`](myrm-website/scripts/_ARCH.md) | 构建/校验脚本 |
| [`myrm-website/src/lib/_ARCH.md`](myrm-website/src/lib/_ARCH.md) | 外链、release、docs 契约 |
| [`myrm-website/src/components/marketing/_ARCH.md`](myrm-website/src/components/marketing/_ARCH.md) | 营销站页面与 Landing |
| [`myrm-website/src/components/download/_ARCH.md`](myrm-website/src/components/download/_ARCH.md) | 桌面下载 UX |
| [`myrm-website/DUAL_PAGE_SYSTEM.md`](myrm-website/DUAL_PAGE_SYSTEM.md) | OSS `/` vs SaaS `/cloud` 双页方案 |
| [`myrm-website/src/app/_ARCH.md`](myrm-website/src/app/_ARCH.md) | App Router 路由 |
| [`myrm-website/src/hooks/_ARCH.md`](myrm-website/src/hooks/_ARCH.md) | 客户端 hooks |
| [`myrm-website/src/i18n/_ARCH.md`](myrm-website/src/i18n/_ARCH.md) | i18n 配置 |
| [`myrm-website/src/components/marketing/landing/_ARCH.md`](myrm-website/src/components/marketing/landing/_ARCH.md) | Landing sections |
| [`myrm-docs/scripts/_ARCH.md`](myrm-docs/scripts/_ARCH.md) | 文档校验门禁与导航维护脚本 |
| [`myrm-website/src/components/i18n/_ARCH.md`](myrm-website/src/components/i18n/_ARCH.md) | 客户端 locale 根 |
| [`myrm-website/src/components/ui/_ARCH.md`](myrm-website/src/components/ui/_ARCH.md) | shadcn primitives |
| [`myrm-website/src/components/marketing/landing/colony/_ARCH.md`](myrm-website/src/components/marketing/landing/colony/_ARCH.md) | Hero Canvas 蚁群场景 |
| [`myrm-website/src/components/marketing/cloud/_ARCH.md`](myrm-website/src/components/marketing/cloud/_ARCH.md) | SaaS `/cloud` 页区块 |

## 模块依赖

- 官网桌面下载元数据：`myrm-website/src/lib/desktop-release.ts` → GitHub Releases `lyleway/myrm-agent`；无 release 时 `/download` SaaS 优先、`CliInstallFallback` 诚实标注 localWebui 终端路径（非桌面 App），主 CTA 不暴露 GitHub Releases
- 营销 ↔ 文档 slug 契约：`myrm-website/scripts/validate-docs-slugs.ts`（orphan MDX + 文本禁止项 grep：legacy URL `myrm.ai`、`app.myrm.ai`、`github.com/myrm-ai`，已撤回的宣称（未实测的数字，以及代码里不存在的能力说法，后者报错为「缺机制」），以及「效果词 + 百分数」形态的未实测百分比宣称——通用句式门禁 `unmeasured-percent-claims.ts`，有公开出处的数字登记在它的允许清单；耗时（毫秒/微秒/带估计的秒数）、「N 倍」与「翻倍」「3 times faster」类倍数说法，以及「零误杀」「零延迟」「零停机」「零数据丢失」类绝对宣称由同类门禁 `unmeasured-performance-claims.ts` 拦截，配置常量与写明测量方法的数字登记在它的允许清单；无具名的竞品绝对化断言（「竞品没有 / 只有…」「大多数 Agent 不支持…」「其他工具需要…」「most competitors lack…」，以及「唯一」「Myrm 独有」类最高级、「市场上最…」「the most … in the market」类限定在整个市场的最高级、「naive agents」「朴素 Agent」类假想的对照对象）由 `unnamed-competitor-claims.ts` 拦截，指名产品的对比不在它的范围内，只否定该说法的句子登记在它的允许清单；三张允许清单由 `claim-allowances-live.test.ts` 保鲜，改文案后残留的陈旧条目会让测试失败；竞品对比页另扫括号内的路线图条目号（`roadmap-citation-claims.ts`），一律拒绝，页面只写「在路线图上」而不写编号）
- 分形文档门禁：`myrm-website/scripts/check-fractal-docs.ts`（`bun run test` / `validate:fractal-docs`）；`myrm-docs/scripts/check-fractal-docs.ts`（`cd myrm-docs && bun run validate:fractal-docs` / `bun run test`）
- 架构文档引用门禁：`myrm-docs/scripts/check-doc-references.ts`（`validate:doc-refs`）——`ARCHITECTURE.md` / `README.md` / `CONTRIBUTING.md` / `*_SYSTEM.md` / 各 `_ARCH.md` 里引用的文件路径与 `bun run` 脚本名必须真实存在，每个 `_ARCH.md` 必须登记所在目录的全部条目
- 文档 ↔ 代码事实门禁：`myrm-docs/scripts/check-docs-symbols.ts`（`validate:symbols`）——文档与官网文案里的指标名、工具名、`符号 in 路径` 锚点必须能在 `myrm-agent/` 代码里找到，需要 `myrm-agent/` 与 `myrm-agent-brand/` 并列的布局（本地 monorepo；`brand-check.yml` 把公开仓库浅克隆到检出目录旁）；`check-docs-links.ts`（`validate:links`）——站内链接必须可达；`check-product-doc-links.ts`（`validate:product-links`）——产品前端代码里 `getDocsUrl` 的字面量页面路径在英文与 `zh/` 页面里都必须存在，同样需要并列的 `myrm-agent/`；`check-doc-count-claims.ts`（`validate:count-claims`）——文档页与官网文案里「N 个渠道 / 提供商 / 工件类型…」这类数量型宣称按 `doc-count-claim-registry.ts` 在中英文档页与官网 `locales` 里逐项对照代码数出的数，代码变了或措辞改了都会失败，同样需要并列的 `myrm-agent/`
- `public/desktop-release.json`：构建链 `bake:release` 产物（CF Pages / 本地 build），静态 export 首屏用；**不入库**（见 `myrm-website/.gitignore`），本地 dev 可选 `bun run bake:release` 或依赖 live GitHub fetch
- `public/build-info.json`：构建链 `bake:build-info` 产物，写着本次构建的提交，供发布工作流的 `verify:live-build` 核对线上站点；**不入库**

## 文档与官网 i18n

| 项 | 约定 |
|----|------|
| 语种范围 | 文档站（`myrm-docs`）：en + zh，zh 与 en 页面一一对应；官网（`myrm-website/locales`）：zh + en 全量；官网与文档只支持中英，产品应用界面的语种由 `myrm-agent` 决定 |
| Mintlify | `docs.json` → `navigation.languages[en, zh]`；`/ja/:slug*`、`/docs/ja/:slug*` 重定向到对应英文页 |
| URL | EN：`/getting-started/...`；ZH：`/zh/getting-started/...` |
| 官网跳转 | `getDocsUrl(path, locale)`、`localizedDocsPath()`、`useDocsLocale`；非中文用户跳转英文文档 |
| App locale 接力 | `getAppUrl(path, locale)` → **主产品** `myrm-agent/myrm-agent-frontend` 的 `middleware.ts` 写 cookie → 登录后 `locale-personal-sync` 写 `personalSettings` |
| 营销站首访 locale | 静态 export 无 middleware；`detectBrowserLocale.ts` 优先级 `?locale=` > localStorage > navigator；`LocaleRootProvider` 首 render 同步读取 |
| 营销契约 | `MARKETING_DOC_PATHS` + `validate-docs-slugs` 覆盖文档双语（en/zh；`bun run build` 门禁） |
| zh MDX 内链 | `/zh/...`（非 `/docs/...`） |
| 脚本 | `myrm-docs/package.json`：`lint`（校验脚本类型检查）/ `validate:fractal-docs` / `validate:private-refs` / `validate:mdx` / `validate:links` / `validate:product-links` / `validate:symbols` / `validate:count-claims` / `validate:doc-refs` / `test` / `build-zh-nav`；`check-fractal-docs.ts`（分形 `_ARCH` + 导航页 + EN/zh 分区对齐、zh 分区不含未登记分区）；`build-zh-navigation.ts`（从 EN 导航打印 zh 页面路径） |

## 约束

- 仓根不得再放置第二套 Next 应用（`package.json` / `src/` 等于废弃副本）。
- 仓根 `.gitignore` 含 `.agent/`、`.myrm/`（本地联调 agent workspace 产物，勿提交）。
- **营销站 CI/CD 仅 Cloudflare Pages**；GHA 仅 **`website-release.yml`**（tag 发布）+ **`brand-check.yml`**（PR、推送 `main`、每周一定时的 lint/validate/test）；禁止 Vercel 与其他 deploy workflow；push `main` 只触发校验、不自动部署
- 勿对子目录执行 rsync 覆盖（会破坏 submodule `.git`）。
- 对外域名统一 `myrmagent.ai` / `app.myrmagent.ai` / `docs.myrmagent.ai`；GitHub 统一 `lyleway/myrm-agent`。
