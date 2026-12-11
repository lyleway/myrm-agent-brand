/**
 * [INPUT]
 * - node:fs, node:os, node:path (POS: 临时目录读写)
 *
 * [OUTPUT]
 * - layout: 在临时目录里搭一个 monorepo 布局，返回布局根目录
 * - removeLayouts: 删掉本进程搭过的全部布局（测试文件在 afterAll 里调用）
 *
 * [POS]
 * 数量门禁各测试文件共用的夹具：键是相对根的路径，值是文件内容。
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const scratch: string[] = [];

/** 在临时目录里搭一个 monorepo 布局：键是相对根的路径。 */
export function layout(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'doc-count-claims-'));
  scratch.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

export function removeLayouts(): void {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
}
