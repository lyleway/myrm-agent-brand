/**
 * [INPUT]
 * - 无运行时依赖（node:fs 临时目录）
 *
 * [OUTPUT]
 * - createScratchTree: 按「相对路径 → 内容」建一棵临时目录树，返回根路径与删除函数
 *
 * [POS]
 * 夹具测试的临时目录助手：三个校验脚本的夹具测试共用，让它们读自己造的最小文案而不是真实仓库。
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export function createScratchTree(files: Readonly<Record<string, string>>): { root: string; dispose: () => void } {
  const root = mkdtempSync(join(tmpdir(), 'copy-fixture-'));
  for (const [relPath, content] of Object.entries(files)) {
    const filePath = join(root, relPath);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  }
  return { root, dispose: () => rmSync(root, { recursive: true, force: true }) };
}
