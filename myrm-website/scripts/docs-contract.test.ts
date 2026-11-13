import { describe, expect, test } from 'bun:test';
import {
  DOCS_ZH_URL_PREFIX,
  LOCAL_DEPLOY_DOCS_PATH,
  localizedDocsPath,
  appLocaleToDocsLocale,
} from '../src/lib/docs-contract';
import { getAppUrl, getDocsUrl } from '../src/lib/deploy-mode';

describe('localizedDocsPath', () => {
  test('keeps en paths unchanged', () => {
    expect(localizedDocsPath('/getting-started/quickstart', 'en')).toBe(
      '/getting-started/quickstart',
    );
  });

  test('prefixes zh paths with /zh', () => {
    expect(localizedDocsPath('/getting-started/quickstart', 'zh')).toBe(
      `${DOCS_ZH_URL_PREFIX}/getting-started/quickstart`,
    );
  });
});

describe('appLocaleToDocsLocale', () => {
  test('maps zh app locale to zh docs locale', () => {
    expect(appLocaleToDocsLocale('zh')).toBe('zh');
  });

  test('maps ko app locale to English docs (no ko docs locale)', () => {
    expect(appLocaleToDocsLocale('ko')).toBe('en');
  });

  test('maps ja app locale to ja docs locale', () => {
    expect(appLocaleToDocsLocale('ja')).toBe('ja');
  });

  test('maps other app locales to en', () => {
    expect(appLocaleToDocsLocale('en')).toBe('en');
    expect(appLocaleToDocsLocale('fr')).toBe('en');
  });
});

describe('getDocsUrl locale', () => {
  test('returns en docs path by default', () => {
    expect(getDocsUrl(LOCAL_DEPLOY_DOCS_PATH)).toContain('docs.myrmagent.ai/docs/getting-started/quickstart');
    expect(getDocsUrl(LOCAL_DEPLOY_DOCS_PATH)).not.toContain('/zh/');
  });

  test('prefixes zh locale on docs base URL', () => {
    const url = getDocsUrl(LOCAL_DEPLOY_DOCS_PATH, 'zh');
    expect(url).toContain('docs.myrmagent.ai/docs/zh/getting-started/quickstart');
  });

  test('does not double-prefix zh paths', () => {
    const url = getDocsUrl('/zh/getting-started/quickstart', 'zh');
    expect(url).toContain('/zh/getting-started/quickstart');
    expect(url).not.toContain('/zh/zh/');
  });

  test('prefixes ja locale on docs base URL', () => {
    const url = getDocsUrl(LOCAL_DEPLOY_DOCS_PATH, 'ja');
    expect(url).toContain('docs.myrmagent.ai/docs/ja/getting-started/quickstart');
  });

  test('does not double-prefix ja paths', () => {
    const url = getDocsUrl('/ja/getting-started/quickstart', 'ja');
    expect(url).toContain('/ja/getting-started/quickstart');
    expect(url).not.toContain('/ja/ja/');
  });
});

describe('getAppUrl locale relay', () => {
  test('appends locale query for marketing → app handoff', () => {
    expect(getAppUrl('/auth/login', 'en')).toContain('locale=en');
    expect(getAppUrl('/auth/login', 'zh')).toContain('locale=zh');
    expect(getAppUrl('/auth/login', 'ko')).toContain('locale=ko');
  });

  test('merges locale with existing query params', () => {
    const url = getAppUrl('/auth/login?redirect=%2Fsettings', 'zh');
    expect(url).toContain('redirect=%2Fsettings');
    expect(url).toContain('locale=zh');
  });
});
