# myrm-docs/scripts 模块架构

## 架构概述

Mintlify 文档站维护脚本；非常规开发路径，仅在导航结构或双语配置批量变更时运行。

## 文件清单

| 文件 | 地位 | 职责 | I/O/P |
|------|------|------|-------|
| `check-fractal-docs.ts` | 核心 | 分形 `_ARCH.md` + 导航页 + EN/zh 分区对齐门禁 | ✅ |
| `check-fractal-docs.test.ts` | 测试 | 门禁 smoke test | — |
| `check-private-references.ts` | 核心 | 私有引用门禁：被跟踪文件里不得出现私有规划目录、内部素材文件名、规划条目编号（整个品牌仓，PR 里的 docs-check 运行） | ✅ |
| `check-private-references.test.ts` | 测试 | 匹配形状单测（含贴着中日韩文字的编号）+ 全仓无命中 | — |
| `check-mdx-syntax.ts` | 核心 | MDX 语法门禁：全部页面用 MDX 编译器（GFM + 行内公式）解析，失败逐页打印「文件:行:列 原因」（PR 里的 docs-check 运行） | ✅ |
| `check-mdx-syntax.test.ts` | 测试 | 裸 `<5ms` / `<=600` / `<http://…>` 被拒并带位置；转义写法通过；全站页面可解析 | — |
| `apply-i18n-docs-json.ts` | 辅助 | 一次性将 `docs.json` 改写为 `navigation.languages[en,zh]` 双语结构 | — |
| `build-zh-navigation.ts` | 辅助 | 从 EN 导航生成 zh 页面路径列表 | — |

## 运行方式

```bash
cd myrm-docs
bun run dev                  # mint dev
bun run validate:fractal-docs
bun run validate:private-refs
bun run validate:mdx         # 需先 bun install
bun run test
bun run apply-i18n           # 导航结构大改时
bun run build-zh-nav         # 新增 EN 页面后同步 zh 路径
```

运行后须人工检查 `docs/zh/**/*.mdx` 是否已翻译，并执行 `myrm-website` 侧 `bun run validate:docs-slugs`。

## 约束

- 新增 `docs/` 或 `docs/zh/` 顶层分区时，须同步更新 `check-fractal-docs.ts` 内 `DOC_SECTIONS` 常量
- orphan MDX 仍以 `validate-docs-slugs.ts` 为 SSOT；本门禁不替代 slug 契约校验
- 正文里的字面小于号写成 `&lt;`（或放进行内代码），网址写成 `[文字](网址)`；托管站只要有一个被改动的页面解析失败，整次推送都不会部署，`validate:mdx` 在推送前拦下这类页面

## 模块依赖

- `docs.json`（POS: Mintlify 站点配置与导航 SSOT）
- `myrm-website/scripts/validate-docs-slugs.ts`（orphan MDX、legacy URL 与已撤回宣称门禁）
