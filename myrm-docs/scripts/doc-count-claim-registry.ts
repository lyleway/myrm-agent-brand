/**
 * [INPUT]
 * - doc-count-anchors.ts::SERVER, FRONTEND, HARNESS, HARNESS_TESTS (POS: 代码锚点的路径前缀)
 * - doc-count-claim-types.ts::CountClaim (POS: 注册表条目的形状)
 * - doc-count-claims-design.ts::DESIGN_CLAIMS (POS: 设计与工件类宣称分册)
 * - doc-count-claims-security.ts::SECURITY_CLAIMS (POS: 安全类宣称分册)
 *
 * [OUTPUT]
 * - COUNT_CLAIMS: 数量型宣称注册表（概念 → 代码取法 → 期望值 → 文档页与官网文案里的中英取数句式）；平台类宣称写在本文件，设计类与安全类汇入自分册
 *
 * [POS]
 * check-doc-count-claims.ts 的数据面：新增或调整一条数量型宣称只改本文件或对应分册，断言逻辑留在守门脚本里。
 * 只登记能从代码清单、字面量数组或内容库目录直接数出来的数；要读业务逻辑才能算出的数字不登记。
 * 句式要写到足以排除同处其它数字（竞品数字、示例数字），又不能窄到换个说法就失效：失效时守门会报「找不到句式」。
 * 一个领域的宣称多到文件逼近行数上限时，拆成一册，不让注册表无限长。
 */
import { FRONTEND, HARNESS, HARNESS_TESTS, SERVER } from './doc-count-anchors';
import type { CountClaim } from './doc-count-claim-types';
import { DESIGN_CLAIMS } from './doc-count-claims-design';
import { SECURITY_CLAIMS } from './doc-count-claims-security';

const CATALOG_DIR = `${SERVER}/core/integrations/catalog/data`;
const SEARCH_MANIFEST = `${SERVER}/core/integrations/search_catalog/manifest.json`;
const INTRODUCTION = 'getting-started/introduction.mdx';

const PLATFORM_CLAIMS: readonly CountClaim[] = [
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
    expect: 11,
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
    expect: 10,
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
    // 渠道与内置提供商只守简介页：同样的数字在竞品对比等页面还有与竞品并列的写法，全站句式会误伤竞品数字。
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
      {
        page: 'core-concepts/memory-system.mdx',
        en: [/\*\*(\d+) memory types\*\*/, /\| (\d+) types \+ 5-level scope/],
        zh: [/\*\*(\d+) 种记忆类型\*\*/, /\| (\d+) 类型 \+ 5 级作用域/],
      },
      {
        page: 'core-concepts/dialectic-profiling.mdx',
        en: [/— (\d+) memory types, retrieval/],
        zh: [/— (\d+) 种记忆类型、检索/],
      },
      {
        // 官网标题常把数字拼写出来（Seven、七类），捕获组读得懂数词。
        site: true,
        en: [
          /Memory · (\d+) types,/,
          /"(\w+) memory types, personal knowledge base/,
          /"(\w+) memory types & preference radar/,
          /"(\w+) memory types retain your context/,
        ],
        zh: [
          /记忆系统 · (\d+) 种类型/,
          /"([一二三四五六七八九十]+)种记忆 \+ 个人知识库/,
          /"([一二三四五六七八九十]+)类记忆与偏好雷达/,
          /"([一二三四五六七八九十]+)类记忆跨会话/,
        ],
      },
    ],
  },
  {
    // 竞品对比页只写形态数、不写用例数：形态数是数据文件里的行数，用例数随提交变，不适合写进文案。
    id: 'recordedAddressShapes',
    expect: 40,
    counter: {
      kind: 'text',
      file: `${HARNESS_TESTS}/toolkits/llms/transport/endpoint_shape_rows.py`,
      entry: /^ {4}Shape\(/gm,
    },
    sentences: [
      {
        page: 'getting-started/competitor-comparison.mdx',
        en: [/rests on (\d+) recorded address shapes/],
        zh: [/建立在 (\d+) 种有记录的地址形态/],
      },
    ],
  },
];

export const COUNT_CLAIMS: readonly CountClaim[] = [...PLATFORM_CLAIMS, ...DESIGN_CLAIMS, ...SECURITY_CLAIMS];
