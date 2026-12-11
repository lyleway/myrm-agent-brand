# myrm-agent-brand

闭源品牌与文档仓：Myrm 营销官网（Next.js）与产品文档（Mintlify），分目录维护、分托管发布。

**与主产品关系**：本仓闭源；MIT 开源 Agent 产品（server + WebUI + desktop）在 [lyleway/myrm-agent](https://github.com/lyleway/myrm-agent)。本仓仅含对外官网与文档。贡献指南见 [CONTRIBUTING.md](CONTRIBUTING.md)。

| 包 | 职责 | 本地开发 | 线上 |
| --- | --- | --- | --- |
| `myrm-website/` | 落地页、下载页、定价与法务页 | `cd myrm-website && bun install && bun run dev:3002` | [myrmagent.ai](https://myrmagent.ai) |
| `myrm-docs/` | 用户文档（MDX + `docs.json`） | `cd myrm-docs && bun install && bun run dev`（Mintlify CLI） | [docs.myrmagent.ai](https://docs.myrmagent.ai) |

官网 CTA 跳转 SaaS（`app.myrmagent.ai`）；文档外链经 `myrm-website/src/lib/deploy-mode.ts` 统一为 `docs.myrmagent.ai`。

## 常用命令（`myrm-website/`）

```bash
bun run dev:3002          # 本地营销站（端口 3002，与 App :3000 分离）
bun run build             # validate → bake release → next build（静态导出）
bun run lint              # 类型检查：站点与 scripts 两个程序（见 myrm-website/scripts/_ARCH.md）
bun run validate:locales  # i18n 键契约 + locale 文案禁止项扫描（门禁清单见 myrm-website/scripts/_ARCH.md）
bun run validate:docs-slugs  # 营销 slug ↔ Mintlify nav ↔ MDX orphan
bun run validate:claims   # 营销宣称 ↔ 代码事实 + 应用内 locales 的未实测百分比 / 耗时 / 倍数扫描（需 myrm-agent/ 与本仓库并列检出；brand-check.yml 会自动并列检出）
bun run test              # scripts 契约单测（自动发现 myrm-website/scripts 下的测试文件，对应关系见 myrm-website/scripts/_ARCH.md）
bun run validate:fractal-docs  # 分形 _ARCH + 核心 IOP 门禁
```

## 常用命令（`myrm-docs/`）

```bash
bun run dev                      # Mintlify 本地预览
bun run lint                     # 校验脚本的类型检查
bun run validate:mdx             # 每个页面可被 MDX 解析（托管站只要有一页解析失败就整次不部署）
bun run validate:private-refs    # 公开文档不含私有规划目录、内部素材文件名、规划条目编号
bun run validate:links           # 站内链接可达
bun run validate:product-links   # 产品代码里的文档链接指向真实页面，英文页与中文页都在（需 myrm-agent/ 与本仓库并列检出；brand-check.yml 会自动并列检出）
bun run validate:doc-refs        # 架构文档里的文件路径、脚本名、目录登记与仓库一致
bun run validate:symbols         # 文档引用的指标 / 工具 / 符号锚点存在于代码（需 myrm-agent/ 与本仓库并列检出；brand-check.yml 会自动并列检出）
bun run validate:count-claims    # 文档页与官网文案里「N 个渠道 / 提供商 / 工件类型…」的数量与代码里数出的一致，中英两套都查（需 myrm-agent/ 与本仓库并列检出；brand-check.yml 会自动并列检出）
bun run validate:fractal-docs    # 分形 _ARCH + 导航页 + 分区门禁
bun run test                     # 校验脚本单测（自动发现 myrm-docs/scripts 下的测试文件，对应关系见 myrm-docs/scripts/_ARCH.md）
```

`bun run build` 前会自动执行 locale 与 docs slug 校验，并 `bake:release` 写入 `public/desktop-release.json`（GitHub Releases 元数据，用于静态 export 首屏；**不入库**，见 `myrm-website/.gitignore`），`bake:build-info` 写入 `public/build-info.json`（本次构建的提交，发布工作流据此核对线上站点；同样不入库）。

本地开发可选 `bun run bake:release` 预热下载元数据；未 bake 时下载页会 fallback 到 live GitHub API。

## 生产发布（Cloudflare Pages）

**唯一 CI/CD 部署路径：Cloudflare Pages。** 构建与部署在 CF Pages 完成；GHA 保留 `website-release.yml`（tag preflight + Deploy Hook）与 `brand-check.yml`（PR、推送 `main`、每日定时的校验，不部署）。禁止 Vercel、额外 deploy workflow 或 `vercel.json`。

### 日常开发（push 不自动上线）

CF Dashboard 已配置：

- **Automatic deployments: Disabled**（push `main` 不会触发构建）
- **Preview deployments: None**
- **Deploy hook:** `website-release`（branch `main`）

合并代码后 `git push origin main` 仅更新仓库，**不会**部署到 `myrmagent.ai`。

### 正式发布（`website-v*` tag → GHA → Deploy Hook）

1. 在 **myrm-agent-brand** 仓库 Secrets 配置 `CF_PAGES_DEPLOY_HOOK`（仅 GHA 使用；CF Dashboard → Deploy Hooks）
2. 在干净 `main` HEAD 打 tag 并推送：

```bash
git push origin main
git tag website-v1.2.0
git push origin website-v1.2.0
```

GitHub Actions `website-release.yml` 会 preflight（`build`+`test`）→ POST Deploy Hook → CF 从 `main` 最新 commit 构建部署 → `bun run verify:live-build` 轮询线上 `build-info.json`，等到它写着这次的提交；CF 构建失败时线上保持旧版，这一步让工作流变红。

### 本地应急（`release-website` CLI）

无法手动打 tag、但需在本地跑 preflight 后触发 GHA 时使用：

```bash
cd myrm-website
bun run release:website -- website-v1.2.0
```

脚本会：**preflight**（干净工作区 → sync `origin/main` → tag/HEAD 检查 → `validate:claims` + `build` + `test`）→ 创建/重推 tag → **由 GHA POST Deploy Hook**（本地不需要、也不应配置 `CF_PAGES_DEPLOY_HOOK`）。tag 已在 HEAD 时会先删远程 tag 再重推以重新触发 GHA。

若 tag 已指向其他 commit，脚本会中止；请使用新版本号（如 `website-v1.2.1`）。

**禁止**其他发布路径：`wrangler pages deploy`、Vercel、push `main` 自动部署、GHA `workflow_dispatch`、本地直接 POST Deploy Hook。

**install 脚本短链**（`/install.sh`、`/install.ps1`）：`myrm-website/public/_redirects`（随 `out/` 发布）。

见 [ARCHITECTURE.md](ARCHITECTURE.md)「Cloudflare Pages」节。

## 架构文档

分形自文档约定：仓级 [ARCHITECTURE.md](ARCHITECTURE.md)（整体架构）；贡献流程 [CONTRIBUTING.md](CONTRIBUTING.md)；各模块子目录 `_ARCH.md`（模块文件清单与职责）；核心源码文件头部 `INPUT` / `OUTPUT` / `POS` 注释（文件定位）。本 README 仅为 clone 入口，细节以 ARCHITECTURE 为准。
