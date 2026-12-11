/**
 * [INPUT]
 * - doc-count-counters.ts::CodeCounter (POS: 「代码里有几个」的取法)
 *
 * [OUTPUT]
 * - COUNT_CLAIMS: 文档数量型宣称注册表（概念 → 代码取法 → 期望值 → 中英文档页里的取数句式）
 * - CountClaim, DocSentence: 注册表的条目类型
 *
 * [POS]
 * check-doc-count-claims.ts 的数据面：新增或调整一条数量型宣称只改本文件，断言逻辑留在守门脚本里。
 * 只登记能从代码清单或字面量数组直接数出来的数；要读业务逻辑才能算出的数字不登记。
 * 句式要写到足以排除同页其它数字（竞品数字、示例数字），又不能窄到换个说法就失效：失效时守门会报「找不到句式」。
 */
import type { CodeCounter } from './doc-count-counters';

/** 一个页面里的取数句式。 */
export interface DocSentence {
  /** 英文页路径（相对 `docs/`）；中文页取 `docs/zh/` 下的同名页。 */
  page: string;
  /** 英文页里的句式：恰好一个捕获组（取数字），页内每一处命中都必须等于期望值，且至少命中一处。 */
  en: readonly RegExp[];
  zh: readonly RegExp[];
}

export interface CountClaim {
  id: string;
  /** 代码里数出来的值；代码变了而没同步这里，守门先报「代码里数出 N ≠ 期望值」。 */
  expect: number;
  counter: CodeCounter;
  docs: readonly DocSentence[];
}

const SERVER = 'myrm-agent/myrm-agent-server/app';
const FRONTEND = 'myrm-agent/myrm-agent-frontend/src';
const HARNESS = 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness';

const CATALOG_DIR = `${SERVER}/core/integrations/catalog/data`;
const SEARCH_MANIFEST = `${SERVER}/core/integrations/search_catalog/manifest.json`;
const INTRODUCTION = 'getting-started/introduction.mdx';

export const COUNT_CLAIMS: readonly CountClaim[] = [
  {
    id: 'catalogServices',
    expect: 36,
    counter: { kind: 'json', path: CATALOG_DIR },
    docs: [
      {
        page: 'guides/mcp-integration.mdx',
        en: [/browse (\d+) prebuilt integrations across/],
        zh: [/浏览 \d+ 大类别 (\d+) 项预配置集成/],
      },
    ],
  },
  {
    id: 'catalogCategories',
    expect: 10,
    counter: { kind: 'json', path: CATALOG_DIR, distinct: 'category' },
    docs: [
      {
        page: 'guides/mcp-integration.mdx',
        en: [/prebuilt integrations across (\d+) categories/],
        zh: [/浏览 (\d+) 大类别 \d+ 项预配置集成/],
      },
    ],
  },
  {
    // 设置页只向新配置提供 acceptsNewConfig 不为 false 的提供商；已在使用的旧配置不受影响。
    id: 'searchProviders',
    expect: 10,
    counter: { kind: 'json', path: SEARCH_MANIFEST, exclude: { acceptsNewConfig: false } },
    docs: [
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
    docs: [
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
    counter: {
      kind: 'text',
      file: `${FRONTEND}/store/chat/types/artifacts.ts`,
      block: /^export const ARTIFACT_TYPES = \[/,
      entry: /^\s+'[a-z_]+',$/gm,
    },
    docs: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/and (\d+) artifact types\./, /^## (\d+) artifact types/m],
        zh: [/与 (\d+) 种工件。/, /^## (\d+) 种工件/m],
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
    docs: [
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
    docs: [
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
    docs: [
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
    docs: [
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
    docs: [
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
    docs: [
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
    docs: [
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
    docs: [
      {
        page: INTRODUCTION,
        en: [/(\d+) memory types/],
        zh: [/(\d+) 种记忆类型/],
      },
    ],
  },
];
