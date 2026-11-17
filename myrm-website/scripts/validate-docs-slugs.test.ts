import { afterAll, describe, expect, test } from 'bun:test';
import { DOCS_LOCALES, MARKETING_DOC_PATHS, localizedDocsPath } from '../src/lib/docs-contract';
import { GATE_SAMPLES, type GateName } from './copy-gate-samples';
import { createScratchTree } from './scratch-tree';
import { collectDocsViolations } from './validate-docs-slugs';

const COMPARISON_PAGE = 'docs/getting-started/competitor-comparison.mdx';
const OTHER_PAGE = 'docs/getting-started/quickstart.mdx';

const NAVIGATION_PAGE_IDS = DOCS_LOCALES.map((locale) =>
  MARKETING_DOC_PATHS.map((marketingPath) => `docs${localizedDocsPath(marketingPath, locale)}`),
);

// The navigation lists the marketing pages but no page exists on disk, so the contract reports them missing:
// noise here. The assertions below look only for the messages of the checks under test.
const tree = createScratchTree({
  'docs.json': JSON.stringify({
    navigation: {
      languages: DOCS_LOCALES.map((language, index) => ({
        language,
        tabs: [{ groups: [{ pages: NAVIGATION_PAGE_IDS[index] }] }],
      })),
    },
    note: GATE_SAMPLES.legacyUrl.text,
  }),
  [COMPARISON_PAGE]: `${GATE_SAMPLES.roadmapCitation.text}\n`,
  [OTHER_PAGE]: `${GATE_SAMPLES.roadmapCitation.text}\n${GATE_SAMPLES.legacyUrl.text}\n`,
});
afterAll(tree.dispose);
const report = collectDocsViolations(tree.root);

function reported(gate: GateName, file: string): boolean {
  return report.errors.some((m) => m.startsWith(GATE_SAMPLES[gate].messagePrefix) && m.includes(`in myrm-docs/${file}`));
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

  test('navigation, pages and headings are read from the given root', () => {
    expect(report.errors.some((m) => m.startsWith('Missing MDX file for ') && m.includes(tree.root))).toBe(true);
    expect(report.errors).toContain('Mobile hub target doc not found: docs/getting-started/desktop-app.mdx');
  });

  test('reports the page counts the summary line prints', () => {
    expect(report.mintlifyPageCount).toBe(new Set(NAVIGATION_PAGE_IDS.flat()).size);
    expect(report.mdxFileCount).toBe(2);
  });
});
