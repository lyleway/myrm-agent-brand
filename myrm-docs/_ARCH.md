# myrm-docs 模块架构

## 架构概述

Mintlify 文档站源码；导航与主题由 `docs.json` 定义。对外域名 `docs.myrmagent.ai`（与 `myrm-website` 的 `NEXT_PUBLIC_DOCS_URL` 一致）。

## 文件清单

| 文件 | 地位 | 职责 | I/O/P |
|------|------|------|-------|
| `package.json` | 配置 | Mintlify dev、导航维护、校验脚本与脚本类型检查（`lint`）入口；开发依赖服务 MDX 语法门禁与脚本类型检查 | — |
| `bun.lock` | 配置 | MDX 语法门禁与脚本类型检查依赖的锁定版本（CI 用 `bun install --frozen-lockfile`） | — |
| `docs.json` | 核心 | 站点配置、侧栏、主题色；`navigation.languages[en,zh]`；`/ja/:slug*`、`/docs/ja/:slug*` 重定向到对应英文页 | — |
| `docs/**/*.mdx` | 核心 | 英文文档正文 | — |
| `docs/zh/**/*.mdx` | 核心 | 中文文档（URL 前缀 `/zh/`） | — |
| `images/logo-icon.webp` | 辅助 | Mintlify nav logo（透明底，light/dark 共用，源自官网 brand） | — |
| `images/favicon.png` | 辅助 | 站点 favicon | — |
| `scripts/` | 辅助 | 文档校验门禁 + 导航维护脚本 | [scripts/_ARCH.md](scripts/_ARCH.md) |

## 依赖

- 官网外链：`myrm-agent-brand/myrm-website/src/lib/deploy-mode.ts`（`myrmagent.ai` / `app.myrmagent.ai` / `docs.myrmagent.ai`）
- GitHub：`lyleway/myrm-agent`（与 desktop-release、development-setup 一致）
- orphan MDX 检测 + legacy URL / 已撤回宣称 / 未实测百分比 / 耗时 / 倍数 grep + 竞品对比页路线图条目号 + zh 关键页英文句门禁：`myrm-website/scripts/validate-docs-slugs.ts`（禁止 `myrm.ai`、`app.myrm.ai`、`github.com/myrm-ai` 与已撤回的宣称——未实测的数字、代码里不存在的能力；`competitor-comparison` 不出现括号内的路线图条目号，zh 竞品对比页英文句零容忍）
- 分形 `_ARCH` 门禁：`scripts/check-fractal-docs.ts`（`bun run validate:fractal-docs`）
- MDX 语法门禁：`scripts/check-mdx-syntax.ts`（`bun run validate:mdx`）；任何页面解析失败，托管站整次推送都不部署
- 脚本类型检查：`scripts/tsconfig.json`（`bun run lint`）；`scripts/` 下的门禁与单测都在类型检查之内
- 私有引用门禁：`scripts/check-private-references.ts`（`bun run validate:private-refs`）
- 站内链接门禁：`scripts/check-docs-links.ts`（`validate:links`）；产品文档链接门禁：`scripts/check-product-doc-links.ts`（`validate:product-links`，需 `myrm-agent/` 与本仓库并列；产品代码里 `getDocsUrl` 的页面路径在英文与中文两套页面里都必须存在）
- 架构文档引用门禁：`scripts/check-doc-references.ts`（`validate:doc-refs`）；文档 ↔ 代码符号锚点门禁：`scripts/check-docs-symbols.ts`（`validate:symbols`，需 `myrm-agent/` 与本仓库并列；`brand-check.yml` 自动并列检出公开仓库）；文档 ↔ 代码数量门禁：`scripts/check-doc-count-claims.ts`（`validate:count-claims`，同样需要并列的 `myrm-agent/`）——「N 个渠道 / 提供商 / 工件类型…」这类数量型宣称按 `scripts/doc-count-claim-registry.ts` 在中英文档页与官网文案里逐项对照代码数出的数
