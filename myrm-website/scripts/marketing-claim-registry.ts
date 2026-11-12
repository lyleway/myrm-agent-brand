/**
 * [INPUT]
 * - 无运行时依赖（纯数据）
 *
 * [OUTPUT]
 * - COUNT_CLAIMS：数量型宣称注册表（概念 → 代码锚点 → 期望值 → 三语官网文案里的取数正则）
 *
 * [POS]
 * check-marketing-claims.ts 的数据面：新增或调整一条数量型宣称只改本文件，断言逻辑留在守门脚本里。
 */

/** 数量型宣称注册表：概念 → 代码锚点（相对仓库根）→ 期望值 → 锚点里必须出现的字面量。 */
export const COUNT_CLAIMS = [
  {
    id: 'builtinAgents',
    anchor: 'myrm-agent/myrm-agent-server/app/services/agent/builtin_agent_specs.py',
    expect: 28,
    literal: '28 built-in agent specs',
    slide: 'i18nLocalization',
    locales: {
      zh: [/(\d+)\s*个内置智能体/, /(\d+)×6/],
      en: [/(\d+)\s*built-in agents/, /(\d+)×6/],
      ko: [/(\d+)×6/],
    },
  },
  {
    id: 'channels',
    anchor: 'myrm-agent/myrm-agent-server/app/channels/providers/registry.py',
    expect: 26,
    literal: null, // 数量由注册项计数得到，见 countMatches
    countPattern: /^\s{4}"([a-z_]+)":\s*ChannelSpec\(/gm,
    // 前置断言排除 "BM25 channels"；zh 排除另一条宣称 "17 渠道 Bot API 直发文件附件"。
    locales: {
      zh: [/(\d+)\s*(?:个)?渠道(?!\s*Bot API)/],
      en: [/(?<![\w.])(\d+)\s*(?:IM )?channels/],
      ko: [/(?<![\w.])(\d+)\s*채널/],
    },
  },
  {
    id: 'skillCategories',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/backends/skills/scanning/patterns/__init__.py',
    expect: 27,
    literal: null,
    countPattern: /^\s{4}\("[a-z_]+", [A-Z_]+_PATTERNS\),$/gm,
    // 限定「威胁类别」语境，避免命中同页其它「N 类 / N categories」。
    locales: {
      zh: [/(\d+)\s*(?:种威胁类别|类威胁)/],
      en: [/(\d+)[\s-]*categor(?:y|ies)\s*[,/]\s*\d+[\s-]*patterns?/i],
      ko: [/(\d+)\s*개\s*위협\s*(?:카테고리|범주)/],
    },
  },
  {
    id: 'skillPatterns',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/backends/skills/scanning/patterns',
    expect: 117,
    literal: null,
    countPattern: /ScanSeverity\.(CRITICAL|HIGH|MEDIUM|LOW)/g,
    locales: { zh: [/(\d+)\s*条模式/], en: [/(\d+)\s*patterns/], ko: [/(\d+)\s*개 패턴/] },
  },
  {
    id: 'skillHighRisk',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/backends/skills/scanning/patterns',
    expect: 94,
    literal: null,
    countPattern: /ScanSeverity\.(CRITICAL|HIGH)/g,
    locales: {
      zh: [/(\d+)\s*条\s*CRITICAL\/HIGH/],
      en: [/(\d+)\s*rated CRITICAL\/HIGH/],
      ko: [/(\d+)\s*개 CRITICAL\/HIGH/],
    },
  },
  {
    id: 'evalBenchmarkTasks',
    anchor: 'myrm-agent/myrm-agent-server/app/core/eval/wb_bench/download.py',
    expect: 260,
    literal: null,
    slide: 'evalLab',
    sumPattern: /task_count\s*=\s*(\d+)/g,
    locales: { zh: [], en: [], ko: [] },
  },
  {
    id: 'bashCompressors',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/meta_tools/bash/_compression/compressors.py',
    expect: 10,
    literal: null,
    countPattern: /^class \w+Compressor:/gm,
    locales: {
      zh: [/(\d+)\s*个命令专用语义压缩器/],
      en: [/(\d+)\s*command-specific semantic compressors/],
      ko: [/(\d+)개의 명령별 의미 체계 압축기/],
    },
  },
  {
    id: 'connectorDoctorCodes',
    anchor: 'myrm-agent/myrm-agent-server/app/services/connect/doctor_check.py',
    expect: 9,
    literal: null,
    countPattern: /^DOCTOR_[A-Z_]+ = /gm,
    slide: 'connectorDoctor',
    locales: { zh: [], en: [], ko: [] },
  },
  {
    id: 'humanizeModes',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/browser/pool/config.py',
    expect: 3,
    literal: null,
    slide: 'humanizedBrowsing',
    countPattern: /^\s{4}(FAST|DEFAULT|CAREFUL) = /gm,
    locales: { zh: [], en: [], ko: [] },
  },
  {
    id: 'lifecycleHooks',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/core/hooks/types.py',
    expect: 12,
    literal: null,
    countPattern: /^\s{4}([A-Z_]+)\s*=\s*"([a-z_]+)"$/gm,
    slide: 'functionHooks',
    locales: { zh: [/(\d+)\+?\s*生命周期钩点/], en: [/(\d+)\+?\s*lifecycle hooks/], ko: [] },
  },
  // 以下两条百分比没有可复现的公开测量依据：锚点是站点或产品自己的文案，只防轮播磁贴与文案互相漂移，不构成性能证据。
  {
    id: 'sandboxPeekBandwidth',
    anchor: 'myrm-agent-brand/myrm-website/locales/zh.json',
    expect: 90,
    literal: '带宽消耗较纯 VNC 骤降 90%',
    slide: 'agentSandbox',
    slideOnlyIf: '%',
    locales: { zh: [], en: [], ko: [] },
  },
  {
    id: 'subagentTokenSaving',
    anchor: 'myrm-agent/myrm-agent-frontend/locales/zh.json',
    expect: 85,
    literal: 'Token 账单立降 ~85%',
    slide: 'multiAgent',
    slideOnlyIf: '%',
    locales: { zh: [], en: [], ko: [] },
  },
  {
    id: 'artifactPreviewTypes',
    anchor: 'myrm-agent/myrm-agent-frontend/src/components/features/artifacts/renderers',
    expect: 11,
    literal: null,
    dirCount: { exclude: ['_ARCH.md', '__tests__', 'SkeletonLoader.tsx', 'NoPreview.tsx'] },
    slide: 'filePreview',
    locales: { zh: [], en: [], ko: [] },
  },
  {
    id: 'officeWriteAuditSignals',
    anchor:
      'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/meta_tools/file_ops/validators/office_bash_audit.py',
    expect: 6,
    literal: null,
    countPattern: /warnings\.(append|extend)\(/g,
    slide: 'officeFidelity',
    locales: { zh: [/(\d+)\s*类写后体检信号/], en: [/(\d+)\s*post-write check signals/], ko: [] },
  },
  {
    id: 'mermaidDslKinds',
    anchor: 'myrm-agent/myrm-agent-frontend/src/components/features/artifacts/renderers/architecture/ArchitecturePreview.tsx',
    expect: 4,
    literal: null,
    countPattern: /content\.includes\('(graph |flowchart |sequenceDiagram|classDiagram)'\)/g,
    slide: 'richRendering',
    locales: { zh: [/(\d+)\s*类 DSL/], en: [/(\d+)\s*DSL kinds/], ko: [] },
  },
  {
    id: 'planningTodoCap',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/meta_tools/progress/schemas.py',
    expect: 20,
    literal: 'MAX_TODOS = 20',
    locales: { zh: [/MAX_TODOS=(\d+)/], en: [/MAX_TODOS=(\d+)/], ko: [/MAX_TODOS=(\d+)/] },
  },
  // Kanban 的 LLM 工具按角色分组：编排者 6、执行者 6，full 档（两组都开）12。前后断言只取「6 orchestrator / 6 worker」这一处句式。
  {
    id: 'kanbanOrchestratorTools',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/kanban/_orchestrator_tools.py',
    expect: 6,
    literal: null,
    countPattern: /^\s{4}@tool\("kanban_/gm,
    locales: {
      zh: [/orchestrator (\d+) \/ Worker \d+/],
      en: [/(\d+)(?= orchestrator \/ \d+ worker)/],
      ko: [/(\d+)(?= 오케스트레이터 \/ \d+ 작업자)/],
    },
  },
  {
    id: 'kanbanWorkerTools',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/kanban/_worker_tools.py',
    expect: 6,
    literal: null,
    countPattern: /^\s{4}@tool\("kanban_/gm,
    locales: {
      zh: [/orchestrator \d+ \/ Worker (\d+)/],
      en: [/(?<=orchestrator \/ )(\d+)(?= worker)/],
      ko: [/(?<=오케스트레이터 \/ )(\d+)(?= 작업자)/],
    },
  },
  {
    id: 'kanbanFullToolSet',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/kanban',
    expect: 12,
    literal: null,
    countPattern: /^\s{4}@tool\("kanban_/gm,
    locales: { zh: [/full 仅 opt-in (\d+)/], en: [/full opt-in (\d+)/], ko: [/전체 옵트인 (\d+)/] },
  },
  {
    id: 'contextSafetyVeto',
    anchor:
      'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/context_management/pipeline/processors/pre_compact_processor.py',
    expect: 90,
    literal: 'pressure_ratio >= 0.90',
    locales: { zh: [/(\d+)% 物理窗口动态 Safety Veto/], en: [/(\d+)% dynamic window Safety Veto/], ko: [] },
  },
  {
    id: 'deletedChatGuardMinutes',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/memory/strategies/chat_fence.py',
    expect: 15,
    // 900 秒 = 15 分钟：删除对话后这段时间内拒绝由该对话衍生的记忆写入。
    literal: '_CLOSED_FOR_SECONDS = 900.0',
    locales: { zh: [/(\d+) 分钟保护/], en: [/(\d+)-minute guard/], ko: [/(\d+)분 보호/] },
  },
  {
    id: 'e2eChromeCdpPort',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/browser/pool/chrome_discovery.py',
    expect: 9333,
    literal: '_MYRM_E2E_DEFAULT_PORT = 9333',
    locales: { zh: [/CDP (\d+)/], en: [/CDP (\d+)/], ko: [/CDP (\d+)/] },
  },
] as const;
