/**
 * [INPUT]
 * - none (constants)
 *
 * [OUTPUT]
 * - SERVER, FRONTEND, HARNESS, HARNESS_TESTS, SKILLS: myrm-agent/ 里各处源码与内容库的根（相对 monorepo 根）
 *
 * [POS]
 * 数量型宣称注册表的共享路径前缀：各领域分册的代码锚点都从这里起算，目录结构变了只改这里。
 */
export const SERVER = 'myrm-agent/myrm-agent-server/app';
export const FRONTEND = 'myrm-agent/myrm-agent-frontend/src';
export const HARNESS = 'myrm-agent/myrm-agent-harness/src/myrm_agent_harness';
export const HARNESS_TESTS = 'myrm-agent/myrm-agent-harness/tests';
export const SKILLS = 'myrm-agent/myrm-agent-server/assets/prebuilt_skills';
