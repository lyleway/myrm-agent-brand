# GitHub Actions workflows

父级 CI 说明见 [../_ARCH.md](../_ARCH.md)。

| 文件 | 职责 |
|------|------|
| `brand-check.yml` | PR → `main`、推送 `main`（`myrm-website/`、`myrm-docs/`、`.github/`、根目录 `*.md`）与每周一 02:23 UTC 定时；单个 `ubuntu-latest` job（`brand-check`）先把公开仓库 `lyleway/myrm-agent` 浅克隆到检出目录旁并安装一次 Bun，再依次运行 website 侧（`lint` + `validate:locales` + `validate:docs-slugs` + `validate:claims`，官网数量型宣称与代码锚点一致 + `test`）与 docs 侧（`bun install --frozen-lockfile` + `lint`，校验脚本的类型检查 + `validate:fractal-docs` + `validate:private-refs`，整个品牌仓不得含私有规划目录、内部素材文件名、规划条目编号 + `validate:mdx`，每个页面可被 MDX 解析，否则托管站不部署 + `validate:doc-refs`，架构文档里的路径、链接、脚本名与目录登记和仓库一致 + `validate:links`，站内链接可达 + `validate:product-links`，产品代码里的文档链接指向的页面在英文与中文两套页面里都存在 + `validate:symbols`，文档引用的符号与 `符号 in 路径` 锚点存在于代码 + `validate:count-claims`，文档页与官网文案里「N 个渠道 / 提供商…」这类数量型宣称在中英两套里都与代码里数出的数一致 + `test`）。只校验、不部署；定时运行用来发现「代码变了、品牌仓没有提交」造成的文案漂移 |
| `website-release.yml` | `website-v*` tag push（仅此触发）→ preflight → **assert origin/main == tag commit** → POST `CF_PAGES_DEPLOY_HOOK` → 等线上 `build-info.json` 写着这次提交（`verify:live-build`，等不到就失败）→ post-deploy curl smoke |

Secrets：`CF_PAGES_DEPLOY_HOOK`（必填）；`GITHUB_TOKEN`（内置，供 bake GitHub API 限额）。

免费额度约束：仓库私有，Actions 分钟计入账户每月免费额度。为保持在额度内，两个工作流只用标准 `ubuntu-latest` runner（larger runner 需要付款方式），不含 artifact 与 cache 步骤（占存储额度），每个 job 声明 `timeout-minutes`；新增 job 须遵守。

本地应急：`bun run release:website`（preflight + push tag，Hook 仅由 GHA 触发）。禁止 `workflow_dispatch`、`wrangler pages deploy`、Vercel、本地 POST Hook。
