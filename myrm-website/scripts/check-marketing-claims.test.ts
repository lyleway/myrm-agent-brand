import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { MISATTRIBUTED_PHRASES, UNDELIVERED_WORDS, collectClaimViolations } from './check-marketing-claims';
import { GATE_SAMPLES, type GateName } from './copy-gate-samples';
import { LOCALES } from './locale-files';
import { COUNT_CLAIMS } from './marketing-claim-registry';
import { withScratchTree } from './scratch-tree';

const APP_LOCALE = 'myrm-agent/myrm-agent-frontend/locales/en.json';

type ClaimId = (typeof COUNT_CLAIMS)[number]['id'];

function claim(id: ClaimId) {
  const found = COUNT_CLAIMS.find((c) => c.id === id);
  if (!found) throw new Error(`COUNT_CLAIMS has no claim ${id}`);
  return found;
}

function slideOf(id: ClaimId): string {
  const found = claim(id);
  if (!('slide' in found)) throw new Error(`${id} names no carousel slide`);
  return found.slide;
}

/** The three directories the guard reads, laid out under one scratch root. */
function rootsIn(root: string) {
  return { repoRoot: join(root, 'repo'), websiteRoot: join(root, 'site'), ossLocalesDir: join(root, 'app') };
}

// The app locale carries one sample per gate, including gates that police only the other surfaces. The repo
// root does not exist, so every code anchor is reported missing: noise here. The assertions below look only
// for the messages of the checks under test.
const SITE_LOCALE = JSON.stringify({ marketing: { highlightsCarousel: { slides: { demo: { stat: '86%' } } } } });
const APP_LOCALE_DOCUMENT = JSON.stringify({ samples: Object.values(GATE_SAMPLES).map((sample) => sample.text) });
const { errors, ossLocaleFileCount } = withScratchTree(
  { 'site/locales/en.json': SITE_LOCALE, 'site/locales/zh.json': SITE_LOCALE, 'app/en.json': APP_LOCALE_DOCUMENT },
  (root) => collectClaimViolations(rootsIn(root)),
);

// A tree whose claims disagree with the code and with the copy: four anchors that do not reproduce their
// expected value (one per way a claim can count), a carousel tile and a sentence of the copy that state a
// different figure, an en copy without the registered sentence, and one phrase and one word the guard bans.
// The app locales directory is absent.
const SLIDE = slideOf('builtinAgents');
const FIGURE = '5';
const DRIFT_TREE: Readonly<Record<string, string>> = {
  'site/locales/zh.json': JSON.stringify({
    marketing: {
      highlightsCarousel: { slides: { [SLIDE]: { stat: FIGURE } } },
      copy: `${FIGURE} 个内置智能体 ${MISATTRIBUTED_PHRASES[0]} ${UNDELIVERED_WORDS[0]}`,
    },
  }),
  'site/locales/en.json': JSON.stringify({ marketing: { highlightsCarousel: { slides: { [SLIDE]: { stat: FIGURE } } } } }),
  [`repo/${claim('builtinAgents').anchor}`]: claim('builtinAgents').literal ?? '',
  [`repo/${claim('planningTodoCap').anchor}`]: '',
  [`repo/${claim('evalBenchmarkTasks').anchor}`]: '',
  [`repo/${claim('bashCompressors').anchor}`]: '',
  [`repo/${claim('artifactPreviewTypes').anchor}/Only.tsx`]: '',
};
const drift = withScratchTree(DRIFT_TREE, (root) => collectClaimViolations(rootsIn(root)).errors);

// The wording each way of failing to reproduce an expected value reports, with the figure the tree yields.
const ANCHOR_DRIFT: ReadonlyArray<readonly [id: ClaimId, prefix: string]> = [
  ['planningTodoCap', `[planningTodoCap] 锚点里找不到 ${claim('planningTodoCap').literal}`],
  ['evalBenchmarkTasks', `[evalBenchmarkTasks] 锚点求和 0 ≠ 期望值 ${claim('evalBenchmarkTasks').expect}`],
  ['artifactPreviewTypes', `[artifactPreviewTypes] 锚点目录计数 1 ≠ 期望值 ${claim('artifactPreviewTypes').expect}`],
  ['bashCompressors', `[bashCompressors] 锚点计数 0 ≠ 期望值 ${claim('bashCompressors').expect}`],
];

function reported(gate: GateName): boolean {
  return errors.some((m) => m.startsWith(GATE_SAMPLES[gate].messagePrefix) && m.includes(`in ${APP_LOCALE}`));
}

describe('check-marketing-claims', () => {
  test('the app locales answer to the unmeasured percentage and performance gates', () => {
    expect(reported('unmeasuredPercent')).toBe(true);
    expect(reported('unmeasuredPerformance')).toBe(true);
  });

  test('the app locales are not held to the gates of the other copy surfaces', () => {
    expect(reported('legacyUrl')).toBe(false);
    expect(reported('nativeEmoji')).toBe(false);
    expect(reported('roadmapCitation')).toBe(false);
  });

  test.each(LOCALES)('%s: the website locale is read from the given root', (locale) => {
    expect(errors.some((m) => m.startsWith(`[stat] ${locale} 轮播磁贴 demo 的 stat 是百分比 86%`))).toBe(true);
  });

  test('the code anchors are resolved under the given repo root', () => {
    expect(errors.filter((m) => m.includes('锚点文件不存在'))).toHaveLength(COUNT_CLAIMS.length);
  });

  test('counts the app locale files it scanned', () => {
    expect(ossLocaleFileCount).toBe(1);
  });
});

describe('check-marketing-claims: a tree whose claims disagree with the code', () => {
  test.each(ANCHOR_DRIFT)('%s: an anchor that does not reproduce its expected value is reported', (_id, prefix) => {
    expect(drift.some((m) => m.startsWith(prefix))).toBe(true);
  });

  test.each(LOCALES)('%s: a carousel tile whose figure differs from the code is reported', (locale) => {
    const message = `[builtinAgents] ${locale} 轮播磁贴 ${SLIDE}.stat = ${FIGURE}，与代码 SSOT ${claim('builtinAgents').expect} 不一致`;
    expect(drift).toContain(message);
  });

  test('a figure in the copy that differs from the code is reported', () => {
    expect(drift.some((m) => m.startsWith(`[builtinAgents] zh 官网数字 ${FIGURE} ≠ 代码 SSOT ${claim('builtinAgents').expect}`))).toBe(true);
  });

  test('a registered sentence missing from the copy is reported', () => {
    expect(drift.some((m) => m.startsWith('[builtinAgents] en 官网文案里找不到已登记的句式 '))).toBe(true);
  });

  test('a misattributing phrase and an undelivered capability word are reported', () => {
    expect(drift).toContain(`[attribution] zh 官网出现归属拔高表述「${MISATTRIBUTED_PHRASES[0]}」`);
    expect(drift).toContain(`[claim] zh 官网出现未交付能力词「${UNDELIVERED_WORDS[0]}」`);
  });

  test('a missing app locales directory is reported', () => {
    expect(drift.some((m) => m.startsWith('[claims] 应用内 locales 不存在或为空: '))).toBe(true);
  });
});
