import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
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

// A project that drifted from the contract: the navigation lists a single language and no marketing page, a page
// sits on disk outside the navigation, and the desktop app page has no mobile hub section in en and a section
// whose slug is not the link anchor in zh.
const drift = withScratchTree(
  {
    'docs.json': JSON.stringify({ navigation: { languages: [{ language: 'en', tabs: [{ groups: [{ pages: [] }] }] }] } }),
    'docs/getting-started/orphan.mdx': '# Orphan\n',
    'docs/getting-started/desktop-app.mdx': '# Desktop app\n',
    'docs/zh/getting-started/desktop-app.mdx': '## 错误 Mobile Hub\n',
  },
  (root) => collectDocsViolations(root).errors,
);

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

  test('a navigation entry is reported missing only when its page is absent from the given root', () => {
    for (const absent of ['docs/getting-started/desktop-app', 'docs/zh/getting-started/desktop-app']) {
      expect(report.errors).toContain(`Missing MDX file for ${absent}: ${join(fixtureRoot, `${absent}.mdx`)}`);
    }
    for (const present of [OTHER_PAGE, `docs/${ZH_OTHER_REL}`].map((page) => page.replace(/\.mdx$/, ''))) {
      expect(report.errors.some((m) => m.startsWith(`Missing MDX file for ${present}:`))).toBe(false);
    }
  });

  test('the mobile hub page is read from the given root', () => {
    expect(report.errors).toContain('Mobile hub target doc not found: docs/getting-started/desktop-app.mdx');
  });

  test('reports the page counts the summary line prints', () => {
    expect(report.mintlifyPageCount).toBe(new Set(NAVIGATION_PAGE_IDS.flat()).size);
    expect(report.mdxFileCount).toBe(Object.keys(PAGES).length);
  });
});

describe('validate-docs-slugs: a project that drifted from the contract', () => {
  test('a navigation that is not exactly the docs languages is reported', () => {
    const wording = `docs.json navigation.languages must be exactly ${DOCS_LOCALES.join(', ')} (found en)`;
    expect(drift.some((m) => m.startsWith(wording))).toBe(true);
  });

  test.each(DOCS_LOCALES)('%s: marketing pages missing from the navigation are reported', (locale) => {
    for (const marketingPath of MARKETING_DOC_PATHS) {
      const urlPath = localizedDocsPath(marketingPath, locale);
      expect(drift).toContain(`Marketing path ${urlPath} (${locale}) is not listed in myrm-docs/docs.json`);
    }
  });

  test('a page on disk outside the navigation is reported as an orphan', () => {
    expect(drift).toContain('Orphan MDX (on disk but not in docs.json navigation): docs/getting-started/orphan');
  });

  test('a desktop app page without a mobile hub section is reported', () => {
    expect(drift).toContain('No "## ...Mobile Hub..." section heading found in docs/getting-started/desktop-app.mdx');
  });

  test('a mobile hub heading whose slug is not the link anchor is reported', () => {
    const wording = 'Anchor mismatch in docs/zh/getting-started/desktop-app.mdx: heading "错误 Mobile Hub"';
    expect(drift.some((m) => m.startsWith(wording))).toBe(true);
  });
});
