import { describe, expect, test } from 'bun:test';
import { buildInfoJson, resolveBuildCommit } from './bake-build-info';

const FROM_ENV = 'a'.repeat(40);
const FROM_GIT = 'b'.repeat(40);

describe('resolveBuildCommit', () => {
  test('takes the commit Cloudflare Pages reports, without asking git', () => {
    expect(resolveBuildCommit(FROM_ENV, () => { throw new Error('git must not run'); })).toBe(FROM_ENV);
  });

  test('falls back to the checked-out commit when the build host reports none', () => {
    expect(resolveBuildCommit(undefined, () => `${FROM_GIT}\n`)).toBe(FROM_GIT);
    expect(resolveBuildCommit('  ', () => FROM_GIT)).toBe(FROM_GIT);
  });

  test('normalises case', () => {
    expect(resolveBuildCommit(FROM_ENV.toUpperCase(), () => FROM_GIT)).toBe(FROM_ENV);
  });

  test.each(['abc1234', 'HEAD', 'z'.repeat(40)])('refuses %s: a build that cannot name its commit would never be verified', (value) => {
    expect(() => resolveBuildCommit(value, () => FROM_GIT)).toThrow('not a 40-character hash');
  });
});

describe('buildInfoJson', () => {
  test('is the JSON that verify-live-build reads back', () => {
    expect(JSON.parse(buildInfoJson(FROM_ENV))).toEqual({ commit: FROM_ENV });
    expect(buildInfoJson(FROM_ENV).endsWith('\n')).toBe(true);
  });
});
