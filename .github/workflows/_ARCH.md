# GitHub Actions workflows

父级 CI 说明见 [../_ARCH.md](../_ARCH.md)。

| 文件 | 职责 |
|------|------|
| `pr-check.yml` | PR → `myrm-website/`：`lint` + `validate:locales` + `validate:docs-slugs` + `test`；PR → `myrm-docs/`：`bun install --frozen-lockfile` + `validate:fractal-docs` + `validate:private-refs`（整个品牌仓不得含私有规划目录、内部素材文件名、规划条目编号）+ `validate:mdx`（每个页面可被 MDX 解析，否则托管站不部署）+ `test` |
| `website-release.yml` | `website-v*` tag push（仅此触发）→ preflight → **assert origin/main == tag commit** → POST `CF_PAGES_DEPLOY_HOOK` → post-deploy curl smoke |

Secrets：`CF_PAGES_DEPLOY_HOOK`（必填）；`GITHUB_TOKEN`（内置，供 bake GitHub API 限额）。

本地应急：`bun run release:website`（preflight + push tag，Hook 仅由 GHA 触发）。禁止 `workflow_dispatch`、`wrangler pages deploy`、Vercel、本地 POST Hook。
