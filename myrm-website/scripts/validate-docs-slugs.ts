/**
 * [INPUT]
 * - src/lib/docs-contract.ts::MARKETING_DOC_PATHS, DOCS_LOCALES, localizedDocsPath (POS: 营销站 → Mintlify slug 契约)
 * - src/lib/deploy-paths.ts::getMobileHubDocsUrl (POS: Tauri / Local WebUI 部署路径单一来源)
 * - scripts/copy-gates.ts::appendCopyViolations (POS: 文案门禁的唯一接线表)
 * - myrm-docs/docs.json, myrm-docs/docs 下全部 .mdx
 *
 * [OUTPUT]
 * - collectDocsViolations: 一个 Mintlify 项目的全部文档契约违规与摘要行用的页数（可选 docsRoot，默认本仓 myrm-docs）；只有直接运行本文件才打印并以非零退出码失败（命令行第一个参数可指定 docsRoot），被 import 时不执行
 * - CI 校验：营销外链 slug 存在、MDX 文件存在、磁盘 MDX 无 orphan、禁止 legacy 域名、已撤回宣称（数字与代码里不存在的能力）、未实测百分比 / 耗时 / 倍数 / 绝对宣称、无具名的竞品断言、竞品对比页的括号内路线图条目号、zh 关键页英文句门禁
 *
 * [POS]
 * 营销站与 Mintlify 文档导航一致性校验脚本；`bun run build` 前自动执行。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOCS_LOCALES,
  localizedDocsPath,
  MARKETING_DOC_PATHS,
} from '../src/lib/docs-contract';
import { getMobileHubDocsUrl } from '../src/lib/deploy-paths';
import { appendCopyViolations } from './copy-gates';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const WEBSITE_ROOT = join(SCRIPT_DIR, '..');
const BRAND_ROOT = join(WEBSITE_ROOT, '..');
const DOCS_ROOT = join(BRAND_ROOT, 'myrm-docs');

const DOCS_SCAN_EXTENSIONS = new Set(['.json', '.mdx', '.md']);

type NavTab = { groups?: Array<{ pages?: string[] }> };
type DocsJson = {
  navigation?: {
    tabs?: NavTab[];
    languages?: Array<{ language?: string; tabs?: NavTab[] }>;
  };
};

function collectPagesFromTabs(tabs: NavTab[] | undefined, pages: Set<string>): void {
  for (const tab of tabs ?? []) {
    for (const group of tab.groups ?? []) {
      for (const page of group.pages ?? []) {
        pages.add(page);
      }
    }
  }
}

function collectMintlifyPages(doc: DocsJson): Set<string> {
  const pages = new Set<string>();
  if (doc.navigation?.languages?.length) {
    for (const lang of doc.navigation.languages) {
      collectPagesFromTabs(lang.tabs, pages);
    }
    return pages;
  }
  collectPagesFromTabs(doc.navigation?.tabs, pages);
  return pages;
}

/** Mintlify page id `docs/a/b` → public path `/a/b`. */
function mintlifyPageToUrlPath(pageId: string): string {
  if (!pageId.startsWith('docs/')) {
    throw new Error(`Unexpected Mintlify page id (expected docs/...): ${pageId}`);
  }
  return `/${pageId.slice('docs/'.length)}`;
}

function collectMdxPageIds(docsRoot: string): Set<string> {
  const docsDir = join(docsRoot, 'docs');
  const pageIds = new Set<string>();

  function walk(dir: string): void {
    for (const entry of readdirSync(dir)) {
      const fullPath = join(dir, entry);
      if (statSync(fullPath).isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.endsWith('.mdx')) {
        continue;
      }
      const rel = relative(docsDir, fullPath).replace(/\.mdx$/, '').replace(/\\/g, '/');
      pageIds.add(`docs/${rel}`);
    }
  }

  walk(docsDir);
  return pageIds;
}

function collectDocsTextFiles(docsRoot: string): string[] {
  const files: string[] = [];

  function walk(dir: string): void {
    for (const entry of readdirSync(dir)) {
      const fullPath = join(dir, entry);
      if (statSync(fullPath).isDirectory()) {
        walk(fullPath);
        continue;
      }
      const ext = entry.includes('.') ? entry.slice(entry.lastIndexOf('.')) : '';
      if (DOCS_SCAN_EXTENSIONS.has(ext)) {
        files.push(fullPath);
      }
    }
  }

  walk(docsRoot);
  return files;
}

/** Zero-tolerance English prose gate for critical localized marketing MDX. */
const ZH_ENGLISH_SENTENCE =
  /\b(the|is|are|was|were|with|for|and|users|when|while|if you|this |that |from |offers|provides|implements|beyond |based on|myrm's|hermes'|don't|doesn't|can't|won't|honest scope|honest limits|what you get|key architectural|leader-worker|instant reply|visual agent|what mavis|migration wins)\b/i;

/** Pages that must hold no English prose, as paths relative to `docs/` (the form the scan compares against). */
const ZH_CONTENT_ZERO_TOLERANCE = new Set([
  'zh/getting-started/competitor-comparison.mdx',
]);

function scanLocalizedEnglishProse(
  docsRoot: string,
  localeDir: string,
  zeroTolerance: Set<string>,
  englishPattern: RegExp,
  label: string,
  errors: string[],
): void {
  const localizedDir = join(docsRoot, 'docs', localeDir);
  if (!existsSync(localizedDir)) {
    return;
  }

  function walk(dir: string): void {
    for (const entry of readdirSync(dir)) {
      const fullPath = join(dir, entry);
      if (statSync(fullPath).isDirectory()) {
        walk(fullPath);
        continue;
      }
      if (!entry.endsWith('.mdx')) {
        continue;
      }
      const rel = relative(join(docsRoot, 'docs'), fullPath).replace(/\\/g, '/');
      if (!zeroTolerance.has(rel)) {
        continue;
      }
      const lines = readFileSync(fullPath, 'utf8').split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i] ?? '';
        const trimmed = line.trim();
        if (
          !trimmed ||
          trimmed.startsWith('|') ||
          trimmed.startsWith('---') ||
          trimmed.startsWith(':::') ||
          trimmed.startsWith('title:') ||
          trimmed.startsWith('description:') ||
          trimmed.startsWith('#') ||
          trimmed.startsWith('```')
        ) {
          continue;
        }
        const alpha = [...line].filter((c) => /[A-Za-z]/.test(c)).length;
        if (alpha < 12) {
          continue;
        }
        if (englishPattern.test(line)) {
          errors.push(`${label} English prose in ${rel}:${i + 1}: ${trimmed.slice(0, 80)}`);
        }
      }
    }
  }

  walk(localizedDir);
}

function scanZhEnglishProse(docsRoot: string, errors: string[]): void {
  scanLocalizedEnglishProse(
    docsRoot,
    'zh',
    ZH_CONTENT_ZERO_TOLERANCE,
    ZH_ENGLISH_SENTENCE,
    'Zh',
    errors,
  );
}

function scanForbiddenContent(docsRoot: string, errors: string[]): void {
  const files = [
    join(docsRoot, 'docs.json'),
    ...collectDocsTextFiles(join(docsRoot, 'docs')),
  ];
  for (const filePath of files) {
    if (!existsSync(filePath)) {
      continue;
    }
    const relPath = `myrm-docs/${relative(docsRoot, filePath).replace(/\\/g, '/')}`;
    appendCopyViolations('docs', readFileSync(filePath, 'utf8'), relPath, errors);
  }
}

/**
 * Standard slugification mirroring Mintlify / GitHub-slugger heading id generator.
 */
function slugifyHeading(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5\s-]/g, '')
    .trim()
    .replace(/[-\s]+/g, '-');
}

function scanMobileHubHeadingAnchors(docsRoot: string, errors: string[]): void {
  for (const locale of DOCS_LOCALES) {
    const expectedUrl = getMobileHubDocsUrl(locale);
    const hashIndex = expectedUrl.indexOf('#');
    if (hashIndex === -1) {
      errors.push(`getMobileHubDocsUrl(${locale}) is missing an anchor hash: ${expectedUrl}`);
      continue;
    }
    const expectedHash = expectedUrl.slice(hashIndex + 1);

    const relPath =
      locale === 'en'
        ? 'docs/getting-started/desktop-app.mdx'
        : `docs/${locale}/getting-started/desktop-app.mdx`;
    const fullPath = join(docsRoot, relPath);
    if (!existsSync(fullPath)) {
      errors.push(`Mobile hub target doc not found: ${relPath}`);
      continue;
    }

    const content = readFileSync(fullPath, 'utf8');
    const headingMatch = content.match(/^##\s+(.*Mobile Hub.*)$/m);
    if (!headingMatch || !headingMatch[1]) {
      errors.push(`No "## ...Mobile Hub..." section heading found in ${relPath}`);
      continue;
    }

    const rawHeading = headingMatch[1].trim();
    const generatedSlug = slugifyHeading(rawHeading);
    if (generatedSlug !== decodeURIComponent(expectedHash).toLowerCase()) {
      errors.push(
        `Anchor mismatch in ${relPath}: heading "${rawHeading}" generates slug "${generatedSlug}", but getMobileHubDocsUrl(${locale}) expects "${expectedHash}"`,
      );
    }
  }
}

interface DocsReport {
  errors: string[];
  mintlifyPageCount: number;
  mdxFileCount: number;
}

/** Every violation of the docs contract in the Mintlify project at `docsRoot`, plus the page counts the summary prints. */
export function collectDocsViolations(docsRoot: string = DOCS_ROOT): DocsReport {
  const doc = JSON.parse(readFileSync(join(docsRoot, 'docs.json'), 'utf8')) as DocsJson;
  const mintlifyPages = collectMintlifyPages(doc);
  const urlPathToPageId = new Map<string, string>();
  for (const pageId of mintlifyPages) {
    urlPathToPageId.set(mintlifyPageToUrlPath(pageId), pageId);
  }

  const errors: string[] = [];

  const docsLanguages = (doc.navigation?.languages ?? []).map((lang) => lang.language);
  if (docsLanguages.join() !== DOCS_LOCALES.join()) {
    errors.push(
      `docs.json navigation.languages must be exactly ${DOCS_LOCALES.join(', ')} (found ${docsLanguages.join(', ') || 'none'}); the docs ship only en and zh`,
    );
  }

  for (const locale of DOCS_LOCALES) {
    for (const marketingPath of MARKETING_DOC_PATHS) {
      const urlPath = localizedDocsPath(marketingPath, locale);
      const pageId = urlPathToPageId.get(urlPath);
      if (!pageId) {
        errors.push(
          `Marketing path ${urlPath} (${locale}) is not listed in myrm-docs/docs.json`,
        );
        continue;
      }
      const mdxPath = join(docsRoot, `${pageId}.mdx`);
      if (!existsSync(mdxPath)) {
        errors.push(`Missing MDX file for ${pageId}: ${mdxPath}`);
      }
    }
  }

  const diskPageIds = collectMdxPageIds(docsRoot);
  for (const pageId of diskPageIds) {
    if (!mintlifyPages.has(pageId)) {
      errors.push(`Orphan MDX (on disk but not in docs.json navigation): ${pageId}`);
    }
  }

  scanForbiddenContent(docsRoot, errors);
  scanZhEnglishProse(docsRoot, errors);
  scanMobileHubHeadingAnchors(docsRoot, errors);

  return { errors, mintlifyPageCount: mintlifyPages.size, mdxFileCount: diskPageIds.size };
}

if (import.meta.main) {
  const { errors, mintlifyPageCount, mdxFileCount } = collectDocsViolations(process.argv[2]);
  if (errors.length > 0) {
    console.error('Docs slug contract validation failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }

  console.log(
    `Docs slug contract OK (${MARKETING_DOC_PATHS.length} marketing paths × ${DOCS_LOCALES.length} locales, ${mintlifyPageCount} Mintlify pages, ${mdxFileCount} MDX files)`,
  );
}
