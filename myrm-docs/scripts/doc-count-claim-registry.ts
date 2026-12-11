/**
 * [INPUT]
 * - doc-count-claim-types.ts::CountClaim (POS: 注册表条目的形状)
 * - doc-count-counters.ts::CodeCounter (POS: 「代码里有几个」的取法)
 *
 * [OUTPUT]
 * - COUNT_CLAIMS: 数量型宣称注册表（概念 → 代码取法 → 期望值 → 文档页与官网文案里的中英取数句式）
 *
 * [POS]
 * check-doc-count-claims.ts 的数据面：新增或调整一条数量型宣称只改本文件，断言逻辑留在守门脚本里。
 * 只登记能从代码清单或字面量数组直接数出来的数；要读业务逻辑才能算出的数字不登记。
 * 句式要写到足以排除同处其它数字（竞品数字、示例数字），又不能窄到换个说法就失效：失效时守门会报「找不到句式」。
 */
import type { CountClaim } from './doc-count-claim-types';
import type { CodeCounter } from './doc-count-counters';

const SERVER = 'myrm-agent/myrm-agent-server/app';
const FRONTEND = 'myrm-agent/myrm-agent-frontend/src';
const HARNESS = 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness';
const SKILLS = 'myrm-agent/myrm-agent-server/assets/prebuilt_skills';

const CATALOG_DIR = `${SERVER}/core/integrations/catalog/data`;
const SEARCH_MANIFEST = `${SERVER}/core/integrations/search_catalog/manifest.json`;
const INTRODUCTION = 'getting-started/introduction.mdx';

const ARTIFACT_TYPES: CodeCounter = {
  kind: 'text',
  file: `${FRONTEND}/store/chat/types/artifacts.ts`,
  block: /^export const ARTIFACT_TYPES = \[/,
  entry: /^\s+'[a-z_]+',$/gm,
};

// 设计系统模板、信息图的布局与风格都是「一个条目一个 .md」。
const DESIGN_TEMPLATES: CodeCounter = {
  kind: 'files',
  dir: `${SKILLS}/popular-web-designs/templates`,
  suffix: '.md',
};
const INFOGRAPHIC_LAYOUTS: CodeCounter = { kind: 'files', dir: `${SKILLS}/infographic/references/layouts`, suffix: '.md' };
const INFOGRAPHIC_STYLES: CodeCounter = { kind: 'files', dir: `${SKILLS}/infographic/references/styles`, suffix: '.md' };

export const COUNT_CLAIMS: readonly CountClaim[] = [
  {
    id: 'catalogServices',
    expect: 36,
    counter: { kind: 'json', path: CATALOG_DIR },
    sentences: [
      {
        page: 'guides/mcp-integration.mdx',
        en: [/browse (\d+) prebuilt integrations across/],
        zh: [/浏览 \d+ 大类别 (\d+) 项预配置集成/],
      },
      {
        // 同一个文件里每一处写法单独登记：其中一处被改了措辞，也会报「找不到句式」而不是悄悄失去保护。
        site: true,
        en: [/(\d+) prebuilt services/, /(\d+)-service catalog/],
        zh: [/(\d+) 项预配置服务 \//, /(\d+)项预配置服务目录/],
      },
    ],
  },
  {
    id: 'catalogCategories',
    expect: 10,
    counter: { kind: 'json', path: CATALOG_DIR, distinct: 'category' },
    sentences: [
      {
        page: 'guides/mcp-integration.mdx',
        en: [/prebuilt integrations across (\d+) categories/],
        zh: [/浏览 (\d+) 大类别 \d+ 项预配置集成/],
      },
      {
        site: true,
        en: [/prebuilt services \/ (\d+) categories/],
        zh: [/项预配置服务 \/ (\d+) 大类别/],
      },
    ],
  },
  {
    // 设置页只向新配置提供 acceptsNewConfig 不为 false 的提供商；已在使用的旧配置不受影响。
    id: 'searchProviders',
    expect: 10,
    counter: { kind: 'json', path: SEARCH_MANIFEST, exclude: { acceptsNewConfig: false } },
    sentences: [
      {
        page: 'guides/web-search-and-fetch.mdx',
        en: [/offers \*\*(\d+) providers\*\*/],
        zh: [/提供 \*\*(\d+) 个提供商\*\*/],
      },
      {
        page: INTRODUCTION,
        en: [/(\d+) search providers with multi-query/],
        zh: [/(\d+) 个搜索提供商，多查询/],
      },
      {
        page: 'tutorials/daily-briefing.mdx',
        en: [/web search \((\d+) providers/],
        zh: [/网络搜索（(\d+) 个提供商/],
      },
    ],
  },
  {
    // 服务器部署不列出仅限本地的提供商（SearXNG）。
    id: 'searchProvidersOnServer',
    expect: 9,
    counter: {
      kind: 'json',
      path: SEARCH_MANIFEST,
      exclude: { acceptsNewConfig: false, deploymentScope: 'local_tauri_only' },
    },
    sentences: [
      {
        page: 'guides/web-search-and-fetch.mdx',
        en: [/\((\d+) on a server deployment/],
        zh: [/服务器部署为 (\d+) 个/],
      },
    ],
  },
  {
    // 其中 binary 没有内联预览，只列出并可下载；页面正文单独说明这一点，总数仍按 18 种写。
    id: 'artifactTypes',
    expect: 18,
    counter: ARTIFACT_TYPES,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/and (\d+) artifact types\./, /^## (\d+) artifact types/m],
        zh: [/与 (\d+) 种工件。/, /^## (\d+) 种工件/m],
      },
    ],
  },
  {
    // 官网写「N 种工件内联渲染」：全部类型减去渲染器里 `cannotPreview` 列出的类型（现为 binary）。
    // 后一项取渲染器里那个数组的成员数（向后断言，数到 `[` 与 `]` 之间的引号串），不按名字硬排除。
    id: 'inlineArtifactTypes',
    expect: 17,
    counter: {
      kind: 'difference',
      total: ARTIFACT_TYPES,
      minus: {
        kind: 'text',
        file: `${FRONTEND}/components/features/artifacts/ArtifactRenderer.tsx`,
        entry: /(?<=const cannotPreview = \[[^\]]*)'[a-z_]+'/g,
      },
    },
    sentences: [
      {
        site: true,
        en: [/(\d+) artifact types previewed inline/, /(\d+) artifact types render inline/, /"(\d+) artifact types inline"/],
        zh: [/(\d+)种工件预览/, /(\d+) 种工件内联渲染，主题自动适配/, /"(\d+) 种工件内联渲染"/],
      },
    ],
  },
  {
    // 竞品对比页另有「Hermes 带有同样的 54 套」这类竞品事实，不是我们的数，句式只取我们自己的那一句。
    id: 'designSystems',
    expect: 54,
    counter: DESIGN_TEMPLATES,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [
          /(\d+) design systems, \d+ infographic combinations, frontend UI/,
          /The (\d+) templates are full CSS token systems/,
          /^## (\d+) design systems$/m,
          /contains (\d+) real-world design systems/,
          /\*\*(\d+), not \d+, design systems\.\*\*/,
        ],
        zh: [
          /(\d+) 套设计系统、\d+ 种信息图组合、前端 UI/,
          /等 (\d+) 个真实品牌的视觉语言/,
          /^## (\d+) 套设计系统$/m,
          /内置 (\d+) 套真实网站设计系统/,
          /\*\*是 (\d+) 套，不是 \d+ 套设计系统。\*\*/,
        ],
      },
      {
        page: 'guides/agent-templates.mdx',
        en: [/(\d+) brand design systems as CSS tokens/],
        zh: [/(\d+) 套品牌设计系统以 CSS token 落地/],
      },
      {
        page: 'getting-started/competitor-comparison.mdx',
        en: [/popular-web-designs \((\d+) brand design systems as CSS tokens\)/],
        zh: [/popular-web-designs（(\d+) 套品牌设计系统，以 CSS token 落地）/],
      },
      {
        site: true,
        en: [/"(\d+) design systems \+ \d+ infographic combinations/, /"(\d+) real brand design systems/, /Mermaid \+ (\d+) design systems/],
        zh: [/"(\d+) 套设计系统 \+ \d+ 种信息图/, /内置 (\d+) 套真实品牌设计系统/, /Mermaid \+ (\d+) 设计系统/],
      },
    ],
  },
  {
    id: 'infographicLayouts',
    expect: 21,
    counter: INFOGRAPHIC_LAYOUTS,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/Choose from (\d+) layouts ×/, /combines (\d+) layouts with/],
        zh: [/(\d+) 种布局 × \d+ 种风格/, /把 (\d+) 种布局与/],
      },
      { site: true, en: [/(\d+)×\d+=\d+ infographic combinations/], zh: [/(\d+)×\d+=\d+ 种信息图组合/] },
    ],
  },
  {
    id: 'infographicStyles',
    expect: 21,
    counter: INFOGRAPHIC_STYLES,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/layouts × (\d+) styles/, /layouts with (\d+) visual styles/],
        zh: [/× (\d+) 种风格/, /与 (\d+) 种视觉风格/],
      },
      { site: true, en: [/\d+×(\d+)=\d+ infographic combinations/], zh: [/\d+×(\d+)=\d+ 种信息图组合/] },
    ],
  },
  {
    // 布局数 × 风格数：两个因子各自登记，任何一个变了乘积跟着变。
    id: 'infographicCombinations',
    expect: 441,
    counter: { kind: 'product', factors: [INFOGRAPHIC_LAYOUTS, INFOGRAPHIC_STYLES] },
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/, (\d+) infographic combinations,/, /styles = (\d+) combinations/, /^## (\d+) infographic combinations$/m],
        zh: [/、(\d+) 种信息图组合、/, /风格 = (\d+) 种组合/, /^## (\d+) 种信息图组合$/m],
      },
      {
        site: true,
        en: [/\+ (\d+) infographic combinations, rendered/, /×\d+=(\d+) infographic combinations/, /design systems \+ (\d+) infographics"/],
        zh: [/\+ (\d+) 种信息图，结果直接/, /×\d+=(\d+) 种信息图组合/, /设计系统 \+ (\d+) 信息图"/],
      },
    ],
  },
  {
    id: 'ttsEngines',
    expect: 6,
    counter: {
      kind: 'text',
      file: `${SERVER}/channels/voice/tts/common.py`,
      block: /^_DEFAULT_VOICES\b/,
      entry: /^ {4}"[a-z_]+": /gm,
    },
    sentences: [
      {
        page: 'guides/voice-interaction.mdx',
        en: [/^(\d+) TTS engines available/m],
        zh: [/^(\d+) 种 TTS 引擎/m],
      },
      {
        page: INTRODUCTION,
        en: [/(\d+) TTS \+ \d+ STT engines/],
        zh: [/(\d+) 种 TTS \+ \d+ 种 STT 引擎/],
      },
    ],
  },
  {
    id: 'systemCommands',
    expect: 25,
    counter: {
      kind: 'text',
      file: `${SERVER}/channels/routing/command_defs.py`,
      block: /^SYSTEM_COMMANDS\b/,
      entry: /^ {4}CommandDef\(/gm,
    },
    sentences: [
      {
        page: 'guides/multi-channel.mdx',
        en: [/(\d+) system commands \+ dynamic Skill bindings/],
        zh: [/(\d+) 个系统指令 \+ 动态 Skill 绑定/],
      },
    ],
  },
  {
    id: 'developerPortalChannels',
    expect: 13,
    counter: {
      kind: 'text',
      file: `${FRONTEND}/components/features/settings/sections/integration/channels/ChannelsSection.tsx`,
      block: /^const DEVELOPER_PORTAL_URLS\b/,
      entry: /^ {2}[a-z_]+:/gm,
    },
    sentences: [
      {
        page: 'guides/multi-channel.mdx',
        en: [/(\d+) channels have direct links/],
        zh: [/(\d+) 个渠道提供直链/],
      },
    ],
  },
  {
    id: 'discoveredLocalSources',
    expect: 6,
    counter: {
      kind: 'text',
      file: `${SERVER}/services/migration/source/source_discovery.py`,
      block: /^ {4}probes = \[/,
      entry: /^ {8}discover_[a-z]+,$/gm,
    },
    sentences: [
      {
        page: 'guides/data-migration.mdx',
        en: [/(\d+) auto-discovered local sources/],
        zh: [/(\d+) 个本机来源自动发现/],
      },
    ],
  },
  {
    // 只数外部来源：预置库来源在构造时传入 skill_store 才插到最前面，所以页面写「预置库 + N 个外部来源」。
    id: 'skillSearchExternalSources',
    expect: 7,
    counter: {
      kind: 'text',
      file: `${HARNESS}/agent/skills/market/service.py`,
      block: /^ {8}sources: list\[SkillSource\] = \[/,
      entry: /^ {12}\w+Source\(/gm,
    },
    sentences: [
      {
        page: 'core-concepts/skill-evolution.mdx',
        en: [/prebuilt library plus (\d+) external sources/],
        zh: [/预置库与 (\d+) 个外部来源/],
      },
    ],
  },
  {
    // 以下三项只守简介页：同样的数字在竞品对比等页面还有与竞品并列的写法，全站句式会误伤竞品数字。
    id: 'channels',
    expect: 26,
    counter: {
      kind: 'text',
      file: `${SERVER}/channels/providers/registry.py`,
      entry: /^\s{4}"[a-z_]+":\s*ChannelSpec\(/gm,
    },
    sentences: [
      {
        page: INTRODUCTION,
        en: [/(\d+) messaging channels/, /\*\*(\d+) Channels\*\*/],
        zh: [/(\d+) 消息渠道/, /\*\*(\d+) 渠道\*\*/],
      },
    ],
  },
  {
    id: 'builtinProviders',
    expect: 28,
    counter: { kind: 'text', file: `${FRONTEND}/store/config/providerCatalog.ts`, entry: /^\s{4}isBuiltIn: true,$/gm },
    sentences: [
      {
        page: INTRODUCTION,
        en: [/(\d+) built-in model providers/, /^\s+(\d+) built-in providers —/m],
        zh: [/支持 (\d+) 个内置模型供应商/, /内置 (\d+) 个供应商/],
      },
    ],
  },
  {
    id: 'memoryTypes',
    expect: 7,
    counter: {
      kind: 'text',
      file: `${HARNESS}/toolkits/memory/types/enums.py`,
      block: /^class MemoryType\(/,
      entry: /^ {4}[A-Z_]+ = "/gm,
    },
    sentences: [
      {
        page: INTRODUCTION,
        en: [/(\d+) memory types/],
        zh: [/(\d+) 种记忆类型/],
      },
    ],
  },
];
