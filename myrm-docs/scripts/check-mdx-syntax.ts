/**
 * [INPUT]
 * - myrm-docs/docs/**\/*.mdx（全部语言的文档页）
 *
 * [OUTPUT]
 * - CI 校验：每个页面都必须能被 MDX 编译器解析；失败时逐页打印「文件:行:列 原因」
 *
 * [POS]
 * 文档站构建守门人。托管站只要有一个被改动的页面解析失败，整次推送都不会部署，
 * 失败只出现在托管站自己的检查项里，页面会一直停在旧文本。正文里这些写法都会解析失败：
 * - 紧跟数字或 `=` 的小于号（`<5ms`、`<=600`）→ 写成 `&lt;5ms`，或放进行内代码
 * - 尖括号网址（`<http://localhost:3000>`）→ 写成 `[文字](网址)`
 * 启用 GFM 表格与 `$…$` 行内公式两个语法扩展，覆盖页面里实际用到的写法。
 */
import { compile } from '@mdx-js/mdx';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const DOCS_DIR = join(DOCS_ROOT, 'docs');

/** 编译器抛出的解析错误（vfile-message）里本脚本用到的字段。 */
interface MdxParseError extends Error {
  reason: string;
  line?: number;
  column?: number;
}

function collectMdx(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectMdx(full, out);
    else if (entry.endsWith('.mdx')) out.push(full);
  }
  return out;
}

/** 解析通过返回 null，否则返回「行:列 原因」。 */
export async function mdxParseError(source: string): Promise<string | null> {
  try {
    await compile(source, { format: 'mdx', remarkPlugins: [remarkGfm, remarkMath] });
    return null;
  } catch (error) {
    const { line, column, reason } = error as MdxParseError;
    return `${line ?? '?'}:${column ?? '?'} ${reason}`;
  }
}

export async function collectMdxErrors(files: string[] = collectMdx(DOCS_DIR)): Promise<string[]> {
  const errors: string[] = [];
  for (const file of files) {
    const message = await mdxParseError(readFileSync(file, 'utf8'));
    if (message) errors.push(`${relative(DOCS_ROOT, file)}:${message}`);
  }
  return errors;
}

async function main(): Promise<void> {
  const files = collectMdx(DOCS_DIR);
  const errors = await collectMdxErrors(files);
  if (errors.length > 0) {
    console.error(`[error] ${errors.length} 个页面无法被 MDX 解析，托管站不会部署它们:`);
    for (const message of errors) console.error(`  ${message}`);
    process.exit(1);
  }
  console.log(`MDX syntax OK (${files.length} pages)`);
}

if (import.meta.main) await main();
