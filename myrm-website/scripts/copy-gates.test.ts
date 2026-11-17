import { describe, expect, test } from 'bun:test';
import { GATE_SAMPLES, type GateName } from './copy-gate-samples';
import { appendCopyViolations, type CopySurface } from './copy-gates';

const SURFACE_FILES: Readonly<Record<CopySurface, string>> = {
  siteLocale: 'myrm-website/locales/en.json',
  docs: 'myrm-docs/docs/getting-started/competitor-comparison.mdx',
  appLocale: 'myrm-agent/myrm-agent-frontend/locales/en.json',
};

// The policy: which gates police which surface. Wiring a gate into or out of a surface changes this table too.
const WIRED: Readonly<Record<CopySurface, readonly GateName[]>> = {
  siteLocale: [
    'legacyUrl',
    'retiredClaim',
    'unmeasuredPercent',
    'unmeasuredPerformance',
    'unnamedCompetitor',
    'emphasis',
    'nativeEmoji',
    'testCount',
  ],
  docs: ['legacyUrl', 'retiredClaim', 'unmeasuredPercent', 'unmeasuredPerformance', 'unnamedCompetitor', 'roadmapCitation'],
  appLocale: ['unmeasuredPercent', 'unmeasuredPerformance'],
};

const SURFACES = Object.keys(WIRED) as CopySurface[];
const GATES = Object.keys(GATE_SAMPLES) as GateName[];

/** Locale files carry the sample as a JSON string value; docs pages carry it as prose. */
function violationsOf(surface: CopySurface, text: string, relPath: string = SURFACE_FILES[surface]): string[] {
  const errors: string[] = [];
  appendCopyViolations(surface, surface === 'docs' ? text : JSON.stringify({ sample: text }), relPath, errors);
  return errors;
}

function reports(surface: CopySurface, gate: GateName, relPath: string = SURFACE_FILES[surface]): boolean {
  const { text, messagePrefix } = GATE_SAMPLES[gate];
  return violationsOf(surface, text, relPath).some(
    (message) => message.startsWith(messagePrefix) && message.includes(relPath),
  );
}

const CASES: Array<[title: string, surface: CopySurface, gate: GateName, runs: boolean]> = SURFACES.flatMap((surface) =>
  GATES.map((gate): [string, CopySurface, GateName, boolean] => {
    const runs = WIRED[surface].includes(gate);
    return [`${surface} ${runs ? 'runs' : 'skips'} ${gate}`, surface, gate, runs];
  }),
);

describe('copy gates', () => {
  test.each(CASES)('%s', (_title, surface, gate, runs) => {
    expect(reports(surface, gate)).toBe(runs);
  });

  test('the roadmap gate runs on the comparison page of every docs locale and nowhere else', () => {
    expect(reports('docs', 'roadmapCitation', 'myrm-docs/docs/zh/getting-started/competitor-comparison.mdx')).toBe(true);
    expect(reports('docs', 'roadmapCitation', 'myrm-docs/docs/getting-started/quickstart.mdx')).toBe(false);
  });

  test.each(SURFACES)('%s passes copy that states a mechanism', (surface) => {
    expect(violationsOf(surface, 'Every file write is checkpointed so it can be undone.')).toEqual([]);
  });
});
