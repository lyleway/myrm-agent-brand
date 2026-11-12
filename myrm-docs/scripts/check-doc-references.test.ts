import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  buildRepoIndex,
  collectDocReferenceViolations,
  findDeadReferences,
  findUnknownScripts,
  findUnlistedEntries,
  isArchitectureDoc,
  listRepoFiles,
} from './check-doc-references';

const REPO_FILES = [
  'ARCHITECTURE.md',
  '_ARCH.md',
  'myrm-website/package.json',
  'myrm-website/src/lib/desktop-release.ts',
  'myrm-website/src/components/download/_ARCH.md',
  'myrm-website/src/components/marketing/_ARCH.md',
  'myrm-website/src/components/marketing/BrandLogo.tsx',
  'myrm-website/src/components/marketing/.gitkeep',
  'myrm-website/src/components/marketing/cloud/_ARCH.md',
  'myrm-website/src/components/marketing/cloud/CloudHeroSection.tsx',
];
const INDEX = buildRepoIndex(REPO_FILES);
const MARKETING_ARCH = 'myrm-website/src/components/marketing/_ARCH.md';

describe('isArchitectureDoc', () => {
  test.each(['ARCHITECTURE.md', 'README.md', 'CONTRIBUTING.md', 'a/b/_ARCH.md', 'myrm-website/DUAL_PAGE_SYSTEM.md'])(
    '%s is an architecture doc',
    (path) => {
      expect(isArchitectureDoc(path)).toBe(true);
    },
  );

  test.each(['myrm-docs/docs/guides/README.md', 'src/ARCHITECTURE.md', 'docs/_ARCH.mdx', 'scripts/check.ts'])(
    '%s is not',
    (path) => {
      expect(isArchitectureDoc(path)).toBe(false);
    },
  );
});

describe('findDeadReferences', () => {
  test.each([
    ['a relative path resolves by suffix', '`../../lib/desktop-release.ts`'],
    ['a bare file name resolves by suffix', '`BrandLogo.tsx`'],
    ['the monorepo prefix is stripped', '`myrm-agent-brand/myrm-website/package.json`'],
    ['paths owned by another repository are not judged', '`myrm-agent/myrm-agent-frontend/src/middleware.ts`'],
    ['a registered external mention passes', '`public/desktop-release.json`'],
    ['a site route is not a file path', '`/install.sh`'],
    ['a command is not a file path', '`bun run build`'],
    ['a directory link resolves', '[cloud](cloud/)'],
    ['a relative link resolves from the document directory', '[download](../download/_ARCH.md)'],
    ['a link with an anchor resolves', '[download](../download/_ARCH.md#module)'],
    ['an absolute URL is not judged', '[site](https://example.com/guide.md)'],
    ['an in-page anchor is not judged', '[top](#top)'],
    ['link syntax shown as an example is not a link', '网址写成 `[文字](网址)`'],
    ['link syntax inside a code block is not a link', '```md\n[text](missing.md)\n```'],
  ])('%s', (_label, text) => {
    expect(findDeadReferences(MARKETING_ARCH, text, INDEX)).toEqual([]);
  });

  test('flags a file that does not exist', () => {
    const dead = findDeadReferences(MARKETING_ARCH, '见 `apply-ko-docs-json.ts`', INDEX);
    expect(dead).toEqual(['`apply-ko-docs-json.ts` 不是仓库里的文件']);
  });

  test('flags a suffix that only matches inside a path segment', () => {
    expect(findDeadReferences(MARKETING_ARCH, '`ndLogo.tsx`', INDEX)).toHaveLength(1);
  });

  test('flags a relative link that points at a missing file', () => {
    const dead = findDeadReferences(MARKETING_ARCH, '[download](download/_ARCH.md)', INDEX);
    expect(dead).toEqual(['链接 download/_ARCH.md 指向不存在的文件或目录']);
  });
});

describe('findUnknownScripts', () => {
  const scripts = new Set(['build', 'test', 'dev:3002', 'validate:locales']);

  test('accepts known scripts in commands and in code spans', () => {
    const text = 'bun run build\nbun run dev:3002   # port\n运行 `validate:locales`，再 bun run test。';
    expect(findUnknownScripts(text, scripts)).toEqual([]);
  });

  test('flags scripts that no package.json defines, once each', () => {
    const text = 'bun run translate:ko\n`validate:docs-nav`\nbun run translate:ko';
    expect(findUnknownScripts(text, scripts)).toEqual(['translate:ko', 'validate:docs-nav']);
  });

  test('a script file path after `bun run` is not a script name', () => {
    expect(findUnknownScripts('bun run scripts/build-zh-navigation.ts', scripts)).toEqual([]);
  });
});

describe('findUnlistedEntries', () => {
  test('passes when every direct child is mentioned', () => {
    const text = '`BrandLogo.tsx` 与 `cloud/LandingCloud.tsx`';
    expect(findUnlistedEntries(MARKETING_ARCH, text, REPO_FILES)).toEqual([]);
  });

  test('flags files and directories the document does not register', () => {
    expect(findUnlistedEntries(MARKETING_ARCH, '只提到 `BrandLogo.tsx`', REPO_FILES)).toEqual(['cloud/']);
    expect(findUnlistedEntries(MARKETING_ARCH, '只提到 `cloud/`', REPO_FILES)).toEqual(['BrandLogo.tsx']);
  });

  test('dotfiles, node_modules, the architecture doc itself and standard config files are exempt', () => {
    const files = [
      'pkg/_ARCH.md',
      'pkg/.gitkeep',
      'pkg/node_modules/dep.js',
      'pkg/package.json',
      'pkg/bun.lock',
      'pkg/tsconfig.json',
      'pkg/tool.ts',
    ];
    expect(findUnlistedEntries('pkg/_ARCH.md', '`tool.ts`', files)).toEqual([]);
    expect(findUnlistedEntries('pkg/_ARCH.md', '没有提到任何文件', files)).toEqual(['tool.ts']);
  });

  test('the repository root document registers the root entries', () => {
    expect(findUnlistedEntries('_ARCH.md', '`ARCHITECTURE.md`', REPO_FILES)).toEqual(['myrm-website/']);
  });
});

describe('listRepoFiles', () => {
  test('keeps untracked files and drops tracked files deleted from the working tree', () => {
    const root = mkdtempSync(join(tmpdir(), 'doc-refs-'));
    try {
      const git = (...args: string[]): void => {
        const flags = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false'];
        expect(Bun.spawnSync(['git', ...flags, ...args], { cwd: root }).exitCode).toBe(0);
      };
      git('init', '-q');
      writeFileSync(join(root, 'kept.ts'), '');
      writeFileSync(join(root, 'gone.ts'), '');
      git('add', '.');
      git('commit', '-q', '-m', 'init');
      rmSync(join(root, 'gone.ts'));
      writeFileSync(join(root, 'fresh.ts'), '');
      expect(listRepoFiles(root).sort()).toEqual(['fresh.ts', 'kept.ts']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('brand repository', () => {
  test('architecture documents agree with the repository files and scripts', () => {
    expect(collectDocReferenceViolations()).toEqual([]);
  });
});
