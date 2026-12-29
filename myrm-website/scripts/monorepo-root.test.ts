import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { resolveGitCommonDir, resolveMonorepoRoot } from './monorepo-root';
import { withScratchTree } from './scratch-tree';

describe('resolveMonorepoRoot', () => {
  test('prefers explicit envOverride when non-empty', () => {
    withScratchTree({ 'override/myrm-agent/README.md': '' }, (root) => {
      const override = join(root, 'override');
      expect(resolveMonorepoRoot(join(root, 'wt', 'brand'), 'myrm-agent', `  ${override}  `)).toBe(override);
    });
  });

  test('resolves direct parent when sibling directory sits next to checkout', () => {
    withScratchTree({ 'mono/myrm-agent/README.md': '', 'mono/custom-brand-dir/README.md': '' }, (root) => {
      expect(resolveMonorepoRoot(join(root, 'mono', 'custom-brand-dir'), 'myrm-agent', '')).toBe(join(root, 'mono'));
    });
  });

  test('traces submodule worktree .git + commondir back to the enclosing monorepo', () => {
    withScratchTree(
      {
        'mono/myrm-agent/README.md': '',
        'mono/.git/modules/myrm-agent-brand/HEAD': 'ref: refs/heads/main\n',
        'mono/.git/modules/myrm-agent-brand/worktrees/fix-copy/commondir': '../..\n',
        'brand-wt/fix-copy/.git': 'gitdir: ../../mono/.git/modules/myrm-agent-brand/worktrees/fix-copy\n',
      },
      (root) => {
        const wt = join(root, 'brand-wt', 'fix-copy');
        expect(resolveGitCommonDir(wt)).toBe(join(root, 'mono', '.git', 'modules', 'myrm-agent-brand'));
        expect(resolveMonorepoRoot(wt, 'myrm-agent', '')).toBe(join(root, 'mono'));
      },
    );
  });

  test('traces standalone clone worktree .git + commondir back to the primary clone parent', () => {
    withScratchTree(
      {
        'workspace/myrm-agent/README.md': '',
        'workspace/myrm-agent-brand/.git/worktrees/docs-fix/commondir': '../..\n',
        'wt-pool/docs-fix/.git': 'gitdir: ../../workspace/myrm-agent-brand/.git/worktrees/docs-fix\n',
      },
      (root) => {
        const wt = join(root, 'wt-pool', 'docs-fix');
        expect(resolveMonorepoRoot(wt, 'myrm-agent', '')).toBe(join(root, 'workspace'));
      },
    );
  });

  test('falls back to direct parent fail-closed when sibling directory does not exist anywhere', () => {
    withScratchTree({ 'isolated/brand-wt/README.md': '' }, (root) => {
      const wt = join(root, 'isolated', 'brand-wt');
      expect(resolveMonorepoRoot(wt, 'myrm-agent', '')).toBe(join(root, 'isolated'));
    });
  });
});
