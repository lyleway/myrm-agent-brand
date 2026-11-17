import { describe, expect, test } from 'bun:test';
import { CLOUD_PLAN_KEYS } from '../src/components/marketing/cloud/cloud-marketing-keys';
import {
  BENTO_KEYS,
  COMPARE_ROW_KEYS,
  HIGHLIGHT_SLIDE_KEYS,
  INTEGRATION_LIST_DELIMITER,
  highlightSlideBasePath,
} from '../src/components/marketing/landing/marketing-keys';
import { GATE_SAMPLES } from './copy-gate-samples';
import { LOCALES } from './locale-files';
import { withScratchTree } from './scratch-tree';
import { collectLocaleViolations } from './validate-marketing-locales';

const ROW = COMPARE_ROW_KEYS[0];
const PLAN = CLOUD_PLAN_KEYS[0];
const OTHER_PLAN = CLOUD_PLAN_KEYS[1];
const BENTO = BENTO_KEYS[0];
const SLIDE_PATH = highlightSlideBasePath(HIGHLIGHT_SLIDE_KEYS[0]);

// The smallest locale document that reaches each wired check. Every other key of the contract is reported
// missing, which is noise here: the assertions below look only for the messages of the checks under test.
const LOCALE_DOCUMENT = JSON.stringify({
  marketing: { whyMyrmAgent: { rows: { [ROW]: { hermes: '_maybe' } } }, integrations: { llmList: 'a' } },
  cloud: { pricingPreview: { plans: { [PLAN]: { price: '$999999' } } } },
  sample: GATE_SAMPLES.nativeEmoji.text,
});

const errors = withScratchTree(
  { 'locales/en.json': LOCALE_DOCUMENT, 'locales/zh.json': LOCALE_DOCUMENT, 'locales/de.json': '{}' },
  collectLocaleViolations,
);

// A document that breaks every rule policing what the key contract does not list, copy over its size limit and
// the integration chips. The values are far past their limits, so retuning a limit does not touch this fixture.
function driftedDocument(integrations: { llmList: string; toolsList: string }): string {
  return JSON.stringify({
    marketing: {
      advantages: { items: { [BENTO]: { point4: 'x' }, unlisted: {} } },
      whyMyrmAgent: { rows: { unlisted: {} } },
      highlightsCarousel: {
        slides: { [HIGHLIGHT_SLIDE_KEYS[0]]: { tag4: 'x', desc: 'x'.repeat(5000) }, unlisted: {} },
      },
      engineeringDepth: {},
      highlights: {},
      extendedHighlights: {},
      useCases: { items: { unlisted: {} } },
      faq: { items: { unlisted: {} } },
      integrations,
    },
    cloud: { pricingPreview: { plans: { [PLAN]: { wu: '999999 WU' } } } },
  });
}

// The locales differ in chip counts (en 0 and 1, zh 2 and 3), so the cross-locale parity check fires too.
const drifted = withScratchTree(
  {
    'locales/en.json': driftedDocument({ llmList: INTEGRATION_LIST_DELIMITER, toolsList: 'x'.repeat(500) }),
    'locales/zh.json': driftedDocument({
      llmList: ['a', 'b'].join(INTEGRATION_LIST_DELIMITER),
      toolsList: ['a', 'b', 'c'].join(INTEGRATION_LIST_DELIMITER),
    }),
  },
  collectLocaleViolations,
);

// Each rule reports under the locale's own name; the prefix pins the rule without repeating its whole wording.
const PER_LOCALE_RULES: ReadonlyArray<readonly [rule: string, prefix: (locale: string) => string]> = [
  ['a Bento item outside BENTO_KEYS', (l) => `[${l}] unexpected marketing.advantages.items.unlisted `],
  ['a fourth Bento bullet', (l) => `[${l}] advantages.items.${BENTO}.point4 exceeds max `],
  ['a compare row outside COMPARE_ROW_KEYS', (l) => `[${l}] unregistered marketing.whyMyrmAgent.rows.unlisted `],
  ['a fourth carousel tag', (l) => `[${l}] ${SLIDE_PATH}.tag4 exceeds max `],
  ['an over-long carousel description', (l) => `[${l}] ${SLIDE_PATH}.desc exceeds `],
  ['a carousel slide outside HIGHLIGHT_SLIDE_KEYS', (l) => `[${l}] unexpected marketing.highlightsCarousel.slides.unlisted `],
  ['the retired engineeringDepth section', (l) => `[${l}] legacy marketing.engineeringDepth must be removed`],
  ['the retired highlights section', (l) => `[${l}] legacy marketing.highlights must be removed`],
  ['the retired extendedHighlights section', (l) => `[${l}] legacy marketing.extendedHighlights must be removed`],
  ['a use case outside USE_CASE_KEYS', (l) => `[${l}] unexpected marketing.useCases.items.unlisted `],
  ['an FAQ item outside FAQ_ITEM_KEYS', (l) => `[${l}] unexpected marketing.faq.items.unlisted `],
  ['a WU quota that differs from the billing plan', (l) => `[${l}] cloud.pricingPreview.plans.${PLAN}.wu=999999 != CP plans monthly_wu=`],
];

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

  test.each(LOCALES)('%s: a price or WU quota that does not parse is reported', (locale) => {
    expect(errors).toContain(`[${locale}] cloud.pricingPreview.plans.${OTHER_PLAN}.price is not parseable USD`);
    expect(errors).toContain(`[${locale}] cloud.pricingPreview.plans.${PLAN}.wu is not parseable WU`);
  });

  test.each(LOCALES)('%s: a missing integration list is reported without failing on its sibling', (locale) => {
    expect(errors).toContain(`[${locale}] marketing.integrations.toolsList must be a non-empty string`);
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

describe('validate-marketing-locales: a drifted locale document', () => {
  test.each(LOCALES.flatMap((locale) => PER_LOCALE_RULES.map(([rule, prefix]) => [locale, rule, prefix(locale)] as const)))(
    '%s: %s is reported',
    (_locale, _rule, prefix) => {
      expect(drifted.some((m) => m.startsWith(prefix))).toBe(true);
    },
  );

  test('an integration list without a chip and a chip over the length limit are reported', () => {
    expect(drifted).toContain('[en] marketing.integrations.llmList must contain at least one chip segment');
    expect(drifted.some((m) => m.startsWith('[en] marketing.integrations.toolsList chip "'))).toBe(true);
  });

  test('integration lists with different chip counts across the locales are reported', () => {
    expect(drifted).toContain('[manifest] integrations.llmList chip count mismatch (en=0, zh=2)');
    expect(drifted).toContain('[manifest] integrations.toolsList chip count mismatch (en=1, zh=3)');
  });
});
