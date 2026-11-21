import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { pageIds } from './check-docs-links';
import {
  FRONTEND_SRC,
  checkDocsPath,
  collectProductDocLinkViolations,
  findDocsUrlCalls,
  listProductionSources,
} from './check-product-doc-links';

const IDS = new Set([
  '/guides/tunnel',
  '/zh/guides/tunnel',
  '/getting-started/introduction',
  '/zh/getting-started/introduction',
  '/guides/english-only',
]);

describe('findDocsUrlCalls', () => {
  test.each([
    ['a single-quoted path', "getDocsUrl('/guides/tunnel', locale)"],
    ['a double-quoted path', 'getDocsUrl("/guides/tunnel", locale)'],
    ['a template without substitutions', 'getDocsUrl(`/guides/tunnel`, locale)'],
    ['a call through a namespace', "deploy.getDocsUrl('/guides/tunnel', locale)"],
  ])('reads the literal path of %s', (_label, call) => {
    expect(findDocsUrlCalls(`const url = ${call};`, 'a.ts')).toEqual([{ line: 1, path: '/guides/tunnel' }]);
  });

  test.each([
    ['an identifier', 'getDocsUrl(page, locale)'],
    ['a template with a substitution', 'getDocsUrl(`/guides/${slug}`, locale)'],
    ['a concatenation', "getDocsUrl('/guides/' + slug, locale)"],
    ['no argument', 'getDocsUrl()'],
  ])('reports %s as not a literal', (_label, call) => {
    expect(findDocsUrlCalls(`const url = ${call};`, 'a.ts')).toEqual([{ line: 1, path: null }]);
  });

  test('ignores the definition, comments, strings and references that only name the function', () => {
    const source = [
      'export function getDocsUrl(path: string, locale: string): string {',
      '  return path + locale;',
      '}',
      "// getDocsUrl('/missing', locale)",
      "/* getDocsUrl('/missing', locale) */",
      "const text = \"getDocsUrl('/missing', locale)\";",
      'const alias = getDocsUrl;',
    ].join('\n');
    expect(findDocsUrlCalls(source, 'a.ts')).toEqual([]);
  });

  test('finds calls inside JSX and reports their line', () => {
    const source = ['export const Link = () => (', "  <a href={getDocsUrl('/guides/tunnel', locale)}>docs</a>", ');'].join(
      '\n',
    );
    expect(findDocsUrlCalls(source, 'Link.tsx')).toEqual([{ line: 2, path: '/guides/tunnel' }]);
  });
});

describe('checkDocsPath', () => {
  test.each(['/guides/tunnel', '/getting-started/introduction'])('accepts %s, present in both languages', (path) => {
    expect(checkDocsPath(path, IDS)).toBeNull();
  });

  test.each([
    ['/', '没有根页面'],
    ['guides/tunnel', '必须以 / 开头'],
    ['/guides/missing', '英文页不存在'],
    ['/zh/guides/tunnel', '不带语言前缀'],
    ['/guides/english-only', '中文页不存在'],
  ])('rejects %s: %s', (path, reason) => {
    expect(checkDocsPath(path, IDS)).toContain(reason);
  });
});

const workdir = mkdtempSync(join(tmpdir(), 'product-doc-links-'));
afterAll(() => rmSync(workdir, { recursive: true, force: true }));

function fixture(name: string, files: Record<string, string>): string {
  const root = join(workdir, name);
  for (const [relPath, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, relPath)), { recursive: true });
    writeFileSync(join(root, relPath), content);
  }
  return root;
}

describe('production sources', () => {
  test('leave out test directories and test files', () => {
    const root = fixture('sources', {
      'components/Good.tsx': "export const a = getDocsUrl('/guides/tunnel', 'en');",
      'components/__tests__/Bad.tsx': "getDocsUrl('/missing', 'en');",
      'lib/__tests__/kit.ts': "getDocsUrl('/missing', 'en');",
      'lib/other.test.ts': "getDocsUrl('/missing', 'en');",
      'lib/Plain.ts': 'export const b = 1;',
      'lib/notes.md': "getDocsUrl('/missing', 'en')",
    });
    expect(listProductionSources(root)).toEqual(['components/Good.tsx', 'lib/Plain.ts']);
  });

  test('report every call with its file and line, and count them all', () => {
    const root = fixture('violations', {
      'a/Fine.tsx': "export const a = getDocsUrl('/guides/tunnel', 'en');",
      'a/Broken.tsx': ["const ok = getDocsUrl('/getting-started/introduction', 'zh');", "const bad = getDocsUrl('/guides/missing', 'zh');"].join(
        '\n',
      ),
      'b/Dynamic.ts': 'export const c = getDocsUrl(page, locale);',
      'b/Untested.ts': "export const d = getDocsUrl('/guides/english-only', 'en');",
      'b/__tests__/Skipped.ts': "export const e = getDocsUrl('/guides/missing', 'en');",
    });

    expect(collectProductDocLinkViolations(root, IDS)).toEqual({
      calls: 5,
      errors: [
        'a/Broken.tsx:2: 英文页不存在 → /guides/missing',
        'b/Dynamic.ts:1: getDocsUrl 的第一个实参必须是字面量页面路径',
        'b/Untested.ts:1: 中文页不存在 → /guides/english-only',
      ],
    });
  });
});

// 产品代码只能在 myrm-agent/ 与本仓库并列时核对；没有并列的 myrm-agent/ 时整体跳过。
describe.skipIf(!existsSync(FRONTEND_SRC))('product code against the docs site', () => {
  test('every getDocsUrl call points at a page that exists in both languages', () => {
    const report = collectProductDocLinkViolations(FRONTEND_SRC, pageIds());
    expect(report.errors).toEqual([]);
    expect(report.calls).toBeGreaterThan(0);
  }, 120_000);
});
