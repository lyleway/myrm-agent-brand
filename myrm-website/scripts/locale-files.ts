/**
 * [INPUT]
 * - src/i18n/config.ts::locales (POS: locale 配置单一入口)
 * - locales/{zh,en}.json
 *
 * [OUTPUT]
 * - ROOT, LOCALES, loadMarketing, loadCloud, loadNotFound（可选 root，默认官网根）, getAt, assertKey
 *
 * [POS]
 * locale JSON 的读取与点路径断言；validate-marketing-locales.ts 与 cloud-pricing-contract.ts 共用。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { locales } from '../src/i18n/config';

export const ROOT = join(import.meta.dir, '..');
export const LOCALES = locales;

type Locale = (typeof LOCALES)[number];
type LocaleSection = 'marketing' | 'cloud' | 'notFound';

function loadSection(locale: Locale, section: LocaleSection, root: string): Record<string, unknown> {
  const raw = readFileSync(join(root, 'locales', `${locale}.json`), 'utf8');
  return (JSON.parse(raw) as Record<LocaleSection, Record<string, unknown>>)[section];
}

export function loadMarketing(locale: Locale, root: string = ROOT): Record<string, unknown> {
  return loadSection(locale, 'marketing', root);
}

export function loadCloud(locale: Locale, root: string = ROOT): Record<string, unknown> {
  return loadSection(locale, 'cloud', root);
}

export function loadNotFound(locale: Locale, root: string = ROOT): Record<string, unknown> {
  return loadSection(locale, 'notFound', root);
}

export function getAt(obj: Record<string, unknown>, path: string): unknown {
  let cur: unknown = obj;
  for (const part of path.split('.')) {
    if (cur === null || typeof cur !== 'object' || !(part in (cur as Record<string, unknown>))) {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

export function assertKey(
  locale: string,
  root: Record<string, unknown>,
  namespace: string,
  path: string,
  errors: string[],
): void {
  if (getAt(root, path) === undefined) {
    errors.push(`[${locale}] missing ${namespace}.${path}`);
  }
}
