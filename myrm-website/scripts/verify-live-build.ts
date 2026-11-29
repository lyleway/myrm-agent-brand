/**
 * [INPUT]
 * - argv[2]: 本次发布的提交（标签提交；发出部署钩子时它等于 origin/main）
 * - LIVE_BUILD_INFO_URL（默认 https://myrmagent.ai/build-info.json）、LIVE_BUILD_TIMEOUT_SECONDS（默认 720）
 * - GITHUB_REPOSITORY、GITHUB_TOKEN：判断线上提交比期望的新还是旧
 *
 * [OUTPUT]
 * - waitForLiveBuild, parseBuildInfo
 * - CLI：线上站点是从期望的提交或更晚的提交构建的就退出 0，超时退出 1
 *
 * [POS]
 * 发布工作流在发出部署钩子之后的一步。Cloudflare Pages 的构建失败时线上保持旧版、工作流这边什么也看不到，
 * 所以工作流轮询线上的 build-info.json（bake-build-info.ts 烘焙），直到它写着这次发布的提交；等不到就让工作流变红。
 */

export type CommitOrder = 'identical' | 'ahead' | 'behind' | 'diverged';

export interface LiveBuildProbe {
  /** 线上站点的构建提交；读不到或不是提交号时为 null。 */
  readLiveCommit(): Promise<string | null>;
  /** `live` 相对 `expected` 的位置：ahead 表示 live 是 expected 之后的提交。 */
  orderOf(live: string, expected: string): Promise<CommitOrder>;
  sleep(ms: number): Promise<void>;
  now(): number;
}

const COMMIT_PATTERN = /^[0-9a-f]{40}$/;

export function parseBuildInfo(text: string): string | null {
  try {
    const parsed: unknown = JSON.parse(text);
    const commit = typeof parsed === 'object' && parsed !== null ? (parsed as { commit?: unknown }).commit : undefined;
    return typeof commit === 'string' && COMMIT_PATTERN.test(commit) ? commit : null;
  } catch {
    return null;
  }
}

async function isAtOrAfter(live: string, expected: string, probe: LiveBuildProbe): Promise<boolean> {
  if (live === expected) return true;
  return (await probe.orderOf(live, expected)) === 'ahead';
}

export async function waitForLiveBuild(
  expected: string,
  probe: LiveBuildProbe,
  timeoutMs: number,
  intervalMs: number,
): Promise<string> {
  const deadline = probe.now() + timeoutMs;
  for (;;) {
    const live = await probe.readLiveCommit();
    if (live !== null && (await isAtOrAfter(live, expected, probe))) return live;
    if (probe.now() + intervalMs > deadline) {
      throw new Error(
        `The live site was not built from ${expected.slice(0, 7)} within ${Math.round(timeoutMs / 1000)} s ` +
          `(last seen: ${live === null ? 'nothing readable' : live.slice(0, 7)}). Check the release workflow run for this tag ` +
          `(jobs that fail within seconds with no step mean the GitHub account's billing is blocking Actions) and the Cloudflare Pages deployment.`,
      );
    }
    await probe.sleep(intervalMs);
  }
}

function networkProbe(infoUrl: string, repository: string | undefined, token: string | undefined): LiveBuildProbe {
  return {
    async readLiveCommit() {
      try {
        const response = await fetch(`${infoUrl}?t=${Date.now()}`, { cache: 'no-store' });
        return response.ok ? parseBuildInfo(await response.text()) : null;
      } catch {
        return null;
      }
    },
    async orderOf(live, expected) {
      if (!repository) return 'diverged';
      try {
        const response = await fetch(`https://api.github.com/repos/${repository}/compare/${expected}...${live}`, {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'myrm-website-release',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!response.ok) return 'diverged';
        const { status } = (await response.json()) as { status?: CommitOrder };
        return status ?? 'diverged';
      } catch {
        return 'diverged';
      }
    },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    now: () => Date.now(),
  };
}

async function main(): Promise<void> {
  const expected = process.argv[2]?.trim().toLowerCase() ?? '';
  if (!COMMIT_PATTERN.test(expected)) {
    throw new Error('Usage: bun run verify:live-build -- <40-character commit hash>');
  }
  const infoUrl = process.env.LIVE_BUILD_INFO_URL ?? 'https://myrmagent.ai/build-info.json';
  const timeoutMs = Number(process.env.LIVE_BUILD_TIMEOUT_SECONDS ?? '720') * 1000;
  const probe = networkProbe(infoUrl, process.env.GITHUB_REPOSITORY, process.env.GITHUB_TOKEN);
  const live = await waitForLiveBuild(expected, probe, timeoutMs, 15_000);
  console.info(`[verify-live-build] ${infoUrl} is built from ${live.slice(0, 7)} (release commit ${expected.slice(0, 7)})`);
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(`[verify-live-build] Failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
