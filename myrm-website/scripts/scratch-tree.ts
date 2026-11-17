/**
 * [INPUT]
 * - 无运行时依赖（node:fs 临时目录）
 *
 * [OUTPUT]
 * - withScratchTree: 按「相对路径 → 内容」建一棵临时目录树，在它的根路径上同步运行回调并返回结果；回调返回或抛错后都删除该树
 *
 * [POS]
 * 夹具测试的临时目录助手：三个校验脚本的夹具测试与命令行契约测试共用，让它们读自己造的最小文案而不是真实仓库；校验脚本同步收集违规、命令行测试同步等子进程退出，树只需活到回调返回。
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export function withScratchTree<T>(files: Readonly<Record<string, string>>, use: (root: string) => T): T {
  const root = mkdtempSync(join(tmpdir(), 'copy-fixture-'));
  try {
    for (const [relPath, content] of Object.entries(files)) {
      const filePath = join(root, relPath);
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, content);
    }
    return use(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
