import { describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { withScratchTree } from './scratch-tree';

// The collector tests call the functions; CI runs the entry points. A dropped `process.exit(1)` or failure
// banner would let a drifted tree through the build while every collector test stays green, so each
// entry point runs here for real against a tree it must reject.

// Caps the child process and the test alike: Bun's default 5 s test timeout would fail a slow start on a loaded machine.
const CLI_TIMEOUT_MS = 30_000;

/** Runs one validator against the tree at `root`; the timeout keeps a hung child from hanging the suite. */
function runValidator(script: string, files: Readonly<Record<string, string>>): { status: number | null; stderr: string } {
  return withScratchTree(files, (root) => {
    const run = spawnSync(process.execPath, [join(import.meta.dir, script), root], { encoding: 'utf8', timeout: CLI_TIMEOUT_MS });
    if (run.error) throw run.error;
    return { status: run.status, stderr: run.stderr };
  });
}

describe('validator command lines', () => {
  test(
    'validate-marketing-locales exits 1 with its banner and the violation it found',
    () => {
      const { status, stderr } = runValidator('validate-marketing-locales.ts', {
        'locales/en.json': '{}',
        'locales/zh.json': '{}',
        'locales/de.json': '{}',
      });
      expect(status).toBe(1);
      expect(stderr).toContain('Marketing locale validation failed:');
      expect(stderr).toContain('[manifest] locales/ must hold exactly');
    },
    CLI_TIMEOUT_MS,
  );

  test(
    'validate-docs-slugs exits 1 with its banner and the violation it found',
    () => {
      const { status, stderr } = runValidator('validate-docs-slugs.ts', {
        'docs.json': '{}',
        'docs/orphan.mdx': '# Orphan\n',
      });
      expect(status).toBe(1);
      expect(stderr).toContain('Docs slug contract validation failed:');
      expect(stderr).toContain('Orphan MDX (on disk but not in docs.json navigation): docs/orphan');
    },
    CLI_TIMEOUT_MS,
  );

  test(
    'check-marketing-claims exits 1 with its banner and the violation it found',
    () => {
      const siteLocale = JSON.stringify({ marketing: { highlightsCarousel: { slides: { demo: { stat: '86%' } } } } });
      const { status, stderr } = runValidator('check-marketing-claims.ts', {
        'myrm-agent-brand/myrm-website/locales/en.json': siteLocale,
        'myrm-agent-brand/myrm-website/locales/zh.json': siteLocale,
      });
      expect(status).toBe(1);
      expect(stderr).toContain('营销宣称守门失败');
      expect(stderr).toContain('[stat] zh 轮播磁贴 demo 的 stat 是百分比 86%');
    },
    CLI_TIMEOUT_MS,
  );
});
