/**
 * [INPUT]
 * - locales/zh.json, locales/en.json marketing namespace（由 validate 脚本校验）
 *
 * [OUTPUT]
 * - BENTO_KEYS, COMPARE_ROW_KEYS, HIGHLIGHT_SLIDE_KEYS, USE_CASE_KEYS, FAQ_ITEM_KEYS, INTEGRATION_LIST_DELIMITER, highlightSlideBasePath
 *
 * [POS]
 * 落地页 i18n 键清单唯一来源；组件与 validate-marketing-locales.ts 均引用此处。
 */

export const BENTO_KEYS = [
  'selfEvolution',
  'security',
  'reliability',
  'costEfficiency',
  'visualControl',
  'taskModes',
] as const;

export type BentoKey = (typeof BENTO_KEYS)[number];

/** Marketing carousel slides — narrative highlights (not Bento taxonomy). */
export const HIGHLIGHT_SLIDE_KEYS = [
  'agentSandbox',
  'memoryStorageResilience',
  'evidenceDiscipline',
  'rewindUndo',
  'humanReview',
  'officeFidelity',
  'omniChannel',
  'evalLab',
] as const;

export type HighlightSlideKey = (typeof HIGHLIGHT_SLIDE_KEYS)[number];

export const COMPARE_ROW_KEYS = [
  'memory',
  'knowledgeGraph',
  'wikiKnowledgeBase',
  'smartForgetting',
  'incognitoMode',
  'privacySafeShare',
  'shareLink',
  'cascadeDeletion',
  'sandbox',
  'subAgent',
  'dynamicWorkflow',
  'dynamicDiscovery',
  'multiChannel',
  'voiceInteraction',
  'securityLayers',
  'goalMode',
  'skillEvolution',
  'cron',
  'gui',
  'chatHistoryManagement',
  'desktopApp',
  'multimodel',
  'tokenEfficiency',
  'costRouting',
  'usageLedgerAccuracy',
  'contextPipeline',
  'extremeAntiExplosion',
  'outputSanitization',
  'mcpToolCoercion',
  'errorRecovery',
  'gatewayToolcallResilience',
  'failureAttribution',
  'toolIntegration',
  'toolProfileSsot',
  'unifiedToolGateway',
  'computerUse',
  'browserEngine',
  'browserSiteLimits',
  'outsideFolderAccess',
  'multimodalGeneration',
  'webFetch',
  'tunnel',
  'mobileRemote',
  'agentTemplates',
  'companion',
  'multiModelConsensus',
  'fileEditSafety',
  'ptcEngine',
  'cjkMigration',
  'workspaceRulesCompat',
  'configRuntime',
  'cacheObservability',
  'shellCompression',
  'toolOutputIntelligence',
  'pixelDiff',
  'toolSecurity',
  'privateKeyMasking',
  'approvalNoteToModel',
  'approvalEditArgs',
  'approvalDiffRollback',
  'skillEffectAttribution',
  'credentialVault',
  'groupAccountSafety',
  'channelSendOnRequest',
  'visionFusion',
  'searchIntelligence',
  'smartDesktopDistribution',
  'desktopNativeBridge',
  'antiBlockingTitle',
  'steerToken',
  'threeDGraph',
  'chatOpsIM',
  'serverless',
  'datasetsExport',
  'agentSkills',
  'appshotFlowPad',
  'crossPlatformHandoff',
  'configSync',
  'taskResilience',
  'externalAgentChat',
  'kanbanUI',
  'kanbanExternalLane',
  'taskSkillConfig',
  'acceptanceContract',
  'projectMilestone',
  'modelArenaRanking',
  'dynamicArtifacts',
  'officialDocuments',
  'longTaskOrchestration',
  'harnessUpgradeContract',
  'benchmarkProfile',
  'evalFramework',
  'regressionGuard',
  'gitPrPipeline',
  'codeReviewDiscipline',
  'workspaceReviewDiff',
  'securePushCredential',
  'autoCommitIdentity',
  'reversibleFileChanges',
  'parallelE2eSignoff',
  'skillPermissionGate',
  'perAgentIterationBudget',
  'agentPluginMemory',
  'agentPluginRuntime',
  'smartCommandInput',
  'taskWorkspaceRow',
  'stopTransparency',
  'memoryEvolutionAudit',
  'parallelSessionIsolation',
  'groundedClaims',
  'publishComplianceGate',
  'deliverableBundle',
  'modelFailoverKeepsContext',
  'officeFidelity',
  'controlledSpend',
  'desktopStateVisibility',
  'approvalPayloadAudit',
  'installedApps',
  'upgradeRollbackInsurance',
  'unattendedGuardrails',
  'marketingClaimIntegrity',
  'pluginInstallSafety',
] as const;

export type CompareRowKey = (typeof COMPARE_ROW_KEYS)[number];


export const COMPARE_TAB_KEYS = ['all', 'coding', 'memory', 'security', 'automation', 'reliability', 'platform'] as const;

export type CompareTabKey = (typeof COMPARE_TAB_KEYS)[number];

/** Rows shown per compare-table tab (`all` = every row). */
export const COMPARE_TAB_ROWS: Record<CompareTabKey, readonly CompareRowKey[]> = {
  all: COMPARE_ROW_KEYS,
  coding: [
    'externalAgentChat',
    'gitPrPipeline',
    'codeReviewDiscipline',
    'workspaceReviewDiff',
    'securePushCredential',
    'autoCommitIdentity',
    'reversibleFileChanges',
  ],
  memory: [
    'memory',
    'knowledgeGraph',
    'wikiKnowledgeBase',
    'smartForgetting',
    'incognitoMode',
    'companion',
    'cjkMigration',
    'workspaceRulesCompat',
    'searchIntelligence',
    'agentTemplates',
    'agentPluginMemory',
    'memoryEvolutionAudit',
  ],
  security: ['groundedClaims', 'sandbox', 'securityLayers', 'toolSecurity', 'privateKeyMasking', 'approvalNoteToModel', 'approvalEditArgs', 'approvalDiffRollback', 'skillEffectAttribution', 'skillPermissionGate', 'credentialVault', 'groupAccountSafety', 'channelSendOnRequest', 'fileEditSafety', 'privacySafeShare', 'shareLink', 'cascadeDeletion', 'toolIntegration', 'toolProfileSsot', 'unifiedToolGateway', 'publishComplianceGate', 'approvalPayloadAudit', 'browserSiteLimits', 'outsideFolderAccess', 'pluginInstallSafety'],
  automation: [
    'subAgent',
    'kanbanUI',
    'kanbanExternalLane',
    'taskSkillConfig',
    'acceptanceContract',
    'projectMilestone',
    'dynamicWorkflow',
    'dynamicDiscovery',
    'multiChannel',
    'voiceInteraction',
    'computerUse',
    'browserEngine',
    'multimodalGeneration',
    'webFetch',
    'deliverableBundle',
    'tunnel',
    'mobileRemote',
    'cron',
    'goalMode',
    'skillEvolution',
    'pixelDiff',
    'visionFusion',
    'longTaskOrchestration',
    'dynamicArtifacts',
    'officialDocuments',
    'officeFidelity',
    'controlledSpend',
    'unattendedGuardrails',
  ],
  reliability: [
    'tokenEfficiency',
    'costRouting',
    'usageLedgerAccuracy',
    'modelArenaRanking',
    'contextPipeline',
    'extremeAntiExplosion',
    'outputSanitization',
    'mcpToolCoercion',
    'errorRecovery',
    'gatewayToolcallResilience',
    'failureAttribution',
    'multimodel',
    'multiModelConsensus',
    'ptcEngine',
    'cacheObservability',
    'shellCompression',
    'toolOutputIntelligence',
    'antiBlockingTitle',
    'datasetsExport',
    'agentSkills',
    'benchmarkProfile',
    'evalFramework',
    'regressionGuard',
    'parallelE2eSignoff',
    'perAgentIterationBudget',
    'stopTransparency',
    'modelFailoverKeepsContext',
    'desktopStateVisibility',
    'upgradeRollbackInsurance',
  ],
  platform: ['gui', 'chatHistoryManagement', 'parallelSessionIsolation', 'desktopApp', 'smartDesktopDistribution', 'appshotFlowPad', 'configRuntime', 'harnessUpgradeContract', 'crossPlatformHandoff', 'configSync', 'taskResilience', 'steerToken', 'threeDGraph', 'chatOpsIM', 'serverless', 'smartCommandInput', 'agentPluginRuntime', 'taskWorkspaceRow', 'desktopNativeBridge', 'installedApps', 'marketingClaimIntegrity'],
};

export function highlightSlideBasePath(slideKey: HighlightSlideKey): string {
  return `highlightsCarousel.slides.${slideKey}`;
}

/** Compare table row fields required in both locales. */
export const COMPARE_ROW_FIELDS = ['feature', 'hermes', 'openclaw', 'myrmAgent'] as const;

export const USE_CASE_KEYS = ['research', 'coding', 'automation', 'content', 'office', 'team'] as const;

export type UseCaseKey = (typeof USE_CASE_KEYS)[number];

export const FAQ_ITEM_KEYS = ['what', 'pronounce', 'local', 'data', 'embedWindow', 'cloudResources', 'optionalExtras', 'commerceSupport', 'migrate', 'personalAgent', 'complexWork', 'ghostError', 'captcha', 'ecosystem', 'regression', 'openSource', 'deviceHardware', 'platformVerification', 'agentAddress', 'deepseekHarness', 'oneAssistantDay'] as const;

export type FaqItemKey = (typeof FAQ_ITEM_KEYS)[number];

/** `integrations.llmList` / `integrations.toolsList` are one string; each chip is a segment split on this delimiter. */
export const INTEGRATION_LIST_DELIMITER = ' · ';
