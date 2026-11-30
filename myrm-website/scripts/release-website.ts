/**
 * [INPUT]
 * - git origin/main (POS: 发布源分支)
 *
 * [OUTPUT]
 * - release-website CLI: preflight → git tag + push tag（由 GHA POST Deploy Hook）→ 等线上站点写着这次的提交
 * - normalizeWebsiteTag, resolveTagReleaseAction, assertWorkingTreeClean, mapTagRevParseExitCode, parseCliArgs, remoteTagExistsOnOrigin
 *
 * [POS]
 * 营销站本地应急发布：本地 preflight 后 push `website-v*` tag，由 GHA `website-release.yml` POST CF Deploy Hook；
 * 之后轮询线上 `build-info.json`，所以脚本成功就是站点已上线，作业没启动或构建失败时脚本以非零退出，而不是停在「标签已推送」。
 * 禁止本地直接 POST Hook、wrangler CLI 上传、Vercel、GHA workflow_dispatch。
 *
 * Prerequisites (CF Dashboard):
 * - Branch control: automatic production + preview deployments disabled
 * - Deploy hook `website-release` on branch `main`（仅 GHA Secret `CF_PAGES_DEPLOY_HOOK` 使用）
 */
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WEBSITE_TAG_PATTERN = /^website-v[\d]+(?:\.[\d]+)*(?:[-+][\w.-]+)?$/;

const websiteDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function resolveRepoRoot(): string {
  return execSync('git rev-parse --show-toplevel', {
    encoding: 'utf8',
    cwd: websiteDir,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

const repoRoot = resolveRepoRoot();

export function parseCliArgs(argv: string[]): { tag: string | undefined; dryRun: boolean } {
  const positional = argv.filter((arg) => !arg.startsWith('--'));
  return {
    tag: positional[0],
    dryRun: argv.includes('--dry-run') || process.env.RELEASE_WEBSITE_DRY_RUN === '1',
  };
}

export function normalizeWebsiteTag(raw: string): string {
  const tag = raw.trim();
  if (!tag) {
    throw new Error('Missing tag argument. Expected: website-v1.2.0');
  }
  if (!WEBSITE_TAG_PATTERN.test(tag)) {
    throw new Error(`Invalid tag "${tag}". Expected format: website-v1.2.0`);
  }
  return tag;
}

export type TagReleaseAction = 'create' | 'redeploy';

export function resolveTagReleaseAction(
  tagCommit: string | null,
  headCommit: string,
  tag: string,
): TagReleaseAction {
  if (tagCommit === null) {
    return 'create';
  }
  if (tagCommit !== headCommit) {
    throw new Error(
      `Tag ${tag} points to ${shortSha(tagCommit)} but HEAD is ${shortSha(headCommit)}. Use a new tag version.`,
    );
  }
  return 'redeploy';
}

export function assertWorkingTreeClean(porcelain: string): void {
  if (porcelain.trim()) {
    throw new Error(
      'Working tree is not clean (uncommitted or untracked changes). Commit or stash before release.',
    );
  }
}

function shortSha(commit: string): string {
  return commit.slice(0, 7);
}

export function mapTagRevParseExitCode(exitCode: number | undefined): 'missing' | 'rethrow' {
  if (exitCode === 128) {
    return 'missing';
  }
  return 'rethrow';
}

function usage(): never {
  console.error(
    [
      'Usage: bun run release:website -- website-v1.2.0 [--dry-run]',
      '',
      'Preflight (clean tree, sync main, tag check, claims, build, test) → git tag → push tag.',
      'Tag push triggers GHA website-release.yml → POST CF Deploy Hook (secret only in GitHub).',
      'Then waits until the live site reports this commit (verify:live-build); a non-zero exit means it did not go live.',
      'Use --dry-run to validate preflight without tag push.',
    ].join('\n'),
  );
  process.exit(1);
}

function runInWebsite(command: string): void {
  execSync(command, { stdio: 'inherit', cwd: websiteDir });
}

function gitRun(command: string): string {
  return execSync(command, {
    encoding: 'utf8',
    cwd: repoRoot,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

function gitRunInherit(command: string): void {
  execSync(command, { stdio: 'inherit', cwd: repoRoot });
}

function ensureCleanWorkingTree(): void {
  assertWorkingTreeClean(gitRun('git status --porcelain'));
}

function resolveTagCommit(tag: string): string | null {
  try {
    return execSync(`git rev-parse --verify "refs/tags/${tag}^{commit}"`, {
      encoding: 'utf8',
      cwd: repoRoot,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch (error: unknown) {
    const exitCode =
      typeof error === 'object' && error !== null && 'status' in error
        ? (error as { status: number }).status
        : undefined;
    if (mapTagRevParseExitCode(exitCode) === 'missing') {
      return null;
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`git rev-parse failed for tag ${tag}: ${message}`);
  }
}

function ensureMainSyncedWithOrigin(): void {
  const branch = gitRun('git branch --show-current');
  if (branch !== 'main') {
    throw new Error(`Release must run on main (current: ${branch})`);
  }

  gitRunInherit('git fetch origin main --tags');

  const behind = gitRun('git rev-list --count HEAD..origin/main');
  if (behind !== '0') {
    throw new Error(
      `Local main is ${behind} commit(s) behind origin/main. Run: git pull --ff-only origin main`,
    );
  }

  const ahead = gitRun('git rev-list --count origin/main..HEAD');
  if (ahead !== '0') {
    console.info(`[release-website] Pushing ${ahead} local commit(s) on main to origin…`);
    gitRunInherit('git push origin main');
  }
}

function runReleasePreflight(): void {
  console.info('[release-website] Running claims + build + test preflight…');
  // 宣称门禁的锚点在 monorepo 的 myrm-agent/ 里；CF Pages 构建与 website-release.yml 的 preflight 只检出本仓库，
  // 所以发布前由本地 preflight 先于 build 运行它（日常由 brand-check 并列检出公开仓库后运行）。
  runInWebsite('bun run validate:claims');
  runInWebsite('bun run build');
  runInWebsite('bun run test');
}

export function remoteTagExistsOnOrigin(tag: string, lsRemoteOutput: string): boolean {
  const ref = `refs/tags/${tag}`;
  return lsRemoteOutput
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .some((line) => {
      const parts = line.split(/\s+/);
      const name = parts[1] ?? '';
      return name === ref || name.startsWith(`${ref}^{`);
    });
}

function deleteRemoteTagIfPresent(tag: string): void {
  let lsRemote = '';
  try {
    lsRemote = execSync(`git ls-remote --tags origin "refs/tags/${tag}"`, {
      encoding: 'utf8',
      cwd: repoRoot,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return;
  }
  if (!remoteTagExistsOnOrigin(tag, lsRemote)) {
    return;
  }
  console.info(`[release-website] Deleting remote tag ${tag} to retrigger GHA…`);
  gitRunInherit(`git push origin :refs/tags/${tag}`);
}

function pushReleaseTag(tag: string, action: TagReleaseAction): void {
  if (action === 'create') {
    console.info(`[release-website] Creating tag ${tag}…`);
    gitRunInherit(`git tag -a "${tag}" -m "Release myrm-agent-brand ${tag}"`);
  } else {
    deleteRemoteTagIfPresent(tag);
  }

  console.info(`[release-website] Pushing tag ${tag} (triggers GHA → CF Deploy Hook)…`);
  gitRunInherit(`git push origin "${tag}"`);
}

function main(): void {
  const { tag: tagArg, dryRun } = parseCliArgs(process.argv.slice(2));
  if (!tagArg) usage();

  const tag = normalizeWebsiteTag(tagArg);

  ensureCleanWorkingTree();
  ensureMainSyncedWithOrigin();

  const headCommit = gitRun('git rev-parse HEAD');
  const tagCommit = resolveTagCommit(tag);
  const action = resolveTagReleaseAction(tagCommit, headCommit, tag);

  if (action === 'redeploy') {
    console.info(
      `[release-website] Tag ${tag} already at HEAD (${shortSha(headCommit)}); will re-push tag to retrigger GHA.`,
    );
  }

  runReleasePreflight();

  if (dryRun) {
    console.info(
      `[release-website] Dry run OK. ${tag} @ ${shortSha(headCommit)} (action=${action}). Skipping tag push.`,
    );
    return;
  }

  pushReleaseTag(tag, action);

  console.info('[release-website] Waiting for the live site to report this commit…');
  runInWebsite(`bun run verify:live-build -- ${headCommit}`);

  console.info(`[release-website] Done. ${tag} @ ${shortSha(headCommit)} is live on myrmagent.ai.`);
}

if (import.meta.main) {
  try {
    main();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[release-website] Failed: ${message}`);
    process.exit(1);
  }
}
