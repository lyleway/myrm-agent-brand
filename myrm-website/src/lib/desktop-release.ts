/**
 * [INPUT]
 * - NEXT_PUBLIC_GITHUB_RELEASE_REPO 环境变量（默认 Pursue-LLL/myrm-agent）
 *
 * [OUTPUT]
 * - Desktop release manifest parsing, platform detection, embedded/live fetch, file size formatting
 *
 * [POS]
 * 桌面端安装包元数据单一入口；官网仅暴露用户安装包（dmg/msi/AppImage），OTA 资产由 Tauri updater 独立消费。
 */

export const DESKTOP_RELEASE_REPO =
  process.env.NEXT_PUBLIC_GITHUB_RELEASE_REPO ?? 'Pursue-LLL/myrm-agent';

export const EMBEDDED_RELEASE_PATH = '/desktop-release.json';

export type DesktopPlatformId =
  | 'macos-aarch64'
  | 'macos-x86_64'
  | 'windows-x86_64'
  | 'windows-aarch64'
  | 'linux-x86_64'
  | 'linux-aarch64';

export interface DesktopDownloadTarget {
  id: DesktopPlatformId;
  url: string;
  fileName: string;
  sha256Url: string | null;
  sha256: string | null;
  sizeBytes: number | null;
}

export interface DesktopReleaseInfo {
  version: string;
  pubDate: string | null;
  releaseNotes: string | null;
  targets: DesktopDownloadTarget[];
  source: 'embedded' | 'tauri-manifest' | 'github-api';
}

interface TauriPlatformArtifact {
  url: string;
  signature?: string;
}

interface TauriLatestManifest {
  version: string;
  notes?: string;
  pub_date?: string;
  platforms?: Record<string, TauriPlatformArtifact>;
}

interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  size?: number;
}

interface GitHubLatestRelease {
  tag_name: string;
  published_at: string;
  body: string | null;
  assets: GitHubReleaseAsset[];
}

const TAURI_PLATFORM_MAP: Record<string, DesktopPlatformId> = {
  'darwin-aarch64': 'macos-aarch64',
  'darwin-x86_64': 'macos-x86_64',
  'windows-x86_64': 'windows-x86_64',
  'windows-aarch64': 'windows-aarch64',
  'linux-x86_64': 'linux-x86_64',
  'linux-aarch64': 'linux-aarch64',
};

const PLATFORM_ORDER: DesktopPlatformId[] = [
  'macos-aarch64',
  'macos-x86_64',
  'windows-x86_64',
  'windows-aarch64',
  'linux-x86_64',
  'linux-aarch64',
];

export function getGitHubReleasesPageUrl(): string {
  return `https://github.com/${DESKTOP_RELEASE_REPO}/releases/latest`;
}

export function getDesktopManifestUrl(): string {
  return `${getGitHubReleasesPageUrl()}/download/latest.json`;
}

export function getGitHubLatestReleaseApiUrl(): string {
  return `https://api.github.com/repos/${DESKTOP_RELEASE_REPO}/releases/latest`;
}

/** Normalize semver or tag to a GitHub release tag (e.g. `0.1.27` → `v0.1.27`). */
export function normalizeDesktopReleaseTag(versionOrTag: string): string {
  const trimmed = versionOrTag.trim();
  if (trimmed.startsWith('v')) {
    return trimmed;
  }
  return `v${trimmed}`;
}

/** Parse desktop semver from a marketing `website-v*` tag (e.g. `website-v0.1.27` → `0.1.27`). */
export function parseDesktopVersionFromWebsiteTag(websiteTag: string): string {
  const match = /^website-v(.+)$/.exec(websiteTag.trim());
  if (!match?.[1]) {
    throw new Error(`Invalid website release tag: ${websiteTag}`);
  }
  return match[1];
}

export function getGitHubReleaseByTagApiUrl(versionOrTag: string): string {
  const tag = normalizeDesktopReleaseTag(versionOrTag);
  return `https://api.github.com/repos/${DESKTOP_RELEASE_REPO}/releases/tags/${tag}`;
}

export function formatFileSize(bytes: number | null): string {
  if (bytes === null || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'] as const;
  let index = 0;
  let value = bytes;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  const precision = index === 0 ? 0 : 1;
  return `${value.toFixed(precision)} ${units[index]}`;
}

function fileNameFromUrl(url: string): string {
  const segment = url.split('/').pop() ?? 'download';
  return segment.split('?')[0] ?? segment;
}

function sortTargets(targets: DesktopDownloadTarget[]): DesktopDownloadTarget[] {
  const order = new Map(PLATFORM_ORDER.map((id, index) => [id, index]));
  return [...targets].sort(
    (a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99),
  );
}

/** OTA-only artifacts on GitHub Release; must not appear on the marketing download page. */
export function isOtaOnlyAsset(name: string): boolean {
  const lower = name.toLowerCase();
  if (lower.endsWith('.sig') || lower === 'latest.json') return true;
  if (lower.endsWith('-setup.exe')) return true;
  if (lower.endsWith('.app.tar.gz')) return true;
  if (lower.endsWith('.appimage.tar.gz')) return true;
  if (lower.endsWith('.nsis.zip') || lower.endsWith('.msi.zip')) return true;
  return false;
}

function installerPreferenceRank(fileName: string, platformId: DesktopPlatformId): number {
  const lower = fileName.toLowerCase();
  switch (platformId) {
    case 'macos-aarch64':
    case 'macos-x86_64':
      return lower.endsWith('.dmg') ? 10 : 0;
    case 'windows-x86_64':
    case 'windows-aarch64':
      if (lower.endsWith('.msi')) return 10;
      if (lower.endsWith('.exe')) return 5;
      return 0;
    case 'linux-x86_64':
    case 'linux-aarch64':
      if (lower.endsWith('.appimage') && !lower.endsWith('.appimage.tar.gz')) return 10;
      if (lower.endsWith('.deb')) return 8;
      if (lower.endsWith('.rpm')) return 8;
      return 0;
    default:
      return 0;
  }
}

function pickBestInstallersPerPlatform(candidates: DesktopDownloadTarget[]): DesktopDownloadTarget[] {
  const best = new Map<DesktopPlatformId, DesktopDownloadTarget>();
  for (const candidate of candidates) {
    const rank = installerPreferenceRank(candidate.fileName, candidate.id);
    if (rank === 0) continue;
    const current = best.get(candidate.id);
    const currentRank = current ? installerPreferenceRank(current.fileName, candidate.id) : -1;
    if (!current || rank > currentRank) {
      best.set(candidate.id, candidate);
    }
  }
  return sortTargets([...best.values()]);
}

function dedupeTargets(targets: DesktopDownloadTarget[]): DesktopDownloadTarget[] {
  return pickBestInstallersPerPlatform(targets);
}

function findSha256AssetUrl(assets: GitHubReleaseAsset[], fileName: string): string | null {
  const checksumName = `${fileName}.sha256`;
  const match = assets.find((asset) => asset.name === checksumName);
  return match?.browser_download_url ?? null;
}

export function parseSha256FileContent(raw: string): string | null {
  const line = raw.trim().split('\n')[0]?.trim() ?? '';
  const token = line.split(/\s+/)[0] ?? '';
  if (/^[a-f0-9]{64}$/i.test(token)) return token.toLowerCase();
  return null;
}

export function parseTauriManifest(raw: TauriLatestManifest): DesktopReleaseInfo {
  const targets: DesktopDownloadTarget[] = [];
  const platforms = raw.platforms ?? {};

  for (const [tauriKey, artifact] of Object.entries(platforms)) {
    const id = TAURI_PLATFORM_MAP[tauriKey];
    if (!id || !artifact.url) continue;
    targets.push({
      id,
      url: artifact.url,
      fileName: fileNameFromUrl(artifact.url),
      sha256Url: null,
      sha256: null,
      sizeBytes: null,
    });
  }

  return {
    version: raw.version,
    pubDate: raw.pub_date ?? null,
    releaseNotes: raw.notes ?? null,
    targets: dedupeTargets(targets),
    source: 'tauri-manifest',
  };
}

function classifyGitHubAsset(name: string): DesktopPlatformId | null {
  const lower = name.toLowerCase();

  if (lower.endsWith('.dmg')) {
    if (lower.includes('aarch64') || lower.includes('arm64') || lower.includes('universal')) {
      return 'macos-aarch64';
    }
    if (lower.includes('x64') || lower.includes('x86_64') || lower.includes('intel')) {
      return 'macos-x86_64';
    }
    return 'macos-aarch64';
  }

  if (lower.endsWith('.msi') || lower.endsWith('.exe') || lower.endsWith('.nsis.zip')) {
    if (lower.includes('aarch64') || lower.includes('arm64')) {
      return 'windows-aarch64';
    }
    return 'windows-x86_64';
  }

  if (
    lower.endsWith('.appimage') ||
    lower.endsWith('.appimage.tar.gz') ||
    lower.endsWith('.deb') ||
    lower.endsWith('.rpm')
  ) {
    if (lower.includes('aarch64') || lower.includes('arm64')) {
      return 'linux-aarch64';
    }
    return 'linux-x86_64';
  }

  if (lower.endsWith('.tar.gz') && lower.includes('linux')) {
    if (lower.includes('aarch64') || lower.includes('arm64')) {
      return 'linux-aarch64';
    }
    return 'linux-x86_64';
  }

  return null;
}

export function parseGitHubRelease(raw: GitHubLatestRelease): DesktopReleaseInfo {
  const version = raw.tag_name.replace(/^v/i, '');
  const targets: DesktopDownloadTarget[] = [];

  for (const asset of raw.assets) {
    if (asset.name.endsWith('.sha256')) continue;
    if (isOtaOnlyAsset(asset.name)) continue;
    const id = classifyGitHubAsset(asset.name);
    if (!id) continue;
    targets.push({
      id,
      url: asset.browser_download_url,
      fileName: asset.name,
      sha256Url: findSha256AssetUrl(raw.assets, asset.name),
      sha256: null,
      sizeBytes: typeof asset.size === 'number' ? asset.size : null,
    });
  }

  return {
    version,
    pubDate: raw.published_at,
    releaseNotes: raw.body,
    targets: dedupeTargets(targets),
    source: 'github-api',
  };
}

export interface PlatformDetection {
  platform: DesktopPlatformId | 'unknown';
  /** False when macOS is detected but Apple Silicon vs Intel cannot be determined reliably. */
  macArchConfirmed: boolean;
}

function getWebGLRenderer(): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return null;
    const debugInfo = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return null;
    return (gl as WebGLRenderingContext).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
  } catch {
    return null;
  }
}

/** UA client hints. Chromium keeps the CPU architecture out of the synchronous fields; only `getHighEntropyValues` reveals it. */
interface UserAgentData {
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>;
}

function getUserAgentData(): UserAgentData | undefined {
  return (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
}

function detectPlatformFromUserAgent(): PlatformDetection {
  if (typeof navigator === 'undefined') {
    return { platform: 'unknown', macArchConfirmed: true };
  }

  const ua = navigator.userAgent.toLowerCase();
  const platform = (navigator.platform ?? '').toLowerCase();
  const uaData = getUserAgentData();

  if (uaData?.platform === 'macOS') {
    // Chromium: the architecture only arrives through the async hint read in detectUserPlatform.
    return { platform: 'macos-aarch64', macArchConfirmed: false };
  }

  if (ua.includes('win') || uaData?.platform === 'Windows') {
    if (ua.includes('arm64') || ua.includes('aarch64')) {
      return { platform: 'windows-aarch64', macArchConfirmed: true };
    }
    return { platform: 'windows-x86_64', macArchConfirmed: true };
  }

  if (ua.includes('mac') || platform.includes('mac')) {
    // Prevent iPadOS from spoofing as Mac (iPadOS requests Desktop Website by default)
    if (navigator.maxTouchPoints > 0) {
      return { platform: 'unknown', macArchConfirmed: true };
    }

    // Safari on Apple Silicon still reports "Intel Mac OS X" for compatibility.
    const renderer = getWebGLRenderer()?.toLowerCase() ?? '';
    if (renderer.includes('apple')) {
      return { platform: 'macos-aarch64', macArchConfirmed: true };
    }
    if (renderer.includes('intel') || renderer.includes('amd') || renderer.includes('radeon')) {
      return { platform: 'macos-x86_64', macArchConfirmed: true };
    }
    if (ua.includes('intel mac')) {
      // Fallback: If WebGL fails, we CANNOT rely on "intel mac" due to Safari M1 spoofing.
      // We must return false so the user is directed to the download page to choose manually.
      return { platform: 'macos-aarch64', macArchConfirmed: false };
    }
    return { platform: 'macos-aarch64', macArchConfirmed: false };
  }

  if (ua.includes('linux') || ua.includes('x11') || platform.includes('linux')) {
    if (ua.includes('aarch64') || ua.includes('arm64')) {
      return { platform: 'linux-aarch64', macArchConfirmed: true };
    }
    return { platform: 'linux-x86_64', macArchConfirmed: true };
  }

  return { platform: 'unknown', macArchConfirmed: true };
}

/** The hint is answered locally and settles at once; the cap keeps a stalled browser from holding the download button back. */
const ARCHITECTURE_HINT_TIMEOUT_MS = 1_000;

/** Settles with the promise's outcome, or with `undefined` once `ms` pass without one. */
function capped<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function readArchitectureHint(uaData: UserAgentData | undefined): Promise<string | undefined> {
  if (!uaData?.getHighEntropyValues) return undefined;

  try {
    const hints = await capped(uaData.getHighEntropyValues(['architecture']), ARCHITECTURE_HINT_TIMEOUT_MS);
    return hints?.architecture;
  } catch {
    return undefined;
  }
}

/**
 * Resolves the visitor's platform. Browsers without UA client hints (Safari, Firefox) are read synchronously from the
 * WebGL renderer; Chromium (Chrome, Edge, ...) only answers the async architecture hint, which is read here so an
 * Apple Silicon visitor is confirmed instead of being sent to the download page.
 */
export async function detectUserPlatform(): Promise<PlatformDetection> {
  const detection = detectPlatformFromUserAgent();
  if (detection.macArchConfirmed) return detection;

  const architecture = await readArchitectureHint(getUserAgentData());
  if (architecture === 'arm') return { platform: 'macos-aarch64', macArchConfirmed: true };
  if (architecture === 'x86') return { platform: 'macos-x86_64', macArchConfirmed: true };
  return detection;
}

/**
 * The macOS desktop build is Apple Silicon only, so a Mac that is not confirmed to be Apple Silicon
 * (Intel, or architecture unknown) is sent to the download page for guidance instead of a direct installer.
 */
export function needsMacDownloadGuidance({ platform, macArchConfirmed }: PlatformDetection): boolean {
  return platform.startsWith('macos-') && !(platform === 'macos-aarch64' && macArchConfirmed);
}

export function resolveTargetForPlatform(
  release: DesktopReleaseInfo,
  platform: DesktopPlatformId | 'unknown',
): DesktopDownloadTarget | null {
  if (platform === 'unknown') return release.targets[0] ?? null;
  const exact = release.targets.find((target) => target.id === platform);
  if (exact) return exact;

  if (platform === 'macos-aarch64') {
    // Rosetta 2 runs Intel builds on Apple Silicon.
    return release.targets.find((target) => target.id === 'macos-x86_64') ?? null;
  }
  if (platform === 'macos-x86_64') {
    // No OS runs an Apple Silicon build on an Intel Mac.
    return null;
  }
  if (platform.startsWith('windows-')) {
    return release.targets.find((target) => target.id.startsWith('windows-')) ?? null;
  }
  if (platform.startsWith('linux-')) {
    return release.targets.find((target) => target.id.startsWith('linux-')) ?? null;
  }

  return release.targets[0] ?? null;
}

async function fetchGitHubApiRelease(): Promise<DesktopReleaseInfo | null> {
  const apiResponse = await fetch(getGitHubLatestReleaseApiUrl(), {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });

  if (!apiResponse.ok) return null;

  const release = (await apiResponse.json()) as GitHubLatestRelease;
  if (!release.assets?.length) return null;

  return parseGitHubRelease(release);
}

export async function fetchEmbeddedDesktopRelease(
  basePath: string = EMBEDDED_RELEASE_PATH,
): Promise<DesktopReleaseInfo | null> {
  try {
    const response = await fetch(basePath, { cache: 'no-store' });
    if (!response.ok) return null;
    const payload = (await response.json()) as DesktopReleaseInfo;
    if (!payload.version || !payload.targets?.length) return null;
    return { ...payload, source: 'embedded' };
  } catch {
    return null;
  }
}

export async function fetchDesktopRelease(): Promise<DesktopReleaseInfo> {
  const apiRelease = await fetchGitHubApiRelease();
  if (apiRelease) return apiRelease;

  throw new Error('Failed to load desktop release');
}

export async function fetchSha256FromUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) return null;
    const text = await response.text();
    return parseSha256FileContent(text);
  } catch {
    return null;
  }
}

export async function enrichReleaseWithInlineSha256(
  release: DesktopReleaseInfo,
): Promise<DesktopReleaseInfo> {
  const targets = await Promise.all(
    release.targets.map(async (target) => {
      if (target.sha256 || !target.sha256Url) return target;
      const sha256 = await fetchSha256FromUrl(target.sha256Url);
      return sha256 ? { ...target, sha256 } : target;
    }),
  );
  return { ...release, targets };
}
