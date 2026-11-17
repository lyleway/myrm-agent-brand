import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { collectClaimViolations } from './check-marketing-claims';
import { GATE_SAMPLES, type GateName } from './copy-gate-samples';
import { LOCALES } from './locale-files';
import { COUNT_CLAIMS } from './marketing-claim-registry';
import { withScratchTree } from './scratch-tree';

const APP_LOCALE = 'myrm-agent/myrm-agent-frontend/locales/en.json';

// The app locale carries one sample per gate, including gates that police only the other surfaces. The repo
// root does not exist, so every code anchor is reported missing: noise here. The assertions below look only
// for the messages of the checks under test.
const SITE_LOCALE = JSON.stringify({ marketing: { highlightsCarousel: { slides: { demo: { stat: '86%' } } } } });
const APP_LOCALE_DOCUMENT = JSON.stringify({ samples: Object.values(GATE_SAMPLES).map((sample) => sample.text) });
const { errors, ossLocaleFileCount } = withScratchTree(
  { 'site/locales/en.json': SITE_LOCALE, 'site/locales/zh.json': SITE_LOCALE, 'app/en.json': APP_LOCALE_DOCUMENT },
  (root) =>
    collectClaimViolations({
      repoRoot: join(root, 'repo'),
      websiteRoot: join(root, 'site'),
      ossLocalesDir: join(root, 'app'),
    }),
);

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
