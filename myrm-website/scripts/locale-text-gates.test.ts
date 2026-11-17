import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'bun:test';
import { appendLocaleTextViolations } from './locale-text-gates';

const REL_PATH = 'locales/sample.json';

function violations(text: string): string[] {
  const errors: string[] = [];
  appendLocaleTextViolations(JSON.stringify({ sample: text }), REL_PATH, errors);
  return errors;
}

// One sample per wired gate. The message prefix is what proves that gate ran: each gate words its own.
const GATE_SAMPLES: ReadonlyArray<readonly [gate: string, sample: string, messagePrefix: string]> = [
  ['brand-url-patterns', 'Open app.myrm.ai to start', 'Legacy URL ('],
  ['retired-claim-patterns', 'Cuts first-turn tokens by 86%', 'Retired claim ('],
  ['unmeasured-percent-claims', 'cutting bandwidth by 90% compared to raw VNC', 'Unmeasured percentage claim in '],
  [
    'unmeasured-performance-claims',
    'in-process hybrid search under 10ms with zero IPC',
    'Unmeasured performance claim in ',
  ],
  ['unnamed-competitor-claims', 'Competitors only ship a CLI', 'Unnamed competitor claim in '],
  ['emphasis-markers', 'a **bold** claim in a field no component renders as bold', 'Bold markers (**) in '],
  ['native-emoji', 'Tip \u{1F4A1} here', 'Native emoji in '],
  ['test-count-claims', '534+ 技能安全测试', 'Per-feature test count '],
];

describe('locale text gates', () => {
  test.each(GATE_SAMPLES)('%s runs on a locale document', (_gate, sample, messagePrefix) => {
    const reported = violations(sample).some(
      (message) => message.startsWith(messagePrefix) && message.includes(`in ${REL_PATH}`),
    );
    expect(reported).toBe(true);
  });

  test('passes copy that states a mechanism', () => {
    expect(violations('Every file write is checkpointed so it can be undone.')).toEqual([]);
  });

  test('has a sample for every gate it wires', () => {
    const source = readFileSync(join(import.meta.dir, 'locale-text-gates.ts'), 'utf8');
    expect(source.match(/^\s+append\w+Violations\(raw, relPath, errors\);$/gm)).toHaveLength(GATE_SAMPLES.length);
  });
});
