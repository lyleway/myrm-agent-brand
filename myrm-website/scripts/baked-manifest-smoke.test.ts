/**
 * Post-bake smoke for public/desktop-release.json and public/build-info.json, git-ignored build artifacts.
 * Skipped while an artifact has not been baked (PR checks, fresh clones).
 * The release pipeline (website-release.yml) sets REQUIRE_BAKED_RELEASE=1: the suite then always
 * runs, a missing manifest fails, and so does one without a version or targets; build-info.json must
 * name the checked-out commit, the one verify-live-build.ts waits for on the live site.
 */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'bun:test';
import type { DesktopReleaseInfo } from '../src/lib/desktop-release';
import { parseBuildInfo } from './verify-live-build';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const manifestPath = path.join(rootDir, 'public', 'desktop-release.json');
const buildInfoPath = path.join(rootDir, 'public', 'build-info.json');

const requireNonEmpty = process.env.REQUIRE_BAKED_RELEASE === '1';
// Without the release pipeline's bake step there is no artifact to smoke-test.
const skipUnbaked = !requireNonEmpty && !existsSync(manifestPath);
const skipUnbakedBuildInfo = !requireNonEmpty && !existsSync(buildInfoPath);

function readBakedManifest(): DesktopReleaseInfo | null {
  if (!existsSync(manifestPath)) return null;
  try {
    return JSON.parse(readFileSync(manifestPath, 'utf8')) as DesktopReleaseInfo;
  } catch {
    return null;
  }
}

describe.skipIf(skipUnbaked)('baked desktop-release.json smoke', () => {
  test('manifest file exists after bake step in build pipeline', () => {
    expect(existsSync(manifestPath)).toBe(true);
  });

  test('manifest has version and targets when REQUIRE_BAKED_RELEASE=1', () => {
    const manifest = readBakedManifest();
    expect(manifest).not.toBeNull();

    if (!requireNonEmpty) {
      return;
    }

    expect(manifest?.version?.trim()).not.toBe('');
    expect(manifest?.targets?.length ?? 0).toBeGreaterThan(0);
    for (const target of manifest?.targets ?? []) {
      expect(target.url).toMatch(/^https:\/\//);
    }
  });
});

describe.skipIf(skipUnbakedBuildInfo)('baked build-info.json smoke', () => {
  test('names a commit, and in the release pipeline the checked-out one', () => {
    expect(existsSync(buildInfoPath)).toBe(true);
    const commit = parseBuildInfo(readFileSync(buildInfoPath, 'utf8'));
    expect(commit).not.toBeNull();

    if (!requireNonEmpty) {
      return;
    }

    expect(commit).toBe(execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: rootDir }).trim());
  });
});
