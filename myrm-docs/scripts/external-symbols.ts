/**
 * [INPUT]
 * - （无）纯数据：不属于 myrm-agent 代码、却会出现在文案行内代码里的合法标识符
 *
 * [OUTPUT]
 * - EXTERNAL_SYMBOLS: 标识符 → 登记原因；check-docs-symbols.ts 对其中的名字不查代码，且要求每一项至少被一处文案使用
 *
 * [POS]
 * 符号门禁的例外清单。只有下面五类可以登记：控制面自托管部署文件里的变量、分发根目录 compose 文件里的变量、
 * 对比段落里点名的竞品标识符、第三方与标准接口的名字、示例负载里的自定义取值。
 * myrm-agent 代码里的名字不登记（它们必须真实存在）；其余闭源仓库的内部名字不登记（它们不该出现在公开文案里）。
 */

const CONTROL_PLANE_DEPLOYMENT =
  '控制面自托管部署文件（control plane 仓库的 deploy/compose、监控规则）里的名字，随商业部署交付，不在 myrm-agent 里';
const DISTRIBUTION_COMPOSE = '分发根目录 docker-compose.yml / docker-compose.nas.yml 里的变量，分发根不在 myrm-agent 仓库内';
const COMPETITOR = '竞品或第三方项目自己的标识符，文案在对比段落里点名引用';
const THIRD_PARTY_API = '第三方与标准接口（浏览器 / CDP / OpenTelemetry）自己的名字';
const EXAMPLE_VALUE = '示例负载里由调用方自定义的取值，不是我方代码里的常量';

function register(reason: string, names: readonly string[]): Array<[string, string]> {
  return names.map((name): [string, string] => [name, reason]);
}

export const EXTERNAL_SYMBOLS: ReadonlyMap<string, string> = new Map<string, string>([
  ...register(CONTROL_PLANE_DEPLOYMENT, [
    'COMPOSE_PROFILES',
    'DOCKER_GID',
    'MYRM_CP_ADMIN_USER_IDS',
    'MYRM_CP_ENTERPRISE_LICENSE_KEY',
    'MYRM_CP_ENTERPRISE_LICENSE_PUBLIC_KEY',
    'MYRM_CP_MASTER_ENCRYPTION_KEY',
    'MYRM_CP_OIDC_ISSUER_URL',
    'MYRM_CP_RUNTIME',
    'MYRM_DOMAIN',
    'MYRM_VERSION',
    'docker_gvisor',
    'runbook_url',
  ]),
  ...register(DISTRIBUTION_COMPOSE, [
    'MEM_LIMIT',
    'MYRM_BIND_HOST',
    'MYRM_PORT',
    'NAS_CPUS',
    'NAS_FRONTEND_CPUS',
    'NAS_FRONTEND_MEM_LIMIT',
    'NAS_MEM_LIMIT',
    'WORKSPACE_PATH',
  ]),
  ...register(COMPETITOR, [
    'AgentToolResult',
    'FS_SANDBOX_DENIED',
    'HERMES_WRITE_SAFE_ROOT',
    'OnRequest',
    'PermissionPromptUnavailableError',
    '_scan_prose_for_phantom_ids',
    '_verify_created_cards',
    'additionalWritableRoots',
    'allowAgents',
    'allowBuilds',
    'askFallback',
    'auto_review',
    'baseHash',
    'delegate_tool_toolsets',
    'external_directory',
    'generateImages',
    'generate_image',
    'generate_video',
    'ghost_snapshot',
    'htmlToMarkdown',
    'image_generate',
    'include_only',
    'installPolicy',
    'kanban_create',
    'multi_agent',
    'music_generate',
    'nonInteractivePermissions',
    'profile_routes',
    'registerWritableRoot',
    'sessions_spawn',
    'shell_environment_policy',
    'smart_policy',
    'spawn_agent',
    'stale_ref',
    'text_to_speech',
    'update_plan',
    'use_payment_method',
    'video_generate',
    'watch_rss',
    'workboard_verify',
    'workspaceOnly',
    'write_approval',
    'yaml_text',
  ]),
  ...register(THIRD_PARTY_API, ['parentbased_always_on', 'scrollBy']),
  ...register(EXAMPLE_VALUE, [
    'android_tasker',
    'battery_low',
    'home_assistant',
    'ios_shortcuts',
    'location_arrived',
    'wifi_connected',
  ]),
]);
