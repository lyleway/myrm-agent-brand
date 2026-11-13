import { describe, expect, test, afterEach } from 'bun:test';
import {
  detectUserPlatform,
  formatFileSize,
  getGitHubReleaseByTagApiUrl,
  isOtaOnlyAsset,
  needsMacDownloadGuidance,
  normalizeDesktopReleaseTag,
  parseDesktopVersionFromWebsiteTag,
  parseGitHubRelease,
  parseSha256FileContent,
  parseTauriManifest,
  resolveTargetForPlatform,
} from '../src/lib/desktop-release';

describe('desktop release tag helpers', () => {
  test('normalizes semver to v-prefixed tag', () => {
    expect(normalizeDesktopReleaseTag('0.1.27')).toBe('v0.1.27');
    expect(normalizeDesktopReleaseTag('v0.1.27')).toBe('v0.1.27');
  });

  test('parses desktop version from website tag', () => {
    expect(parseDesktopVersionFromWebsiteTag('website-v0.1.27')).toBe('0.1.27');
  });

  test('builds GitHub release-by-tag API URL', () => {
    expect(getGitHubReleaseByTagApiUrl('0.1.27')).toContain('/releases/tags/v0.1.27');
  });
});

describe('parseTauriManifest', () => {
  test('maps tauri platform keys to desktop targets', () => {
    const release = parseTauriManifest({
      version: '0.2.0',
      pub_date: '2026-06-01T00:00:00Z',
      platforms: {
        'darwin-aarch64': { url: 'https://example.com/MyrmAgent_0.2.0_aarch64.dmg' },
        'windows-x86_64': { url: 'https://example.com/MyrmAgent_0.2.0_x64-setup.exe' },
      },
    });

    expect(release.version).toBe('0.2.0');
    expect(release.targets).toHaveLength(2);
    expect(release.targets[0]?.id).toBe('macos-aarch64');
    expect(release.targets[1]?.id).toBe('windows-x86_64');
  });
});

describe('parseGitHubRelease', () => {
  test('classifies assets and attaches sha256 sidecars', () => {
    const release = parseGitHubRelease({
      tag_name: 'v0.2.1',
      published_at: '2026-06-02T00:00:00Z',
      body: 'Release notes',
      assets: [
        {
          name: 'MyrmAgent_0.2.1_aarch64.dmg',
          browser_download_url: 'https://github.com/example/app/releases/download/v0.2.1/MyrmAgent_0.2.1_aarch64.dmg',
          size: 120_000_000,
        },
        {
          name: 'MyrmAgent_0.2.1_aarch64.dmg.sha256',
          browser_download_url: 'https://github.com/example/app/releases/download/v0.2.1/MyrmAgent_0.2.1_aarch64.dmg.sha256',
        },
        {
          name: 'MyrmAgent_0.2.1_x64-setup.exe',
          browser_download_url: 'https://github.com/example/app/releases/download/v0.2.1/MyrmAgent_0.2.1_x64-setup.exe',
        },
      ],
    });

    expect(release.version).toBe('0.2.1');
    expect(release.targets).toHaveLength(1);
    expect(release.targets[0]?.id).toBe('macos-aarch64');
    expect(release.targets[0]?.sha256Url).toContain('.sha256');
    expect(release.targets[0]?.sizeBytes).toBe(120_000_000);
  });

  test('prefers msi over OTA setup.exe regardless of asset order', () => {
    const assets = [
      {
        name: 'MyrmAgent_x64-setup.exe',
        browser_download_url: 'https://github.com/example/app/releases/download/v0.1.40/MyrmAgent_x64-setup.exe',
      },
      {
        name: 'MyrmAgent_0.1.40_x64_en-US.msi',
        browser_download_url: 'https://github.com/example/app/releases/download/v0.1.40/MyrmAgent_0.1.40_x64_en-US.msi',
      },
    ];
    const release = parseGitHubRelease({
      tag_name: 'v0.1.40',
      published_at: '2026-06-11T00:00:00Z',
      body: null,
      assets,
    });

    expect(release.targets).toHaveLength(1);
    expect(release.targets[0]?.id).toBe('windows-x86_64');
    expect(release.targets[0]?.fileName).toBe('MyrmAgent_0.1.40_x64_en-US.msi');
  });

  test('excludes OTA-only setup.exe when no msi is published', () => {
    const release = parseGitHubRelease({
      tag_name: 'v0.1.39',
      published_at: '2026-06-11T00:00:00Z',
      body: null,
      assets: [
        {
          name: 'MyrmAgent_x64-setup.exe',
          browser_download_url: 'https://github.com/example/app/releases/download/v0.1.39/MyrmAgent_x64-setup.exe',
        },
        {
          name: 'MyrmAgent_x64-setup.exe.sha256',
          browser_download_url: 'https://github.com/example/app/releases/download/v0.1.39/MyrmAgent_x64-setup.exe.sha256',
        },
      ],
    });

    expect(release.targets).toHaveLength(0);
  });

  test('prefers bare AppImage over OTA AppImage.tar.gz', () => {
    const release = parseGitHubRelease({
      tag_name: 'v0.2.2',
      published_at: '2026-06-03T00:00:00Z',
      body: null,
      assets: [
        {
          name: 'MyrmAgent_0.2.2_amd64.AppImage.tar.gz',
          browser_download_url: 'https://github.com/example/app/releases/download/v0.2.2/MyrmAgent_0.2.2_amd64.AppImage.tar.gz',
        },
        {
          name: 'MyrmAgent_0.2.2_amd64.AppImage',
          browser_download_url: 'https://github.com/example/app/releases/download/v0.2.2/MyrmAgent_0.2.2_amd64.AppImage',
        },
      ],
    });

    expect(release.targets).toHaveLength(1);
    expect(release.targets[0]?.id).toBe('linux-x86_64');
    expect(release.targets[0]?.fileName).toBe('MyrmAgent_0.2.2_amd64.AppImage');
  });
});

describe('isOtaOnlyAsset', () => {
  test('flags Tauri updater bundles', () => {
    expect(isOtaOnlyAsset('MyrmAgent_x64-setup.exe')).toBe(true);
    expect(isOtaOnlyAsset('MyrmAgent.app.tar.gz')).toBe(true);
    expect(isOtaOnlyAsset('MyrmAgent_0.2.2_amd64.AppImage.tar.gz')).toBe(true);
    expect(isOtaOnlyAsset('MyrmAgent_0.1.40_x64_en-US.msi')).toBe(false);
    expect(isOtaOnlyAsset('MyrmAgent_0.2.2_amd64.AppImage')).toBe(false);
  });
});

function installerRelease(...fileNames: string[]) {
  return parseGitHubRelease({
    tag_name: 'v0.2.1',
    published_at: '2026-06-02T00:00:00Z',
    body: null,
    assets: fileNames.map((name) => ({
      name,
      browser_download_url: `https://example.com/${name}`,
    })),
  });
}

describe('resolveTargetForPlatform', () => {
  test('falls back within the same OS family', () => {
    const release = parseGitHubRelease({
      tag_name: 'v0.2.1',
      published_at: '2026-06-02T00:00:00Z',
      body: null,
      assets: [
        {
          name: 'MyrmAgent_0.2.1_x64.dmg',
          browser_download_url: 'https://example.com/intel.dmg',
        },
      ],
    });

    const target = resolveTargetForPlatform(release, 'macos-aarch64');
    expect(target?.id).toBe('macos-x86_64');
  });

  test('never hands an Apple Silicon build to an Intel Mac', () => {
    const release = installerRelease('MyrmAgent_0.2.1_aarch64.dmg', 'MyrmAgent_0.2.1_x64_en-US.msi');

    expect(resolveTargetForPlatform(release, 'macos-x86_64')).toBeNull();
    expect(resolveTargetForPlatform(release, 'macos-aarch64')?.fileName).toBe('MyrmAgent_0.2.1_aarch64.dmg');
  });

  test('serves an Intel Mac its own build once one is published', () => {
    const release = installerRelease('MyrmAgent_0.2.1_aarch64.dmg', 'MyrmAgent_0.2.1_x64.dmg');

    expect(resolveTargetForPlatform(release, 'macos-x86_64')?.fileName).toBe('MyrmAgent_0.2.1_x64.dmg');
  });

  test('keeps the Windows ARM fallback to the x64 installer', () => {
    const release = installerRelease('MyrmAgent_0.2.1_aarch64.dmg', 'MyrmAgent_0.2.1_x64_en-US.msi');

    expect(resolveTargetForPlatform(release, 'windows-aarch64')?.id).toBe('windows-x86_64');
  });
});

describe('needsMacDownloadGuidance', () => {
  test('a confirmed Apple Silicon Mac gets the direct installer', () => {
    expect(needsMacDownloadGuidance({ platform: 'macos-aarch64', macArchConfirmed: true })).toBe(false);
  });

  test('a Mac whose architecture cannot be determined needs guidance', () => {
    expect(needsMacDownloadGuidance({ platform: 'macos-aarch64', macArchConfirmed: false })).toBe(true);
  });

  test('a confirmed Intel Mac needs guidance because no Intel build ships', () => {
    expect(needsMacDownloadGuidance({ platform: 'macos-x86_64', macArchConfirmed: true })).toBe(true);
  });

  test('non-Mac visitors never need Mac guidance', () => {
    expect(needsMacDownloadGuidance({ platform: 'windows-x86_64', macArchConfirmed: true })).toBe(false);
    expect(needsMacDownloadGuidance({ platform: 'linux-x86_64', macArchConfirmed: true })).toBe(false);
    expect(needsMacDownloadGuidance({ platform: 'unknown', macArchConfirmed: true })).toBe(false);
  });
});

describe('parseSha256FileContent', () => {
  test('extracts hash from checksum file line', () => {
    const expected = 'a'.repeat(64);
    const hash = parseSha256FileContent(`${expected}  file.dmg\n`);
    expect(hash).toBe(expected);
  });
});

describe('formatFileSize', () => {
  test('formats megabytes', () => {
    expect(formatFileSize(120_000_000)).toBe('114.4 MB');
  });
});

describe('detectUserPlatform', () => {
  const originalNavigator = globalThis.navigator;
  const originalDocument = globalThis.document;

  afterEach(() => {
    globalThis.navigator = originalNavigator;
    globalThis.document = originalDocument;
  });

  test('returns a platform detection shape', () => {
    const detection = detectUserPlatform();
    expect(typeof detection.platform).toBe('string');
    expect(typeof detection.macArchConfirmed).toBe('boolean');
  });

  test('detects iPadOS spoofing macOS and returns unknown', () => {
    globalThis.navigator = {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    } as any;

    const detection = detectUserPlatform();
    expect(detection.platform).toBe('unknown');
    expect(detection.macArchConfirmed).toBe(true);
  });

  test('detects Mac Apple Silicon via WebGL even if UA says Intel Mac OS X', () => {
    globalThis.navigator = {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      platform: 'MacIntel',
      maxTouchPoints: 0,
    } as any;

    globalThis.document = {
      createElement: () => ({
        getContext: () => ({
          getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 37446 }),
          getParameter: () => 'Apple M1',
        }),
      }),
    } as any;

    const detection = detectUserPlatform();
    expect(detection.platform).toBe('macos-aarch64');
    expect(detection.macArchConfirmed).toBe(true);
  });

  function stubMacBrowser(renderer: string, userAgentData?: { platform: string }): void {
    globalThis.navigator = {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      platform: 'MacIntel',
      maxTouchPoints: 0,
      userAgentData,
    } as unknown as Navigator;
    globalThis.document = {
      createElement: () => ({
        getContext: () => ({
          getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 37446 }),
          getParameter: () => renderer,
        }),
      }),
    } as unknown as Document;
  }

  test('an Intel GPU renderer is a confirmed Intel Mac, which needs guidance', () => {
    stubMacBrowser('Intel(R) Iris(TM) Plus Graphics 640');

    const detection = detectUserPlatform();
    expect(detection).toEqual({ platform: 'macos-x86_64', macArchConfirmed: true });
    expect(needsMacDownloadGuidance(detection)).toBe(true);
  });

  test('an AMD Radeon renderer is a confirmed Intel Mac, which needs guidance', () => {
    stubMacBrowser('AMD Radeon Pro 5500M OpenGL Engine');

    const detection = detectUserPlatform();
    expect(detection).toEqual({ platform: 'macos-x86_64', macArchConfirmed: true });
    expect(needsMacDownloadGuidance(detection)).toBe(true);
  });

  test('an Apple GPU renderer is confirmed Apple Silicon, which gets the direct installer', () => {
    stubMacBrowser('Apple GPU');

    const detection = detectUserPlatform();
    expect(detection).toEqual({ platform: 'macos-aarch64', macArchConfirmed: true });
    expect(needsMacDownloadGuidance(detection)).toBe(false);
  });

  test('Chromium on macOS exposes no synchronous architecture, so the Mac stays unconfirmed', () => {
    stubMacBrowser('ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)', { platform: 'macOS' });

    const detection = detectUserPlatform();
    expect(detection).toEqual({ platform: 'macos-aarch64', macArchConfirmed: false });
    expect(needsMacDownloadGuidance(detection)).toBe(true);
  });
});
