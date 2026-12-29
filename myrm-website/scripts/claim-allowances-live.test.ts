import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PERCENT_CLAIM_ALLOWANCES, findRawPercentClaims } from './unmeasured-percent-claims';
import { PERFORMANCE_CLAIM_ALLOWANCES, findRawPerformanceClaims } from './unmeasured-performance-claims';
import { UNNAMED_COMPETITOR_ALLOWANCES, findRawUnnamedCompetitorClaims } from './unnamed-competitor-claims';
import { resolveMonorepoRoot } from './monorepo-root';

/**
 * An allowance excuses one figure or sentence in shipped copy. Once the sentence is reworded or removed, a leftover
 * entry would silently excuse any future claim that reuses its text, so every entry must still excuse a
 * claim somewhere in the copy the validators scan. Entries that live in the public app locales can only
 * be verified while that checkout sits beside this one (CI clones it); without it they are skipped.
 *
 * The brand copy is found from this repository's own root, never through a directory name: the deploy build
 * clones the repository under a name of its own, and a path that spells the name out reads no copy there.
 */
const BRAND_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const DOCS_DIR = join(BRAND_ROOT, 'myrm-docs', 'docs');
const SITE_LOCALES_DIR = join(BRAND_ROOT, 'myrm-website', 'locales');
const APP_LOCALES_DIR = join(resolveMonorepoRoot(BRAND_ROOT), 'myrm-agent', 'myrm-agent-frontend', 'locales');

type ClaimSpan = { readonly start: number; readonly end: number };

function listFiles(dir: string, pattern: RegExp, recursive: boolean): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return recursive ? listFiles(path, pattern, true) : [];
    return pattern.test(name) ? [path] : [];
  });
}

function readLines(files: readonly string[]): string[] {
  return files.flatMap((file) => readFileSync(file, 'utf8').split('\n'));
}

const BRAND_LINES = readLines([
  ...listFiles(DOCS_DIR, /\.mdx?$/, true),
  ...listFiles(SITE_LOCALES_DIR, /\.json$/, false),
]);
const APP_LINES = readLines(listFiles(APP_LOCALES_DIR, /\.json$/, false));

function excusesAClaim(snippet: string, lines: readonly string[], findRaw: (line: string) => readonly ClaimSpan[]): boolean {
  return lines.some((line) => {
    for (let from = line.indexOf(snippet); from !== -1; from = line.indexOf(snippet, from + snippet.length)) {
      const to = from + snippet.length;
      if (findRaw(line).some((claim) => claim.start < to && from < claim.end)) return true;
    }
    return false;
  });
}

describe('the copy under test is present', () => {
  test('the brand docs and site locales are readable', () => {
    expect(BRAND_LINES.length).toBeGreaterThan(1000);
  });
});

describe.each([
  ['percent', PERCENT_CLAIM_ALLOWANCES, findRawPercentClaims],
  ['performance', PERFORMANCE_CLAIM_ALLOWANCES, findRawPerformanceClaims],
  ['unnamed competitor', UNNAMED_COMPETITOR_ALLOWANCES, findRawUnnamedCompetitorClaims],
] as const)('%s allowances', (_gate, allowances, findRaw) => {
  test.each(allowances.map(({ snippet }) => snippet))('"%s" still excuses a claim in the shipped copy', (snippet) => {
    if (excusesAClaim(snippet, BRAND_LINES, findRaw)) return;
    if (APP_LINES.length === 0) return;
    expect(excusesAClaim(snippet, APP_LINES, findRaw)).toBe(true);
  });
});
