/**
 * [INPUT]
 * - doc-count-anchors.ts::HARNESS (POS: 代码锚点的路径前缀)
 * - doc-count-claim-types.ts::CountClaim (POS: 注册表条目的形状)
 *
 * [OUTPUT]
 * - SECURITY_CLAIMS: 安全类数量宣称：子进程环境变量过滤的名字表、MCP 静态预检的危险名与前缀族、MCP 配置扫描的威胁类型、技能安装包内容扫描的类别与规则数
 *
 * [POS]
 * 数量型宣称注册表的安全分册（由 doc-count-claim-registry.ts 汇总）：这些数字写在安全架构页、竞品对比页与官网文案里，
 * 名字表或扫描规则一变，文案要跟着变；写错的代价是把过滤范围说得比实际大或小。
 * 官网文案里的技能扫描类别与规则数由官网侧 marketing-claim-registry.ts 守，这里只守文档页。
 */
import { HARNESS } from './doc-count-anchors';
import type { CountClaim } from './doc-count-claim-types';

const PROCESS_ENV = `${HARNESS}/core/security/process_env`;
const NAME_TABLES = `${PROCESS_ENV}/env_name_tables.py`;
const CODE_INJECTION = `${PROCESS_ENV}/code_injection_env.py`;
const BLACKLIST = `${HARNESS}/toolkits/code_execution/security/blacklist.py`;
const MCP = `${HARNESS}/toolkits/mcp`;
const SKILL_SCAN = `${HARNESS}/backends/skills/scanning/patterns`;

const SECURITY_PAGE = 'core-concepts/security-architecture.mdx';
const COMPETITOR_PAGE = 'getting-started/competitor-comparison.mdx';

export const SECURITY_CLAIMS: readonly CountClaim[] = [
  {
    // CORE 策略保留的系统与工具链变量名。数的是名单条目：小写代理变量（`http_proxy` 等）与大写写法各占一条。
    id: 'childEnvSafeNames',
    expect: 88,
    counter: { kind: 'text', file: NAME_TABLES, block: /^DEFAULT_CHILD_SAFE_ENV_KEYS\b/, entry: /^ {8}"[^"]+",$/gm },
    sentences: [
      { page: SECURITY_PAGE, en: [/short list of (\d+) safe names/], zh: [/(\d+) 个安全名字的短名单/] },
      { site: true, en: [/an (\d+)-name allowlist/], zh: [/CORE 只放行 (\d+) 个安全变量名/] },
    ],
  },
  {
    // 任何子进程环境都不带的具名变量。竞品对比页「它 54 个名字清单」说的是我们的这张表，竞品自己的清单数字另有句式，不在这里。
    id: 'childEnvNamedVariables',
    expect: 54,
    counter: { kind: 'text', file: NAME_TABLES, block: /^FORBIDDEN_EXACT_KEYS\b/, entry: /^ {8}"[A-Z_]+",$/gm },
    sentences: [
      {
        page: SECURITY_PAGE,
        en: [
          /is one of (\d+) named variables/,
          /is not one of the (\d+) \(for example/,
          /name fragments, (\d+) named variables and \d+ prefixes\)/,
        ],
        zh: [/属于 (\d+) 个具名变量/, /不在 (\d+) 个具名变量里/, /个名字字段、(\d+) 个具名变量、\d+ 个前缀）/],
      },
      {
        page: COMPETITOR_PAGE,
        en: [/sits on a list of (\d+) sensitive and code-injecting names/, /is not on its list of (\d+), such as/],
        zh: [/在 (\d+) 个敏感与代码注入类名字清单里/, /又不在它 (\d+) 个名字清单里/],
      },
      {
        site: true,
        en: [/credential-name fragments, (\d+) named variables and/],
        zh: [/个凭据字眼、(\d+) 个具名变量与/],
      },
    ],
  },
  {
    id: 'childEnvCredentialFragments',
    expect: 13,
    counter: { kind: 'text', file: NAME_TABLES, block: /^SENSITIVE_WILDCARDS\b/, entry: /^ {4}"[A-Z_]+",$/gm },
    sentences: [
      {
        page: SECURITY_PAGE,
        en: [/one of (\d+) credential fragments/, /\((\d+) name fragments, \d+ named variables and \d+ prefixes\)/],
        zh: [/名字含 (\d+) 个凭据字段之一/, /（(\d+) 个名字字段、\d+ 个具名变量、\d+ 个前缀）/],
      },
      { site: true, en: [/strips (\d+) credential-name fragments/], zh: [/ALL 按 (\d+) 个凭据字眼/] },
    ],
  },
  {
    id: 'childEnvPrefixes',
    expect: 6,
    counter: { kind: 'text', file: NAME_TABLES, block: /^DANGEROUS_PREFIXES\b/, entry: /^ {4}"[A-Z_]+",$/gm },
    sentences: [
      {
        page: SECURITY_PAGE,
        en: [/one of (\w+) prefixes/, /named variables and (\d+) prefixes\)/],
        zh: [/以([一二两三四五六七八九十]+)个前缀/, /个具名变量、(\d+) 个前缀）/],
      },
      { site: true, en: [/named variables and (\d+) prefix families/], zh: [/个具名变量与 (\d+) 类前缀/] },
    ],
  },
  {
    // MCP 静态预检拒绝的具名变量：加载器与注入名集合并上重定向名集合（代码里的 `a | b`），同名只算一个。
    // 数的是名单条目：小写代理变量（`http_proxy` 等）与大写写法各占一条；预检比对前把名字转大写，所以忽略大小写的不同名字比条目数少。
    id: 'mcpDangerousEnvNames',
    expect: 65,
    counter: {
      kind: 'union',
      parts: [
        // 该文件里 8 空格缩进的引号串只出现在四个注入名集合里。
        { kind: 'text', file: CODE_INJECTION, entry: /^ {8}"([A-Z_0-9]+)",$/gm },
        { kind: 'text', file: BLACKLIST, block: /^_REDIRECTION_ENV_VARS\b/, entry: /^ {8}"([A-Za-z_0-9]+)",$/gm },
      ],
    },
    sentences: [
      { page: SECURITY_PAGE, en: [/\((\d+) named variables plus four name families/], zh: [/（(\d+) 个具名变量，外加/] },
      { site: true, en: [/(\d+) dangerous variable names and/], zh: [/(\d+) 个危险变量名与/] },
    ],
  },
  {
    // 前缀族 = 注入类前缀元组 + 黑名单里追加的 GIT_SSL_；两处用「元组括号内的引号串」取，换行排版不影响。
    id: 'mcpDangerousEnvPrefixFamilies',
    expect: 4,
    counter: {
      kind: 'union',
      parts: [
        { kind: 'text', file: CODE_INJECTION, entry: /(?<=^CODE_INJECTION_ENV_PREFIXES[^=\n]*= \([^)]*)"([A-Z_]+)"/gm },
        { kind: 'text', file: BLACKLIST, entry: /(?<=^DANGEROUS_ENV_PREFIXES[^=\n]*= \([^)]*)"([A-Z_]+)"/gm },
      ],
    },
    sentences: [
      { page: SECURITY_PAGE, en: [/plus (\w+) name families/], zh: [/([一二两三四五六七八九十]+)个名字族/] },
      { site: true, en: [/dangerous variable names and (\d+) prefix families/], zh: [/个危险变量名与 (\d+) 类前缀/] },
    ],
  },
  {
    // 配置扫描的威胁类型：配置扫描器里直接写出的类型，并上规则表里的类型，同一类型只算一个。
    id: 'mcpThreatTypes',
    expect: 14,
    counter: {
      kind: 'union',
      parts: [
        { kind: 'text', file: `${MCP}/config_scan.py`, entry: /threat_type="([a-z_]+)"/g },
        {
          kind: 'text',
          file: `${MCP}/config_scan_patterns.py`,
          block: /^INJECTION_PATTERN_SPECS\b/,
          entry: /^ {8}"([a-z]+_[a-z_]+)",$/gm,
        },
      ],
    },
    sentences: [
      {
        page: SECURITY_PAGE,
        en: [/scanned against (\d+) threat types/, /scanned for (\d+) threat types/],
        zh: [/自动扫描 (\d+) 种威胁类型/, /相同的 (\d+) 类威胁扫描/],
      },
      { site: true, en: [/MCP config scan for (\d+) threat types/], zh: [/MCP配置扫描(\d+)种威胁类型/] },
    ],
  },
  {
    // 技能安装包扫描的威胁类别：包 `__init__.py` 的类别表一行一个类别。
    id: 'skillScanCategories',
    expect: 27,
    counter: { kind: 'text', file: `${SKILL_SCAN}/__init__.py`, entry: /^ {4}\("[a-z_]+", [A-Z_]+_PATTERNS\),$/gm },
    sentences: [
      { page: SECURITY_PAGE, en: [/patterns across (\d+) threat categories/], zh: [/规则覆盖 (\d+) 类威胁/] },
      {
        page: COMPETITOR_PAGE,
        en: [/\((\d+) categories and \d+ rules, plus an inspection/, /(\d+)-category \/ \d+-pattern static scanning/],
        zh: [/（(\d+) 类、\d+ 条规则，外加/, /(\d+) 类威胁 \/ \d+ 条模式静态扫描/],
      },
    ],
  },
  {
    // 每条扫描规则在规则文件里带一个严重级别，按级别标注的出现次数数规则；规则分写在每个类别的文件里，新增文件自动纳入。
    id: 'skillScanPatterns',
    expect: 121,
    counter: { kind: 'dirText', dir: SKILL_SCAN, suffix: '.py', entry: /ScanSeverity\.(?:CRITICAL|HIGH|MEDIUM|LOW)/g },
    sentences: [
      { page: SECURITY_PAGE, en: [/\| (\d+) patterns across/], zh: [/\| (\d+) 规则覆盖/] },
      {
        page: COMPETITOR_PAGE,
        en: [/\(\d+ categories and (\d+) rules, plus an inspection/, /\d+-category \/ (\d+)-pattern static scanning/],
        zh: [/（\d+ 类、(\d+) 条规则，外加/, /\d+ 类威胁 \/ (\d+) 条模式静态扫描/],
      },
    ],
  },
];
