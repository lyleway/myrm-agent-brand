# .github 模块架构

## 架构概述

闭源 `myrm-agent-brand` 仓库 GitHub Actions CI 根。营销站与文档站的变更经 `brand-check.yml` 校验（PR、推送 `main`、每周一定时）；生产发布仅 `website-v*` tag → Deploy Hook。仓库私有，Actions 只用账户免费额度，约束见 [workflows/_ARCH.md](workflows/_ARCH.md)。

## 子目录

| 目录 | 职责 |
|------|------|
| `workflows/` | CI 流水线（见下表） |

## workflows 清单

| 文件 | 触发 | 职责 |
|------|------|------|
| `brand-check.yml` | PR → `main` 与推送 `main`（`myrm-website/**`、`myrm-docs/**`、`.github/**`、根目录 `*.md`）；每周一定时 | 单 job 依次运行 website 侧 `lint` + `validate:locales` + `validate:docs-slugs` + `validate:claims` + `test` 与 docs 侧 `lint` + `validate:fractal-docs` + `validate:private-refs` + `validate:mdx` + `validate:doc-refs` + `validate:links` + `validate:product-links` + `validate:symbols` + `validate:count-claims` + `test`；只校验、不部署 |
| `website-release.yml` | `website-v*` tag push | preflight → assert `origin/main == tag` → POST `CF_PAGES_DEPLOY_HOOK` → smoke |

详情见 [workflows/_ARCH.md](workflows/_ARCH.md)。

## 依赖

- [myrm-website/scripts/_ARCH.md](../myrm-website/scripts/_ARCH.md) — 构建/校验/分形门禁脚本
- [ARCHITECTURE.md](../ARCHITECTURE.md) — Cloudflare Pages 发布 SSOT
- 公开仓库 `lyleway/myrm-agent` — `brand-check.yml` 把它浅克隆到检出目录旁，`validate:claims`、`validate:symbols`、`validate:count-claims` 与 `validate:product-links` 据此对照代码
