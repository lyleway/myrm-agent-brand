import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { claimRootsFrom, collectCountClaimViolations } from './check-doc-count-claims';
import type { CountClaim, PageSentence } from './doc-count-claim-types';
import { COUNT_CLAIMS } from './doc-count-claim-registry';
import { blockAfter, countCode, type CodeCounter } from './doc-count-counters';

const scratch: string[] = [];

/** 在临时目录里搭一个 monorepo 布局：键是相对根的路径。 */
function layout(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'doc-count-claims-'));
  scratch.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

const VOICES_PY = `_DEFAULT_BASE_URLS: dict[str, str] = {
    "a": "x",
    "b": "y",
}

_DEFAULT_VOICES: dict[str, str] = {
    "a": "1",
    "b": "2",
    "c": "3",
}
`;

const PROBES_PY = `def discover():
    probes = [
        discover_a,
        discover_b,
    ]
    for probe in probes:
        discover_c(probe)
`;

const ENUMS_PY = `class MemoryType(StrEnum):
    A = "a"

    B = "b"


class Other(StrEnum):
    C = "c"
`;

const RENDERER_TSX = `export function render(type: string) {
  const cannotPreview = ['binary', 'archive'].includes(type);
  if (type === 'pdf' || type === 'svg') return null;
  return cannotPreview;
}
`;

describe('blockAfter', () => {
  test('stops at the closing bracket of the block, so a sibling dict is not counted', () => {
    const block = blockAfter(VOICES_PY, /^_DEFAULT_VOICES\b/);
    expect(block).toContain('"c": "3"');
    expect(block).not.toContain('"x"');
  });

  test('an indented list ends at the bracket of the same indentation', () => {
    const block = blockAfter(PROBES_PY, /^ {4}probes = \[/);
    expect(block).toContain('discover_b');
    expect(block).not.toContain('discover_c');
  });

  test('a class body ends at the next definition of the same level, blank lines inside do not end it', () => {
    const block = blockAfter(ENUMS_PY, /^class MemoryType\(/);
    expect(block).toContain('B = "b"');
    expect(block).not.toContain('C = "c"');
  });

  test('a missing start line throws instead of counting the whole file', () => {
    expect(() => blockAfter(VOICES_PY, /^_NOT_THERE\b/)).toThrow('起始行不存在');
  });

  test('a start pattern carrying the g flag still matches line by line', () => {
    expect(blockAfter(VOICES_PY, /^_DEFAULT_VOICES\b/g)).toContain('"a": "1"');
  });
});

describe('countCode', () => {
  const root = layout({
    'voices.py': VOICES_PY,
    'probes.py': PROBES_PY,
    'enums.py': ENUMS_PY,
    'renderer.tsx': RENDERER_TSX,
    'catalog/a.json': JSON.stringify([{ category: 'x' }, { category: 'y' }]),
    'catalog/b.json': JSON.stringify([{ category: 'x' }]),
    'catalog/notes.txt': 'not a catalog file',
    'manifest.json': JSON.stringify([
      { slug: 'one' },
      { slug: 'two', acceptsNewConfig: false },
      { slug: 'three', deploymentScope: 'local_tauri_only' },
      { slug: 'four', acceptsNewConfig: true },
    ]),
    'object.json': JSON.stringify({ not: 'an array' }),
    'templates/a.md': '# a',
    'templates/b.md': '# b',
    'templates/notes.txt': 'not a template',
    'templates/nested/c.md': '# c',
    'templates/archive.md/old.md': '# old',
  });

  const count = (counter: CodeCounter): number => countCode(counter, root);

  test('text entries are counted inside the block only', () => {
    expect(count({ kind: 'text', file: 'voices.py', block: /^_DEFAULT_VOICES\b/, entry: /^ {4}"[a-z]+": /gm })).toBe(3);
    expect(count({ kind: 'text', file: 'voices.py', entry: /^ {4}"[a-z]+": /gm })).toBe(5);
  });

  test('an entry pattern without the g flag counts every match', () => {
    expect(count({ kind: 'text', file: 'probes.py', block: /^ {4}probes = \[/, entry: /^ {8}discover_[a-z]+,$/m })).toBe(2);
  });

  test('class members are counted without the next class', () => {
    expect(count({ kind: 'text', file: 'enums.py', block: /^class MemoryType\(/, entry: /^ {4}[A-Z] = "/gm })).toBe(2);
  });

  test('a directory of JSON arrays is summed and non-JSON files are ignored', () => {
    expect(count({ kind: 'json', path: 'catalog' })).toBe(3);
  });

  test('distinct counts the values of one field', () => {
    expect(count({ kind: 'json', path: 'catalog', distinct: 'category' })).toBe(2);
  });

  test('exclude drops an entry that matches any listed field', () => {
    expect(count({ kind: 'json', path: 'manifest.json' })).toBe(4);
    expect(count({ kind: 'json', path: 'manifest.json', exclude: { acceptsNewConfig: false } })).toBe(3);
    expect(
      count({ kind: 'json', path: 'manifest.json', exclude: { acceptsNewConfig: false, deploymentScope: 'local_tauri_only' } }),
    ).toBe(2);
  });

  test('a JSON file that is not an array and a missing file both throw', () => {
    expect(() => count({ kind: 'json', path: 'object.json' })).toThrow('不是 JSON 数组');
    expect(() => count({ kind: 'json', path: 'absent.json' })).toThrow();
  });

  test('a difference subtracts the members of one array literal and ignores quoted strings elsewhere in the file', () => {
    const total: CodeCounter = { kind: 'text', file: 'voices.py', block: /^_DEFAULT_VOICES\b/, entry: /^ {4}"[a-z]+": /gm };
    const minus: CodeCounter = { kind: 'text', file: 'renderer.tsx', entry: /(?<=const cannotPreview = \[[^\]]*)'[a-z_]+'/g };
    expect(count(minus)).toBe(2);
    expect(count({ kind: 'difference', total, minus })).toBe(1);
  });

  test('a difference fails loudly when either side cannot be read', () => {
    const total: CodeCounter = { kind: 'json', path: 'catalog' };
    expect(() => count({ kind: 'difference', total, minus: { kind: 'json', path: 'absent.json' } })).toThrow();
  });

  test('files counts the regular files of one directory with the suffix, not subdirectories or their contents', () => {
    expect(count({ kind: 'files', dir: 'templates', suffix: '.md' })).toBe(2);
    expect(count({ kind: 'files', dir: 'templates', suffix: '.txt' })).toBe(1);
  });

  test('files throws on a missing directory instead of counting zero', () => {
    expect(() => count({ kind: 'files', dir: 'absent', suffix: '.md' })).toThrow();
  });

  test('a product multiplies its factors and fails loudly when one of them cannot be read', () => {
    const templates: CodeCounter = { kind: 'files', dir: 'templates', suffix: '.md' };
    const catalog: CodeCounter = { kind: 'json', path: 'catalog' };
    expect(count({ kind: 'product', factors: [templates, catalog] })).toBe(6);
    expect(() => count({ kind: 'product', factors: [templates, { kind: 'files', dir: 'absent', suffix: '.md' }] })).toThrow();
  });
});

const WIDGETS: CountClaim = {
  id: 'widgets',
  expect: 3,
  counter: { kind: 'json', path: 'myrm-agent/widgets.json' },
  sentences: [{ page: 'guides/widgets.mdx', en: [/ships (\d+) widgets/], zh: [/内置 (\d+) 个组件/] }],
};

const SITE_SENTENCE: PageSentence = { site: true, en: [/(\d+) widgets inline/], zh: [/(\d+) 个组件内联/] };

const DOCS = 'myrm-agent-brand/myrm-docs/docs';
const LOCALES = 'myrm-agent-brand/myrm-website/locales';

const CONSISTENT: Record<string, string> = {
  'myrm-agent/widgets.json': JSON.stringify([{}, {}, {}]),
  [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 3 widgets.\n',
  [`${DOCS}/zh/guides/widgets.mdx`]: 'Myrm 内置 3 个组件。\n',
  [`${LOCALES}/en.json`]: '{ "tag": "3 widgets inline" }',
  [`${LOCALES}/zh.json`]: '{ "tag": "3 个组件内联" }',
};

function violations(overrides: Record<string, string> = {}, claim: CountClaim = WIDGETS): string[] {
  return collectCountClaimViolations([claim], claimRootsFrom(layout({ ...CONSISTENT, ...overrides })));
}

describe('collectCountClaimViolations', () => {
  test('a page that agrees with the code passes', () => {
    expect(violations()).toEqual([]);
  });

  test('an English page that states another number names the claim, the page and both numbers', () => {
    const errors = violations({ [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 4 widgets.\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('[widgets]');
    expect(errors[0]).toContain('guides/widgets.mdx');
    expect(errors[0]).toContain('写的是 4，代码里是 3');
  });

  test('a Chinese page is checked on its own and the message shows the sentence in readable Chinese', () => {
    const errors = violations({ [`${DOCS}/zh/guides/widgets.mdx`]: 'Myrm 内置 2 个组件。\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('zh/guides/widgets.mdx');
    expect(errors[0]).toContain('内置 (\\d+) 个组件');
  });

  test('every occurrence on the page must agree, not just the first', () => {
    const errors = violations({ [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 3 widgets, and later ships 5 widgets.\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('写的是 5');
  });

  test('a reworded sentence is reported instead of silently losing its protection', () => {
    const errors = violations({ [`${DOCS}/guides/widgets.mdx`]: 'Myrm now offers three widgets.\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('找不到已登记的句式');
  });

  test('a missing page is reported for the locale that lacks it', () => {
    const files = { ...CONSISTENT };
    delete files[`${DOCS}/zh/guides/widgets.mdx`];
    const errors = collectCountClaimViolations([WIDGETS], claimRootsFrom(layout(files)));
    expect(errors).toEqual(['[widgets] 文件不存在: zh/guides/widgets.mdx']);
  });

  test('when the code changes, the claim goes red first and points at the pages to update', () => {
    const errors = violations({ 'myrm-agent/widgets.json': JSON.stringify([{}, {}, {}, {}]) });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('代码里数出 4 ≠ 期望值 3');
    expect(errors[0]).toContain('guides/widgets.mdx');
  });

  test('an anchor that no longer exists is reported rather than counted as zero', () => {
    const files = { ...CONSISTENT };
    delete files['myrm-agent/widgets.json'];
    const errors = collectCountClaimViolations([WIDGETS], claimRootsFrom(layout(files)));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('代码锚点读不出来');
  });

  test('sentence flags such as multiline are honoured', () => {
    const claim: CountClaim = {
      ...WIDGETS,
      sentences: [{ page: 'guides/widgets.mdx', en: [/^## (\d+) widgets/m], zh: [/^## (\d+) 个组件/m] }],
    };
    const files = {
      [`${DOCS}/guides/widgets.mdx`]: 'intro\n\n## 3 widgets\n',
      [`${DOCS}/zh/guides/widgets.mdx`]: '简介\n\n## 3 个组件\n',
    };
    expect(violations(files, claim)).toEqual([]);
    expect(violations({ ...files, [`${DOCS}/guides/widgets.mdx`]: 'intro\n\n## 9 widgets\n' }, claim)).toHaveLength(1);
  });
});

describe('collectCountClaimViolations on website copy', () => {
  const siteClaim: CountClaim = { ...WIDGETS, sentences: [SITE_SENTENCE] };

  test('copy that agrees with the code passes', () => {
    expect(violations({}, siteClaim)).toEqual([]);
  });

  test('a number that differs in one language names that locale file', () => {
    const errors = violations({ [`${LOCALES}/en.json`]: '{ "tag": "4 widgets inline" }' }, siteClaim);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('官网 locales/en.json');
    expect(errors[0]).toContain('写的是 4，代码里是 3');
    const zh = violations({ [`${LOCALES}/zh.json`]: '{ "tag": "2 个组件内联" }' }, siteClaim);
    expect(zh).toHaveLength(1);
    expect(zh[0]).toContain('官网 locales/zh.json');
  });

  test('every occurrence in the file must agree, wherever it sits', () => {
    const copy = '{ "hero": "3 widgets inline", "footer": { "tag": "5 widgets inline" } }';
    const errors = violations({ [`${LOCALES}/en.json`]: copy }, siteClaim);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('写的是 5');
  });

  test('reworded copy and a missing locale file are both reported', () => {
    expect(violations({ [`${LOCALES}/en.json`]: '{ "tag": "three widgets" }' }, siteClaim)[0]).toContain('找不到已登记的句式');
    const files = { ...CONSISTENT };
    delete files[`${LOCALES}/zh.json`];
    const errors = collectCountClaimViolations([siteClaim], claimRootsFrom(layout(files)));
    expect(errors).toEqual(['[widgets] 文件不存在: 官网 locales/zh.json']);
  });

  test('one claim checks its docs page and its website copy together', () => {
    const both: CountClaim = { ...WIDGETS, sentences: [...WIDGETS.sentences, SITE_SENTENCE] };
    expect(violations({}, both)).toEqual([]);
    const errors = violations(
      { [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 4 widgets.\n', [`${LOCALES}/zh.json`]: '{ "tag": "2 个组件内联" }' },
      both,
    );
    expect(errors).toHaveLength(2);
  });

  test('when the code changes, the red message points at the website copy as well', () => {
    const errors = violations({ 'myrm-agent/widgets.json': JSON.stringify([{}, {}]) }, siteClaim);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('代码里数出 2 ≠ 期望值 3');
    expect(errors[0]).toContain('官网文案');
  });
});

/** 一个正则里的捕获组个数：加一个空分支后匹配空串，结果数组长度减一。 */
function groupCount(pattern: RegExp): number {
  const match = new RegExp(`${pattern.source}|`, pattern.flags.replace('g', '')).exec('');
  return (match?.length ?? 1) - 1;
}

describe('COUNT_CLAIMS registry', () => {
  test('ids are unique', () => {
    const ids = COUNT_CLAIMS.map((claim) => claim.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('every claim states a positive number and at least one sentence', () => {
    for (const claim of COUNT_CLAIMS) {
      expect(claim.expect, claim.id).toBeGreaterThan(0);
      expect(claim.sentences.length, claim.id).toBeGreaterThan(0);
    }
  });

  test('every sentence covers both languages and captures exactly one number', () => {
    for (const claim of COUNT_CLAIMS) {
      for (const sentence of claim.sentences) {
        const where = 'page' in sentence ? sentence.page : 'website copy';
        if ('page' in sentence) expect(sentence.page.endsWith('.mdx'), `${claim.id} ${where}`).toBe(true);
        for (const patterns of [sentence.en, sentence.zh]) {
          expect(patterns.length, `${claim.id} ${where}`).toBeGreaterThan(0);
          for (const pattern of patterns) expect(groupCount(pattern), `${claim.id} ${pattern.source}`).toBe(1);
        }
      }
    }
  });
});

// 代码锚点与真实页面只能在 myrm-agent/ 与本仓库并列时核对；没有并列的 myrm-agent/ 时整体跳过。
const monorepo = existsSync(join(import.meta.dir, '..', '..', '..', 'myrm-agent'));

describe.skipIf(!monorepo)('documented numbers against the product code', () => {
  test('every registered number in every page and in the website copy matches the code', () => {
    expect(collectCountClaimViolations()).toEqual([]);
  });
});
