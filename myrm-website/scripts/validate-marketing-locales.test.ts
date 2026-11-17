import { afterAll, describe, expect, test } from 'bun:test';
import { CLOUD_PLAN_KEYS } from '../src/components/marketing/cloud/cloud-marketing-keys';
import { COMPARE_ROW_KEYS } from '../src/components/marketing/landing/marketing-keys';
import { GATE_SAMPLES } from './copy-gate-samples';
import { LOCALES } from './locale-files';
import { createScratchTree } from './scratch-tree';
import { collectLocaleViolations } from './validate-marketing-locales';

const ROW = COMPARE_ROW_KEYS[0];
const PLAN = CLOUD_PLAN_KEYS[0];

// The smallest locale document that reaches each wired check. Every other key of the contract is reported
// missing, which is noise here: the assertions below look only for the messages of the checks under test.
const LOCALE_DOCUMENT = JSON.stringify({
  marketing: { whyMyrmAgent: { rows: { [ROW]: { hermes: '_maybe' } } } },
  cloud: { pricingPreview: { plans: { [PLAN]: { price: '$999999' } } } },
  sample: GATE_SAMPLES.nativeEmoji.text,
});

const tree = createScratchTree({
  'locales/en.json': LOCALE_DOCUMENT,
  'locales/zh.json': LOCALE_DOCUMENT,
  'locales/de.json': '{}',
});
afterAll(tree.dispose);
const errors = collectLocaleViolations(tree.root);

describe('validate-marketing-locales', () => {
  test.each(LOCALES)('%s: the site locale copy gates scan the locale file', (locale) => {
    const { messagePrefix } = GATE_SAMPLES.nativeEmoji;
    expect(errors.some((m) => m.startsWith(messagePrefix) && m.includes(`myrm-website/locales/${locale}.json`))).toBe(true);
  });

  test.each(LOCALES)('%s: a competitor cell marker other than _no and _yes is flagged', (locale) => {
    expect(errors.some((m) => m.startsWith(`[${locale}] marketing.whyMyrmAgent.rows.${ROW}.hermes starts with "_"`))).toBe(true);
  });

  test.each(LOCALES)('%s: cloud pricing is reconciled against the billing catalog', (locale) => {
    const prefix = `[${locale}] cloud.pricingPreview.plans.${PLAN}.price=$999999 != CP catalog $`;
    expect(errors.some((m) => m.startsWith(prefix))).toBe(true);
  });

  test.each(LOCALES)('%s: every locale section is read from the given root', (locale) => {
    for (const missing of ['marketing.whyMyrmAgent.scrollHint', 'cloud.hero.differentiator', 'notFound.title']) {
      expect(errors).toContain(`[${locale}] missing ${missing}`);
    }
  });

  test('the locale file manifest is read from the given root', () => {
    expect(errors.some((m) => m.startsWith('[manifest] locales/ must hold exactly') && m.includes('found de.json'))).toBe(true);
  });
});
