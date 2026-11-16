/**
 * [INPUT]
 * - myrm-docs/docs.json navigation pages (validated by scripts/validate-docs-slugs.ts)
 *
 * [OUTPUT]
 * - MARKETING_DOC_PATHS, DOCS_LOCALES, localizedDocsPath, appLocaleToDocsLocale (en | zh)
 *
 * [POS]
 * Single source of truth for marketing → Mintlify slug contract.
 */

/** Paths appended to NEXT_PUBLIC_DOCS_URL (no trailing slash on base). */
export const MARKETING_DOC_PATHS = [
  '/getting-started/quickstart',
  '/getting-started/competitor-comparison',
  '/getting-started/desktop-app',
] as const;

export type MarketingDocPath = (typeof MARKETING_DOC_PATHS)[number];

export const LOCAL_DEPLOY_DOCS_PATH: MarketingDocPath = '/getting-started/quickstart';

export const COMPETITOR_COMPARISON_DOC_PATH: MarketingDocPath =
  '/getting-started/competitor-comparison';

export const DESKTOP_APP_DOC_PATH: MarketingDocPath =
  '/getting-started/desktop-app';

/** Mintlify zh locale prefix on docs.myrmagent.ai (see myrm-docs/docs/zh/). */
export const DOCS_ZH_URL_PREFIX = '/zh';

export const DOCS_LOCALES = ['en', 'zh'] as const;

export type DocsLocale = (typeof DOCS_LOCALES)[number];

/** Map canonical marketing doc path to docs.myrmagent.ai URL path for the given locale. */
export function localizedDocsPath(path: MarketingDocPath, locale: DocsLocale): string {
  return locale === 'zh' ? `${DOCS_ZH_URL_PREFIX}${path}` : path;
}

/** Map next-intl app locale to the Mintlify docs locale. */
export function appLocaleToDocsLocale(appLocale: string): DocsLocale {
  return appLocale === 'zh' ? 'zh' : 'en';
}
