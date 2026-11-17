# download 模块架构

## 概述

桌面端安装包分发 UX：与 Tauri updater `latest.json` 共用数据源，静态 export 站点通过 embedded JSON + client SWR 解析发布信息。

## 模块

| 文件 | 地位 | 职责 | I/O/P |
|------|------|------|-------|
| `../../lib/desktop-release.ts` | 核心 | Release 元数据解析、平台检测、embedded/live fetch | — |
| `../../hooks/useDesktopReleaseState.ts` | 核心 | embedded 优先 + SWR 刷新 + 状态 | — |
| `DesktopReleaseProvider.tsx` | 核心 | 单页共享 release 状态 | ✅ |
| `platform-display.ts` | 核心 | 平台分组与 i18n 键映射（CTA + footnote 共用） | ✅ |
| `PlatformGlyph.tsx` | 核心 | Hero 下载 CTA 平台 SVG 图标 | ✅ |
| `SmartDownloadButton.tsx` | 核心 | OS 智能下载 CTA；Hero 直链 / Mac 架构引导 / 筹备中诚实文案 | ✅ |
| `HeroDownloadFootnote.tsx` | 核心 | Hero CTA 下方 release 元信息与全平台链接；Mac 架构引导时改为 Apple Silicon 说明 | ✅ |
| `CliInstallFallback.tsx` | 核心 | 无桌面包：筹备说明 + localWebui 终端引导（非桌面 App） | ✅ |
| `PlatformDownloadGrid.tsx` | 核心 | 全平台安装包矩阵 + Recommended + size；无包时 CliInstallFallback | ✅ |
| `ReleaseNotesSection.tsx` | 辅助 | Release notes 折叠展示 | ✅ |
| `InstallStepsSection.tsx` | 辅助 | 三平台安装引导 | ✅ |
| `ChecksumSection.tsx` | 辅助 | SHA256 内联展示 + 复制 | ✅ |
| `DownloadPageContent.tsx` | 核心 | `/download` 编排；无包时 localWebui 终端引导 | ✅ |

## 路由与触达

- `/download` — 功能页（矩阵或 CLI 兜底 + notes + 安装步骤 + SHA256 + 系统要求 + 替代路径）
- Landing Hero — `SmartDownloadButton` **主 CTA**（左，ed-cta + MagneticButton；`DesktopReleaseProvider` 包裹 Landing）
- Landing Hero — Quick Start **次 CTA**（右，ed-secondary-cta）
- Nav / Footer — `getDesktopDownloadPath()`
- `DeploySection` — Desktop 卡 → `/download`
- `QuickStartSection` desktop tab — 内嵌 Smart Download

## 环境变量

| 变量 | 默认 |
|------|------|
| `NEXT_PUBLIC_GITHUB_RELEASE_REPO` | `Pursue-LLL/myrm-agent` |

## 构建

- `bun run bake:release` — CI/本地构建前写入 `public/desktop-release.json`（GitHub API + inline SHA256；**gitignored，不入库**）
- `bun run build` — validate locales → validate docs slugs → bake → next build（静态导出）

## 测试

- `bun test scripts/desktop-release.test.ts` — 解析、OTA 排除、msi 优先级、平台回退、Mac 架构引导、sha256、file size
- `bun test scripts/detect-user-platform.test.ts` — 平台与 Mac 架构检测：WebGL 渲染器判断、Chromium 架构提示

## 发布数据策略

- **首屏**：同域 `public/desktop-release.json`（`bun run build` 前 bake 生成；未 bake 时 fallback live GitHub API）
- **安装包 vs OTA**：`parseGitHubRelease` 经 `isOtaOnlyAsset` 排除 OTA 资产，按平台优先级选 `.dmg`/`.msi`/裸 `.AppImage`；`latest.json` 仅服务 Tauri OTA（macOS `.app.tar.gz`、Windows `*-setup.exe`、Linux `.AppImage.tar.gz`）
- **后台刷新**：GitHub Releases API only（不读 Tauri `latest.json`，避免 OTA URL 误作安装包）
- **Mac 架构检测**：`detectUserPlatform`（异步）——Safari/Firefox 由 WebGL 渲染器同步判断；Chromium（Chrome/Edge 等）同步拿不到架构，改读 `userAgentData.getHighEntropyValues(['architecture'])`（`arm` → Apple Silicon，`x86` → Intel；被拒、读不到或超 1 s 则保持「未确认」）。hook 等检测落定后才加载 release，各组件不会先拿到临时判断再翻转
- **Mac 非 Apple Silicon（Intel 或架构不确定）**：桌面包仅 Apple Silicon，`needsMacDownloadGuidance` 为真 → Landing/QuickStart 按钮 → `/download`；Hero 页脚与 download 页显示「仅 Apple Silicon，Intel Mac 用本地 WebUI」说明，不给直链；`resolveTargetForPlatform` 也不会把 Apple Silicon 包交给 Intel
- **无 release**：Hero → `/download`；页内 localWebui 终端引导（诚实标注非桌面 App），不暴露 GitHub Releases
- **sessionStorage**：5 分钟 live fetch 缓存
