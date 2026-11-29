/**
 * [INPUT]
 * - CF_PAGES_COMMIT_SHA 环境变量（Cloudflare Pages 构建的提交）；没有时取本地 `git rev-parse HEAD`
 *
 * [OUTPUT]
 * - resolveBuildCommit, buildInfoJson
 * - public/build-info.json: `{ "commit": "<40 位提交号>" }`，随静态 export 上线
 *
 * [POS]
 * 构建链 bake 步骤。线上站点由 Cloudflare Pages 构建，构建失败时线上保持旧版、没有任何红色信号；
 * 发布工作流读线上的这个文件，确认站点就是从这次发布的提交构建的（verify-live-build.ts）。
 */
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const COMMIT_PATTERN = /^[0-9a-f]{40}$/;

export function resolveBuildCommit(envCommit: string | undefined, gitHead: () => string): string {
  const commit = (envCommit?.trim() || gitHead()).trim().toLowerCase();
  if (!COMMIT_PATTERN.test(commit)) {
    throw new Error(`The build commit is not a 40-character hash: "${commit}"`);
  }
  return commit;
}

export function buildInfoJson(commit: string): string {
  return `${JSON.stringify({ commit }, null, 2)}\n`;
}

function main(): void {
  const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const outputPath = path.join(rootDir, 'public', 'build-info.json');
  const commit = resolveBuildCommit(process.env.CF_PAGES_COMMIT_SHA, () =>
    execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: rootDir, stdio: ['ignore', 'pipe', 'ignore'] }),
  );
  mkdirSync(path.dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, buildInfoJson(commit));
  console.info(`[bake-build-info] ${commit.slice(0, 7)} → public/build-info.json`);
}

if (import.meta.main) {
  try {
    main();
  } catch (error: unknown) {
    console.error(`[bake-build-info] Failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
