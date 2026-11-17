import { describe, expect, test } from 'bun:test';
import { DOCS_LOCALES, MARKETING_DOC_PATHS, localizedDocsPath } from '../src/lib/docs-contract';
import { GATE_SAMPLES, type GateName } from './copy-gate-samples';
import { withScratchTree } from './scratch-tree';
import { collectDocsViolations } from './validate-docs-slugs';

const COMPARISON_PAGE = 'docs/getting-started/competitor-comparison.mdx';
const OTHER_PAGE = 'docs/getting-started/quickstart.mdx';
// Paths relative to docs/, the form the zh English prose gate reports and registers pages in.
const ZH_COMPARISON_REL = 'zh/getting-started/competitor-comparison.mdx';
const ZH_OTHER_REL = 'zh/getting-started/quickstart.mdx';
const ENGLISH_SENTENCE = 'The key architectural leader-worker design stays in sync.';

const PAGES: Readonly<Record<string, string>> = {
  [COMPARISON_PAGE]: `${GATE_SAMPLES.roadmapCitation.text}\n`,
  [OTHER_PAGE]: `${GATE_SAMPLES.roadmapCitation.text}\n${GATE_SAMPLES.legacyUrl.text}\n`,
  [`docs/${ZH_COMPARISON_REL}`]: `${ENGLISH_SENTENCE}\n`,
  [`docs/${ZH_OTHER_REL}`]: `${ENGLISH_SENTENCE}\n`,
};

const NAVIGATION_PAGE_IDS = DOCS_LOCALES.map((locale) =>
  MARKETING_DOC_PATHS.map((marketingPath) => `docs${localizedDocsPath(marketingPath, locale)}`),
);

// The navigation lists the marketing pages but no page exists on disk, so the contract reports them missing:
// noise here. The assertions below look only for the messages of the checks under test.
const DOCS_JSON = JSON.stringify({
  navigation: {
    languages: DOCS_LOCALES.map((language, index) => ({
      language,
      tabs: [{ groups: [{ pages: NAVIGATION_PAGE_IDS[index] }] }],
    })),
  },
  note: GATE_SAMPLES.legacyUrl.text,
});
const { fixtureRoot, report } = withScratchTree({ 'docs.json': DOCS_JSON, ...PAGES }, (root) => ({
  fixtureRoot: root,
  report: collectDocsViolations(root),
}));

function reported(gate: GateName, file: string): boolean {
  return report.errors.some((m) => m.startsWith(GATE_SAMPLES[gate].messagePrefix) && m.includes(`in myrm-docs/${file}`));
}

function zhEnglishProseReported(rel: string): boolean {
  return report.errors.some((m) => m.startsWith(`Zh English prose in ${rel}:`));
}

describe('validate-docs-slugs', () => {
  test('the docs copy gates scan docs.json and every page', () => {
    expect(reported('legacyUrl', 'docs.json')).toBe(true);
    expect(reported('legacyUrl', OTHER_PAGE)).toBe(true);
  });

  test('the roadmap citation gate scans the comparison page and no other page', () => {
    expect(reported('roadmapCitation', COMPARISON_PAGE)).toBe(true);
    expect(reported('roadmapCitation', OTHER_PAGE)).toBe(false);
  });

  test('the zh English prose gate scans the zh comparison page and no other zh page', () => {
    expect(zhEnglishProseReported(ZH_COMPARISON_REL)).toBe(true);
    expect(zhEnglishProseReported(ZH_OTHER_REL)).toBe(false);
  });

  test('navigation, pages and headings are read from the given root', () => {
    expect(report.errors.some((m) => m.startsWith('Missing MDX file for ') && m.includes(fixtureRoot))).toBe(true);
    expect(report.errors).toContain('Mobile hub target doc not found: docs/getting-started/desktop-app.mdx');
  });

  test('reports the page counts the summary line prints', () => {
    expect(report.mintlifyPageCount).toBe(new Set(NAVIGATION_PAGE_IDS.flat()).size);
    expect(report.mdxFileCount).toBe(Object.keys(PAGES).length);
  });
});
