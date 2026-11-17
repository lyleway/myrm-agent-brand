/**
 * [INPUT]
 * - 无运行时依赖（纯常量）
 *
 * [OUTPUT]
 * - GATE_SAMPLES: 每道文案门禁一条会触发它的样例文案，连同该门禁自己的报错前缀
 * - GateName: 门禁名
 *
 * [POS]
 * 文案门禁的样例库：接线测试与三个校验脚本的夹具测试共用，一道门禁换了措辞只改这里。
 */

interface GateSample {
  readonly text: string;
  /** Each gate words its own message; the prefix is what proves that gate ran. */
  readonly messagePrefix: string;
}

export const GATE_SAMPLES = {
  legacyUrl: { text: 'Open app.myrm.ai to start', messagePrefix: 'Legacy URL (' },
  retiredClaim: { text: 'Cuts first-turn tokens by 86%', messagePrefix: 'Retired claim (' },
  unmeasuredPercent: {
    text: 'cutting bandwidth by 90% compared to raw VNC',
    messagePrefix: 'Unmeasured percentage claim in ',
  },
  unmeasuredPerformance: {
    text: 'in-process hybrid search under 10ms with zero IPC',
    messagePrefix: 'Unmeasured performance claim in ',
  },
  unnamedCompetitor: { text: 'Competitors only ship a CLI', messagePrefix: 'Unnamed competitor claim in ' },
  roadmapCitation: { text: 'Voice mode is on the roadmap (#251)', messagePrefix: 'Roadmap item number in ' },
  emphasis: { text: 'a **bold** claim in a field no component renders as bold', messagePrefix: 'Bold markers (**) in ' },
  nativeEmoji: { text: 'Tip \u{1F4A1} here', messagePrefix: 'Native emoji in ' },
  testCount: { text: '534+ 技能安全测试', messagePrefix: 'Per-feature test count ' },
} as const satisfies Record<string, GateSample>;

export type GateName = keyof typeof GATE_SAMPLES;
