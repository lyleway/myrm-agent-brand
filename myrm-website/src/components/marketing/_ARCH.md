# marketing 模块架构

## 概述

`myrm-website` 是 `myrm-agent-brand` 仓内的 Next.js 营销站（Cloudflare Pages → `myrmagent.ai`）。纯展示页；App CTA 经 `getAppUrl(path, appLocale)` 跳转 `app.myrmagent.ai`（`appLocale` 为 `Locale`：zh / en / ko / ja）；文档经 `getDocsUrl()` 跳转 `docs.myrmagent.ai`（zh/ja 用户分别路由 `/zh/`、`/ja/` 文档，ko 用户回退英文）。双页技术方案见 [DUAL_PAGE_SYSTEM.md](../../../DUAL_PAGE_SYSTEM.md)；Landing sections 见 [landing/_ARCH.md](landing/_ARCH.md)。

**双页面架构：**

| 路由 | 定位 | 首页链入 |
|------|------|----------|
| `/` | 开源 / 自托管（`LandingEditorial`） | 是 |
| `/cloud` | 云端 SaaS（`cloud/LandingCloud`） | 是（OSS 页脚链入） |

## 页面路由

| 路由 | 说明 |
|------|------|
| `/` | 开源 Landing（Local WebUI + 桌面客户端） |
| `/cloud` | 云端 SaaS Landing（WU 定价、登录 App） |
| `/download` | 桌面端下载 |
| `/pricing` | 302 → `/cloud`（营销站 `_redirects`） |
| `/terms` | 服务条款 |
| `/privacy` | 隐私政策 |
| `/refund` | 退款政策 |
| 404 | 品牌化 Not Found（`not-found.tsx`） |

## SEO

- `sitemap.ts`：`/`、`/cloud`、`/download`、法务页
- `robots.ts`：`/robots.txt`
- `layout.tsx`：Open Graph + Twitter Card + robots metadata
- `/cloud`：`generateMetadata` 设 `robots: { index: true }`

## 组件结构

| 文件 | 地位 | 职责 | I/O/P |
|------|------|------|-------|
| `LandingEditorial.tsx` | 核心 | 开源首页编排；Hero 桌面下载主 CTA + 本地 Quick Start 次 CTA | ✅ |
| `cloud/LandingCloud.tsx` | 核心 | SaaS 页主编排（scroll reveal 容器） | ✅ |
| `cloud/CloudShell.tsx` | 核心 | SaaS 页顶栏/页脚（`ed-page` + scroll progress） | ✅ |
| `cloud/CloudHeroSection.tsx` | 核心 | SaaS Hero | ✅ |
| `cloud/CloudAdvantagesSection.tsx` | 核心 | SaaS 4 项优势 Bento | ✅ |
| `cloud/CloudHowItWorksSection.tsx` | 核心 | SaaS 3 步上手 | ✅ |
| `cloud/CloudUseCasesSection.tsx` | 核心 | SaaS 3 场景用例 | ✅ |
| `cloud/CloudPricingSection.tsx` | 核心 | SaaS 定价预览（Companion 推荐标） | ✅ |
| `cloud/CloudTrustSection.tsx` | 核心 | Creem MoR / 安全 / 支持 | ✅ |
| `cloud/CloudFaqSection.tsx` | 核心 | SaaS FAQ（7 条） | ✅ |
| `cloud/CloudFinalCtaSection.tsx` | 核心 | SaaS Final CTA | ✅ |
| `download/*` | 核心 | 桌面下载转化 |
| `landing/DeploySection.tsx` | 核心 | 两部署模式卡片 + 对比矩阵（localWebui + tauri） |
| `landing/PathStrip.tsx` | 核心 | Final CTA 双路径 chip（Hero 用主按钮，不重复） |
| `landing/HowItWorksSection.tsx` | 核心 | 路径 Tab 三步上手 |
| `landing/deploy-path-context.tsx` | 核心 | HowItWorks + QuickStart 共享路径状态 |
| `../../lib/deploy-paths.ts` | 核心 | 本地/桌面部署路径 registry |
| `../../lib/cloud-paths.ts` | 核心 | SaaS App URL + UTM |
| `../../lib/marketing-nav.ts` | 核心 | Nav DRY；Header → `/download`；Hero 次 CTA → local QuickStart |
| `../../lib/cloud-marketing-nav.ts` | 核心 | SaaS 页 Nav |
| `MarketingShell.tsx` | 核心 | 非 Landing 页共享壳层（下载/法务） | ✅ |
| `BrandLogo.tsx` | 辅助 | 品牌图标 / wordmark / full 组合 | — |
| `LocaleSwitcher.tsx` | 辅助 | 顶栏 locale 切换 | — |
| `MouseGlowLayer.tsx` | 辅助 | 全页鼠标光晕跟随层 | — |
| `EasterEgg.tsx` | 辅助 | 隐藏彩蛋交互 | — |
| `LegalPage.tsx` | 核心 | 法务页 section 排版 | ✅ |
| `Emphasis.tsx` | 核心 | locale 文案里的 `**加粗**` 渲染为 `<strong class="ed-emphasis">`（对比表、FAQ、轮播、用例、集成 chip、云页信任卡）；哪些字段可以带标记由 `scripts/emphasis-markers.ts` 登记并校验 | ✅ |
| `landing/HighlightsCarouselSection.tsx` | 核心 | 亮点轮播（Embla 垂直 + 左栏导览；卡片集合由 `marketing-keys.ts` 的 `HIGHLIGHT_SLIDE_KEYS` 决定）；IO 离屏停播 |
| `landing/UseCasesSection.tsx` | 核心 | 场景用例卡片（集合由 `marketing-keys.ts` 的 `USE_CASE_KEYS` 决定） |
| `landing/IntegrationsSection.tsx` | 辅助 | LLM / 工具 chip 列表（locale ` · ` 短标签，≤48 字/chip） | ✅ |
| `landing/FaqSection.tsx` | 核心 | OSS FAQ（`#faq`） | ✅ |
| `landing/FinalCtaSection.tsx` | 核心 | 页尾 Final CTA + PathStrip | ✅ |
| `ui/carousel.tsx` | 核心 | Embla Carousel 封装（shadcn 同款） |
| `landing/marketing-keys.ts` | 核心 | Bento/对比/轮播/用例/FAQ i18n 键清单 + 集成 chip 分隔符 |
| `cloud/cloud-marketing-keys.ts` | 核心 | SaaS plan/step/faq/advantage/useCase/trust i18n 键 SSOT | ✅ |

云页详情见 [`cloud/_ARCH.md`](cloud/_ARCH.md)。

## Landing 区块顺序（`/` LandingEditorial）

Hero → HowItWorks → QuickStart → Marquee → Advantages → Engineering → HighlightsCarousel → UseCases → Deploy → Integrations → Testimonials → WhyMyrmAgent → FAQ → Final CTA

（无 Pricing 区块；无 SaaS 路径。）

## SaaS 页区块顺序（`/cloud` LandingCloud）

Hero → Advantages → How it works → UseCases → Pricing → Trust → FAQ → Final CTA

## 外部链接

| 函数 | 用途 |
|------|------|
| `getAppUrl(path, locale?)` | App CTA |
| `getDocsUrl(path, locale?)` | 文档站 |
| `getMarketingRegisterHref()` | Header ed-cta → `/download` |
| `getMarketingQuickStartHref()` | Hero 次 CTA → `?path=local#quickstart` |
| `getMarketingLoginHref()` | Nav「本地部署文档」→ localWebui docs |
| `getCloudLoginHref()` / `getCloudRegisterHref()` | SaaS 登录/注册 |
| `buildMarketingNavLinks()` | 开源页 Nav |
| `buildCloudNavLinks()` | SaaS 页 Nav |

## i18n

- `marketing.*` — 开源首页 `/`
- `cloud.*` — SaaS 页 `/cloud`
- **键校验**：`bun run validate:locales`（marketing 深度卡 + legal 法务键 + cloud 全键契约 + CP 定价对齐）+ `validate:docs-slugs`

## 与 App 的关系

- 开源页 CTA → Hero 桌面下载（主）或本地 Quick Start（次）；Hero `cloudPricingStrip` → `/cloud#pricing`；Final CTA PathStrip 桌面 chip 优先
- SaaS 页 CTA → `app.myrmagent.ai/auth/login`（UTM `campaign=cloud`）
- 订阅在 App 内完成

## 部署（仅两条路径）

- 正式发布：`git push origin website-v*` → GHA → CF Deploy Hook（Secret 仅 GHA）
- 本地应急：`bun run release:website -- website-v*`（preflight + push tag）
- 本地开发：`bun run dev:3002`
- 双页设计：[DUAL_PAGE_SYSTEM.md](../../../DUAL_PAGE_SYSTEM.md)

桌面下载模块见 [`download/_ARCH.md`](../download/_ARCH.md)。
