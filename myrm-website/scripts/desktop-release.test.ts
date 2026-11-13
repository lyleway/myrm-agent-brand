import { describe, expect, jest, mock, test, afterEach } from 'bun:test';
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

  test('returns a platform detection shape', async () => {
    const detection = await detectUserPlatform();
    expect(typeof detection.platform).toBe('string');
    expect(typeof detection.macArchConfirmed).toBe('boolean');
  });

  test('detects iPadOS spoofing macOS and returns unknown', async () => {
    globalThis.navigator = {
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    } as any;

    const detection = await detectUserPlatform();
    expect(detection.platform).toBe('unknown');
    expect(detection.macArchConfirmed).toBe(true);
  });

  test('detects Mac Apple Silicon via WebGL even if UA says Intel Mac OS X', async () => {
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

    const detection = await detectUserPlatform();
    expect(detection.platform).toBe('macos-aarch64');
    expect(detection.macArchConfirmed).toBe(true);
  });

  type StubUserAgentData = {
    platform: string;
    getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>;
  };

  function stubMacBrowser(renderer: string, userAgentData?: StubUserAgentData): void {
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

  test('an Intel GPU renderer is a confirmed Intel Mac, which needs guidance', async () => {
    stubMacBrowser('Intel(R) Iris(TM) Plus Graphics 640');

    const detection = await detectUserPlatform();
    expect(detection).toEqual({ platform: 'macos-x86_64', macArchConfirmed: true });
    expect(needsMacDownloadGuidance(detection)).toBe(true);
  });

  test('an AMD Radeon renderer is a confirmed Intel Mac, which needs guidance', async () => {
    stubMacBrowser('AMD Radeon Pro 5500M OpenGL Engine');

    const detection = await detectUserPlatform();
    expect(detection).toEqual({ platform: 'macos-x86_64', macArchConfirmed: true });
    expect(needsMacDownloadGuidance(detection)).toBe(true);
  });

  test('an Apple GPU renderer is confirmed Apple Silicon, which gets the direct installer', async () => {
    stubMacBrowser('Apple GPU');

    const detection = await detectUserPlatform();
    expect(detection).toEqual({ platform: 'macos-aarch64', macArchConfirmed: true });
    expect(needsMacDownloadGuidance(detection)).toBe(false);
  });

  describe('Chromium architecture hint', () => {
    // Chromium reports the GPU through ANGLE; the architecture is only available through the async hint.
    const CHROMIUM_RENDERER = 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Max, Unspecified Version)';

    function stubChromiumMac(getHighEntropyValues?: StubUserAgentData['getHighEntropyValues']): void {
      stubMacBrowser(CHROMIUM_RENDERER, { platform: 'macOS', getHighEntropyValues });
    }

    test('without the hint API the Mac stays unconfirmed, which needs guidance', async () => {
      stubChromiumMac();

      const detection = await detectUserPlatform();
      expect(detection).toEqual({ platform: 'macos-aarch64', macArchConfirmed: false });
      expect(needsMacDownloadGuidance(detection)).toBe(true);
    });

    test('an arm hint confirms Apple Silicon, which gets the direct installer', async () => {
      const getHighEntropyValues = mock(async (_hints: string[]) => ({ architecture: 'arm' }));
      stubChromiumMac(getHighEntropyValues);

      const detection = await detectUserPlatform();
      expect(detection).toEqual({ platform: 'macos-aarch64', macArchConfirmed: true });
      expect(needsMacDownloadGuidance(detection)).toBe(false);
      expect(getHighEntropyValues).toHaveBeenCalledWith(['architecture']);
    });

    test('an x86 hint confirms an Intel Mac, which needs guidance', async () => {
      stubChromiumMac(async () => ({ architecture: 'x86' }));

      const detection = await detectUserPlatform();
      expect(detection).toEqual({ platform: 'macos-x86_64', macArchConfirmed: true });
      expect(needsMacDownloadGuidance(detection)).toBe(true);
    });

    test('a hint that names no known architecture leaves the Mac unconfirmed', async () => {
      for (const hints of [{}, { architecture: '' }, { architecture: 'riscv' }]) {
        stubChromiumMac(async () => hints);

        expect(await detectUserPlatform()).toEqual({ platform: 'macos-aarch64', macArchConfirmed: false });
      }
    });

    test('a rejected hint request leaves the Mac unconfirmed', async () => {
      stubChromiumMac(async () => {
        throw new DOMException('hint blocked', 'NotAllowedError');
      });

      expect(await detectUserPlatform()).toEqual({ platform: 'macos-aarch64', macArchConfirmed: false });
    });

    test('a hint request that never settles gives up after the cap', async () => {
      const realSetTimeout = globalThis.setTimeout;
      // The cap fires at once so the test does not wait a real second; the guard below keeps a missing cap
      // from hanging the run.
      globalThis.setTimeout = ((callback: () => void) => realSetTimeout(callback, 0)) as unknown as typeof setTimeout;
      try {
        stubChromiumMac(() => new Promise(() => {}));

        const outcome = await Promise.race([
          detectUserPlatform(),
          new Promise<string>((resolve) => realSetTimeout(() => resolve('still waiting'), 500)),
        ]);

        expect(outcome).toEqual({ platform: 'macos-aarch64', macArchConfirmed: false });
      } finally {
        globalThis.setTimeout = realSetTimeout;
      }
    });

    test('a settled hint leaves no timer behind', async () => {
      jest.useFakeTimers();
      try {
        stubChromiumMac(async () => ({ architecture: 'arm' }));

        await detectUserPlatform();

        expect(jest.getTimerCount()).toBe(0);
      } finally {
        jest.useRealTimers();
      }
    });

    test('a visitor whose platform is already confirmed never asks for the hint', async () => {
      const getHighEntropyValues = mock(async (_hints: string[]) => ({ architecture: 'arm' }));
      globalThis.navigator = {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        platform: 'Win32',
        maxTouchPoints: 0,
        userAgentData: { platform: 'Windows', getHighEntropyValues },
      } as unknown as Navigator;

      expect(await detectUserPlatform()).toEqual({ platform: 'windows-x86_64', macArchConfirmed: true });
      expect(getHighEntropyValues).not.toHaveBeenCalled();
    });
  });
});
