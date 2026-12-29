/**
 * [INPUT]
 * - brandRoot: 本仓库检出根目录（monorepo 内 `myrm-agent-brand/`、独立克隆或兄弟 worktree 均可）
 * - process.env.MYRM_MONOREPO_ROOT（可选覆盖：指向含并列仓的根目录）
 * - brandRoot/.git 与 worktree commondir（可选：兄弟 worktree 自动追溯主检出所在的 monorepo 根）
 *
 * [OUTPUT]
 * - resolveGitCommonDir: 纯文件读取检出根的共享 git common dir（无子进程开销）
 * - resolveMonorepoRoot: 解析含并列仓（默认 `myrm-agent`）的根目录，支持 monorepo、CI 并列检出与单仓兄弟 worktree
 *
 * [POS]
 * 品牌仓跨仓校验脚本共用的 monorepo 根目录解析器：让 `validate:claims`、`validate:count-claims`、
 * `validate:symbols`、`validate:product-links` 与云定价对账在单仓兄弟 worktree 下也能定位并列的
 * `myrm-agent/` / `myrm-control-plane/`，找不到时兜底返回检出父目录由调用方 fail-closed 报错。
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

/** 从检出根的 `.git`（目录或 `gitdir:` 文件）与可选 `commondir` 推出共享 git common dir。 */
export function resolveGitCommonDir(checkoutRoot: string): string | null {
  const dotGit = join(checkoutRoot, '.git');
  if (!existsSync(dotGit)) return null;

  let gitDir: string;
  if (statSync(dotGit).isDirectory()) {
    gitDir = dotGit;
  } else {
    const match = readFileSync(dotGit, 'utf8').match(/^gitdir:\s*(.+)$/m);
    if (!match?.[1]) return null;
    gitDir = resolve(checkoutRoot, match[1].trim());
  }

  const commonDirFile = join(gitDir, 'commondir');
  if (existsSync(commonDirFile)) {
    const rel = readFileSync(commonDirFile, 'utf8').trim();
    if (rel) return resolve(gitDir, rel);
  }
  return gitDir;
}

/**
 * 解析并列仓（默认 `myrm-agent`）所在的根目录。
 * 顺序：显式环境变量 `MYRM_MONOREPO_ROOT` → `brandRoot/..` → 通过 `.git` common-dir 追溯的主检出父目录 → 兜底 `brandRoot/..`。
 */
export function resolveMonorepoRoot(
  brandRoot: string,
  siblingDir: string = 'myrm-agent',
  envOverride: string | undefined = process.env.MYRM_MONOREPO_ROOT,
): string {
  const trimmedEnv = envOverride?.trim();
  if (trimmedEnv) return resolve(trimmedEnv);

  const directParent = resolve(brandRoot, '..');
  if (existsSync(join(directParent, siblingDir))) return directParent;

  const commonDir = resolveGitCommonDir(brandRoot);
  if (commonDir) {
    const candidates: string[] = [];
    // Submodule worktree / checkout: <monorepo>/.git/modules/<submodule>
    if (basename(dirname(commonDir)) === 'modules' && basename(dirname(dirname(commonDir))) === '.git') {
      candidates.push(dirname(dirname(dirname(commonDir))));
    }
    // Standalone clone worktree: <parent>/<brand-clone>/.git
    if (basename(commonDir) === '.git') {
      candidates.push(dirname(dirname(commonDir)));
    }
    for (const candidate of candidates) {
      if (existsSync(join(candidate, siblingDir))) return candidate;
    }
  }

  return directParent;
}
