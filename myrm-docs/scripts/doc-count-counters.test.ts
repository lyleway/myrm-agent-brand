import { afterAll, describe, expect, test } from 'bun:test';

import { blockAfter, countCode, type CodeCounter, type TextCounter } from './doc-count-counters';
import { layout, removeLayouts } from './doc-count-test-layout';

afterAll(removeLayouts);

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
    'rules/a.py': 'RULES = [\n    Rule(ScanSeverity.HIGH),\n    Rule(ScanSeverity.LOW),\n]\n',
    'rules/b.py': 'MORE = [Rule(ScanSeverity.HIGH)]\n',
    'rules/notes.txt': 'ScanSeverity.HIGH ScanSeverity.LOW',
    'rules/nested/c.py': 'NESTED = [Rule(ScanSeverity.HIGH)]\n',
    'names/loaders.py': 'LOADERS = frozenset(\n    {\n        "LD_PRELOAD",\n        "SHARED_NAME",\n    }\n)\n',
    'names/redirects.py': 'REDIRECTS = frozenset(\n    {\n        "SHARED_NAME",\n        "HTTP_PROXY",\n    }\n)\n',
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

  test('dirText sums the matches of every file with the suffix, skipping other suffixes and subdirectories', () => {
    expect(count({ kind: 'dirText', dir: 'rules', suffix: '.py', entry: /ScanSeverity\.(?:HIGH|LOW)/g })).toBe(3);
    expect(count({ kind: 'dirText', dir: 'rules', suffix: '.txt', entry: /ScanSeverity\.(?:HIGH|LOW)/g })).toBe(2);
  });

  test('dirText counts every match even when the entry pattern has no g flag, and throws on a missing directory', () => {
    expect(count({ kind: 'dirText', dir: 'rules', suffix: '.py', entry: /ScanSeverity\.[A-Z]+/ })).toBe(3);
    expect(() => count({ kind: 'dirText', dir: 'absent', suffix: '.py', entry: /x/ })).toThrow();
  });

  const loaders: TextCounter = { kind: 'text', file: 'names/loaders.py', entry: /^ {8}"([A-Z_]+)",$/gm };
  const redirects: TextCounter = { kind: 'text', file: 'names/redirects.py', entry: /^ {8}"([A-Z_]+)",$/gm };

  test('a union counts a name shared by several lists once, where a sum would count it twice', () => {
    expect(count(loaders) + count(redirects)).toBe(4);
    expect(count({ kind: 'union', parts: [loaders, redirects] })).toBe(3);
  });

  test('a union identifies an entry by its first capture group, however the name is written around', () => {
    const noComma: TextCounter = { kind: 'text', file: 'names/redirects.py', entry: /^ {8}"([A-Z_]+)"/gm };
    expect(count({ kind: 'union', parts: [loaders, noComma] })).toBe(3);
  });

  test('without a capture group the whole trimmed match is the identity', () => {
    const whole = (file: string, entry: RegExp): TextCounter => ({ kind: 'text', file, entry });
    const withComma = /^ {8}"[A-Z_]+",$/gm;
    expect(count({ kind: 'union', parts: [whole('names/loaders.py', withComma), whole('names/redirects.py', withComma)] })).toBe(3);
    const noComma = /^ {8}"[A-Z_]+"/gm;
    expect(count({ kind: 'union', parts: [whole('names/loaders.py', withComma), whole('names/redirects.py', noComma)] })).toBe(4);
  });

  test('a union fails loudly when one of its lists cannot be read', () => {
    const absent: TextCounter = { kind: 'text', file: 'names/absent.py', entry: /"([A-Z_]+)"/g };
    expect(() => count({ kind: 'union', parts: [loaders, absent] })).toThrow();
  });
});
