import { afterEach, describe, expect, jest, mock, test } from 'bun:test';
import { setImmediate as nextEventLoopTurn } from 'node:timers/promises';
import { detectUserPlatform, needsMacDownloadGuidance } from '../src/lib/desktop-release';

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
    } as unknown as Navigator;

    const detection = await detectUserPlatform();
    expect(detection.platform).toBe('unknown');
    expect(detection.macArchConfirmed).toBe(true);
  });

  test('detects Mac Apple Silicon via WebGL even if UA says Intel Mac OS X', async () => {
    stubMacBrowser('Apple M1');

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

    // Both fake-timer tests are serial: fake timers are process-global, so they
    // must not overlap other tests under `bun test --concurrent`.
    test.serial('a hint request that never settles gives up after exactly the cap', async () => {
      // Bun documents that advanceTimersByTime returns before any promise job runs,
      // so each step waits one real event-loop turn before its result is read.
      jest.useFakeTimers();
      try {
        stubChromiumMac(() => new Promise(() => {}));

        let outcome: unknown;
        void detectUserPlatform().then((detection) => {
          outcome = detection;
        });

        jest.advanceTimersByTime(999);
        await nextEventLoopTurn();
        expect(outcome).toBeUndefined();

        jest.advanceTimersByTime(1);
        await nextEventLoopTurn();
        expect(outcome).toEqual({ platform: 'macos-aarch64', macArchConfirmed: false });
      } finally {
        jest.useRealTimers();
      }
    });

    test.serial('a settled hint leaves no timer behind', async () => {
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
