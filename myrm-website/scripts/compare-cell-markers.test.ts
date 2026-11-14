import { describe, expect, test } from 'bun:test';
import { appendCompareCellMarkerViolations } from './compare-cell-markers';
import { LOCALES, getAt, loadMarketing } from './locale-files';

function violationsFor(rows: unknown): string[] {
  const errors: string[] = [];
  appendCompareCellMarkerViolations('en', rows, errors);
  return errors;
}

describe('compare cell markers', () => {
  test('whole-cell _no and _yes markers and plain text pass', () => {
    expect(violationsFor({ a: { feature: 'F', hermes: '_no', openclaw: '_yes', myrmAgent: 'M' } })).toEqual([]);
    expect(violationsFor({ a: { feature: 'F', hermes: 'Chat apps', openclaw: 'Native apps', myrmAgent: 'M' } })).toEqual([]);
  });

  test('a translated marker and a marker with a trailing note are flagged', () => {
    const errors = violationsFor({
      a: { feature: 'F', hermes: '_아니요', openclaw: '_no (note)', myrmAgent: 'M' },
    });
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain('rows.a.hermes');
    expect(errors[1]).toContain('rows.a.openclaw');
  });

  test('only competitor columns are checked', () => {
    expect(violationsFor({ a: { feature: '_label', hermes: '_no', openclaw: '_no', myrmAgent: '_x' } })).toEqual([]);
  });

  test('missing or malformed rows are ignored', () => {
    expect(violationsFor(null)).toEqual([]);
    expect(violationsFor({ a: null, b: 'text' })).toEqual([]);
  });

  test('every shipped locale keeps its competitor cells renderable', () => {
    for (const locale of LOCALES) {
      expect(violationsFor(getAt(loadMarketing(locale), 'whyMyrmAgent.rows'))).toEqual([]);
    }
  });
});
