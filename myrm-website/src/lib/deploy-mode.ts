/**
 * [INPUT]
 * - NEXT_PUBLIC_APP_URL / NEXT_PUBLIC_DOCS_URL 环境变量
 * - lib/desktop-release.ts (POS: 桌面端安装包元数据单一入口)
 *
 * [OUTPUT]
 * - getAppUrl(path, appLocale?), getDocsUrl, getAppLoginRedirectUrl, getDesktopDownloadPath
 * - re-export: DESKTOP_RELEASE_REPO, getDesktopManifestUrl, getGitHubLatestReleaseApiUrl, getGitHubReleasesPageUrl
 * - deploy-paths.ts (POS: 部署路径 registry) builds on getAppUrl/getDocsUrl/getDesktopDownloadPath
 *
 * [POS]
 * 营销站外部链接统一入口。文档基地址默认 docs.myrmagent.ai/docs（Mintlify 把页面发布在 /docs 下，非 Next 同构部署）。
 */
import type { Locale } from '@/i18n/config';
import type { DocsLocale } from '@/lib/docs-contract';
import {
  DESKTOP_RELEASE_REPO,
  getDesktopManifestUrl,
  getGitHubLatestReleaseApiUrl,
  getGitHubReleasesPageUrl,
} from '@/lib/desktop-release';

const APP_BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.myrmagent.ai';
const DOCS_BASE_URL = process.env.NEXT_PUBLIC_DOCS_URL ?? 'https://docs.myrmagent.ai/docs';

export const DESKTOP_DOWNLOAD_PATH = '/download';

/** Append `?locale=` so App login can seed NEXT_LOCALE from marketing site language. */
export function getAppUrl(path: string = '/', appLocale?: Locale): string {
  const base = `${APP_BASE_URL}${path}`;
  if (!appLocale) return base;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}locale=${appLocale}`;
}

export function getDocsUrl(path: string = '/', locale: DocsLocale = 'en'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  let localized = normalized;
  if (locale === 'zh' && !normalized.startsWith('/zh/')) {
    localized = `/zh${normalized}`;
  } else if (locale === 'ja' && !normalized.startsWith('/ja/')) {
    localized = `/ja${normalized}`;
  }
  return `${DOCS_BASE_URL}${localized}`;
}

export function getDesktopDownloadPath(): string {
  return DESKTOP_DOWNLOAD_PATH;
}

export {
  DESKTOP_RELEASE_REPO,
  getDesktopManifestUrl,
  getGitHubLatestReleaseApiUrl,
  getGitHubReleasesPageUrl,
};

/** In-app path for Local/Tauri only (opens memory migration tab). Marketing site uses desktop download CTA instead. */
export const APP_MIGRATION_WIZARD_PATH = '/settings/memory?sub=migration';

/** Login URL that returns to an internal path after authentication. */
export function getAppLoginRedirectUrl(returnPath: string, appLocale?: Locale): string {
  const normalized = returnPath.startsWith('/') ? returnPath : `/${returnPath}`;
  if (normalized.startsWith('//') || normalized.includes('://')) {
    return getAppUrl('/auth/login', appLocale);
  }
  return getAppUrl(`/auth/login?redirect=${encodeURIComponent(normalized)}`, appLocale);
}
