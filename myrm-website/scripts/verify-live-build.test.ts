import { describe, expect, test } from 'bun:test';
import { type CommitOrder, type LiveBuildProbe, parseBuildInfo, waitForLiveBuild } from './verify-live-build';

const EXPECTED = 'a'.repeat(40);
const OLDER = 'b'.repeat(40);
const NEWER = 'c'.repeat(40);

/** A clock that only moves when the code sleeps, and a live site that shows the given commits one poll at a time. */
function probeShowing(
  shown: ReadonlyArray<string | null>,
  orderOf: (live: string) => CommitOrder = () => 'diverged',
): { probe: LiveBuildProbe; polls: () => number } {
  let clock = 0;
  let polls = 0;
  const probe: LiveBuildProbe = {
    async readLiveCommit() {
      // A wait that ignores its deadline would loop on microtasks and starve every timer, so fail fast instead.
      if (polls >= 1_000) throw new Error('the wait kept polling past any deadline');
      const commit = shown[Math.min(polls, shown.length - 1)] ?? null;
      polls += 1;
      return commit;
    },
    async orderOf(live) {
      return orderOf(live);
    },
    async sleep(ms) {
      clock += ms;
    },
    now: () => clock,
  };
  return { probe, polls: () => polls };
}

describe('parseBuildInfo', () => {
  test('reads the commit of a baked build-info.json', () => {
    expect(parseBuildInfo(JSON.stringify({ commit: EXPECTED }))).toBe(EXPECTED);
  });

  test.each([
    ['not JSON', '<html>404</html>'],
    ['no commit', '{}'],
    ['a short hash', JSON.stringify({ commit: 'abc1234' })],
    ['a commit that is not a string', JSON.stringify({ commit: 12 })],
    ['JSON that is not an object', 'null'],
  ])('refuses %s', (_name, text) => {
    expect(parseBuildInfo(text)).toBeNull();
  });
});

describe('waitForLiveBuild', () => {
  test('returns at once when the live site is built from the release commit', async () => {
    const { probe, polls } = probeShowing([EXPECTED]);

    expect(await waitForLiveBuild(EXPECTED, probe, 60_000, 1_000)).toBe(EXPECTED);
    expect(polls()).toBe(1);
  });

  test('keeps polling while the live site still shows an older build, then returns when it catches up', async () => {
    const { probe, polls } = probeShowing([OLDER, OLDER, EXPECTED], () => 'behind');

    expect(await waitForLiveBuild(EXPECTED, probe, 60_000, 1_000)).toBe(EXPECTED);
    expect(polls()).toBe(3);
  });

  test('accepts a build from a commit after the release commit: main moved while the site was building', async () => {
    const { probe } = probeShowing([NEWER], () => 'ahead');

    expect(await waitForLiveBuild(EXPECTED, probe, 60_000, 1_000)).toBe(NEWER);
  });

  test('survives a poll that reads nothing', async () => {
    const { probe, polls } = probeShowing([null, null, EXPECTED]);

    expect(await waitForLiveBuild(EXPECTED, probe, 60_000, 1_000)).toBe(EXPECTED);
    expect(polls()).toBe(3);
  });

  test('fails after the timeout when the live site never shows the release, naming both commits', async () => {
    const { probe, polls } = probeShowing([OLDER], () => 'behind');

    await expect(waitForLiveBuild(EXPECTED, probe, 10_000, 1_000)).rejects.toThrow(
      `not built from ${EXPECTED.slice(0, 7)} within 10 s (last seen: ${OLDER.slice(0, 7)})`,
    );
    expect(polls()).toBeGreaterThan(5);
  });

  test('a build that diverged from the release commit is not accepted', async () => {
    const { probe } = probeShowing([NEWER], () => 'diverged');

    await expect(waitForLiveBuild(EXPECTED, probe, 5_000, 1_000)).rejects.toThrow('last seen: ccccccc');
  });

  test('says nothing readable when the site never answered', async () => {
    const { probe } = probeShowing([null]);

    await expect(waitForLiveBuild(EXPECTED, probe, 3_000, 1_000)).rejects.toThrow('nothing readable');
  });
});
