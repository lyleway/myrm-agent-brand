/**
 * [INPUT]
 * - 无运行时依赖（纯数据）
 *
 * [OUTPUT]
 * - COUNT_CLAIMS：数量型宣称注册表（概念 → 代码锚点 → 期望值 → 中英官网文案里的取数正则）
 *
 * [POS]
 * check-marketing-claims.ts 的数据面：新增或调整一条数量型宣称只改本文件，断言逻辑留在守门脚本里。
 */

/** 数量型宣称注册表：概念 → 代码锚点（相对仓库根）→ 期望值 → 锚点里必须出现的字面量。 */
export const COUNT_CLAIMS = [
  {
    id: 'builtinAgents',
    anchor: 'myrm-agent/myrm-agent-server/app/services/agent/builtin_agent_specs.py',
    expect: 27,
    literal: '27 built-in agent specs',
    slide: 'i18nLocalization',
    locales: {
      zh: [/(\d+)\s*个内置智能体/],
      en: [/(\d+)\s*built-in agents/],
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
    },
  },
  {
    id: 'skillPatterns',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/backends/skills/scanning/patterns',
    expect: 121,
    literal: null,
    countPattern: /ScanSeverity\.(CRITICAL|HIGH|MEDIUM|LOW)/g,
    locales: { zh: [/(\d+)\s*条模式/], en: [/(\d+)\s*patterns/] },
  },
  {
    id: 'skillHighRisk',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/backends/skills/scanning/patterns',
    expect: 98,
    literal: null,
    countPattern: /ScanSeverity\.(CRITICAL|HIGH)/g,
    locales: {
      zh: [/(\d+)\s*条\s*CRITICAL\/HIGH/],
      en: [/(\d+)\s*rated CRITICAL\/HIGH/],
    },
  },
  {
    id: 'evalBenchmarkTasks',
    anchor: 'myrm-agent/myrm-agent-server/app/core/eval/wb_bench/download.py',
    expect: 260,
    literal: null,
    slide: 'evalLab',
    sumPattern: /task_count\s*=\s*(\d+)/g,
    locales: { zh: [], en: [] },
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
    },
  },
  {
    id: 'connectorDoctorCodes',
    anchor: 'myrm-agent/myrm-agent-server/app/services/connect/doctor_check.py',
    expect: 9,
    literal: null,
    countPattern: /^DOCTOR_[A-Z_]+ = /gm,
    slide: 'connectorDoctor',
    locales: { zh: [], en: [] },
  },
  {
    id: 'humanizeModes',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/browser/pool/humanize_config.py',
    expect: 3,
    literal: null,
    slide: 'humanizedBrowsing',
    countPattern: /^\s{4}(FAST|DEFAULT|CAREFUL) = /gm,
    locales: { zh: [], en: [] },
  },
  {
    id: 'lifecycleHooks',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/core/hooks/types.py',
    expect: 12,
    literal: null,
    countPattern: /^\s{4}([A-Z_]+)\s*=\s*"([a-z_]+)"$/gm,
    slide: 'functionHooks',
    locales: { zh: [/(\d+)\+?\s*生命周期钩点/], en: [/(\d+)\+?\s*lifecycle hooks/] },
  },
  {
    id: 'artifactPreviewTypes',
    anchor: 'myrm-agent/myrm-agent-frontend/src/components/features/artifacts/renderers',
    expect: 11,
    literal: null,
    dirCount: { exclude: ['_ARCH.md', '__tests__', 'SkeletonLoader.tsx', 'NoPreview.tsx'] },
    slide: 'filePreview',
    locales: { zh: [], en: [] },
  },
  {
    id: 'officeWriteAuditSignals',
    anchor:
      'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/meta_tools/file_ops/validators/office_bash_audit.py',
    expect: 6,
    literal: null,
    countPattern: /warnings\.(append|extend)\(/g,
    slide: 'officeFidelity',
    locales: { zh: [/(\d+)\s*类写后体检信号/], en: [/(\d+)\s*post-write check signals/] },
  },
  {
    id: 'mermaidDslKinds',
    anchor: 'myrm-agent/myrm-agent-frontend/src/components/features/artifacts/renderers/architecture/ArchitecturePreview.tsx',
    expect: 4,
    literal: null,
    countPattern: /content\.includes\('(graph |flowchart |sequenceDiagram|classDiagram)'\)/g,
    slide: 'richRendering',
    locales: { zh: [/(\d+)\s*类 DSL/], en: [/(\d+)\s*DSL kinds/] },
  },
  {
    id: 'planningTodoCap',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/meta_tools/progress/schemas.py',
    expect: 20,
    literal: 'MAX_TODOS = 20',
    locales: { zh: [/MAX_TODOS=(\d+)/], en: [/MAX_TODOS=(\d+)/] },
  },
  // Kanban 的 LLM 工具按角色分组：编排者 6、执行者 6，full 档（两组都开）12。前后断言只取「6 orchestrator / 6 worker」这一处句式。
  // 编排者的工具分在 `_add_task_tool.py` 与 `_orchestrator_tools.py` 两个文件里，所以对整个目录按工具名计数；执行者只在 `_worker_tools.py`。
  {
    id: 'kanbanOrchestratorTools',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/kanban',
    expect: 6,
    literal: null,
    countPattern: /^\s{4}@tool\("kanban_(?:add_task|list_tasks|unblock|cancel_task|retry_task|revise_plan)"\)/gm,
    locales: {
      zh: [/orchestrator (\d+) \/ Worker \d+/],
      en: [/(\d+)(?= orchestrator \/ \d+ worker)/],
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
    },
  },
  {
    id: 'kanbanFullToolSet',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/kanban',
    expect: 12,
    literal: null,
    countPattern: /^\s{4}@tool\("kanban_/gm,
    locales: { zh: [/full 仅 opt-in (\d+)/], en: [/full opt-in (\d+)/] },
  },
  {
    id: 'contextSafetyVeto',
    anchor:
      'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/context_management/pipeline/processors/pre_compact_processor.py',
    expect: 90,
    literal: 'pressure_ratio >= 0.90',
    locales: { zh: [/(\d+)% 物理窗口动态 Safety Veto/], en: [/(\d+)% dynamic window Safety Veto/] },
  },
  {
    id: 'deletedChatGuardMinutes',
    anchor: 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/toolkits/memory/strategies/chat_fence.py',
    expect: 15,
    // 900 秒 = 15 分钟：删除对话后这段时间内拒绝由该对话衍生的记忆写入。
    literal: '_CLOSED_FOR_SECONDS = 900.0',
    locales: { zh: [/(\d+) 分钟保护/], en: [/(\d+)-minute guard/] },
  },
  {
    id: 'builtinProviders',
    anchor: 'myrm-agent/myrm-agent-frontend/src/store/config/providerCatalog.ts',
    expect: 28,
    literal: null,
    // 设置页预设目录里每个内置提供商恰有一行 `isBuiltIn: true,`。
    countPattern: /^\s{4}isBuiltIn: true,$/gm,
    locales: { zh: [/(\d+) 内置供应商/], en: [/(\d+) built-in providers/] },
  },
  {
    id: 'importableKeyProviders',
    anchor: 'myrm-agent/myrm-agent-server/app/services/migration/env_secrets.py',
    expect: 20,
    literal: null,
    // IMPORTABLE_PROVIDERS 字典每家一行 `    "id": "Name",`；别名表的键是大写环境变量名，不在此计数内。
    countPattern: /^ {4}"[a-z_]+": "[^"]+",$/gm,
    locales: { zh: [/(\d+) 家提供商的密钥/], en: [/for (\d+) providers/] },
  },
  {
    id: 'configKeys',
    anchor: 'myrm-agent/myrm-agent-frontend/src/services/config/types.ts',
    expect: 30,
    literal: null,
    // 配置同步层只认 `ConfigKey` 联合类型里的键，每个成员单占一行 `  | 'name'`。
    countPattern: /^ {2}\| '[A-Za-z_]+';?$/gm,
    locales: { zh: [/(\d+)种配置/], en: [/(\d+) config types/] },
  },
] as const;
