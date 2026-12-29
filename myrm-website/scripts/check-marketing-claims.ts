/**
 * [INPUT]
 * - scripts/marketing-claim-registry.ts::COUNT_CLAIMS (POS: 数量型宣称注册表，概念 → 代码锚点 → 期望值)
 * - scripts/copy-gates.ts::appendCopyViolations (POS: 文案门禁的唯一接线表)
 * - myrm-website/locales/{zh,en}.json（落地页对比表与轮播磁贴）
 * - myrm-agent / myrm-agent-harness 仓库内的代码锚点（数量型宣称的 SSOT）
 * - myrm-agent/myrm-agent-frontend/locales/*.json（公开仓库的应用内文案）
 *
 * [OUTPUT]
 * - collectClaimViolations: 全部宣称违规与应用内 locale 文件数（可选 roots，默认 monorepo 布局）；只有直接运行本文件才打印并以非零退出码失败（命令行第一个参数可指定 monorepo 根），被 import 时不执行
 * - MISATTRIBUTED_PHRASES, UNDELIVERED_WORDS: 守门拦截的归属拔高措辞与未交付能力词；夹具测试各取一条植入官网文案
 * - 校验：官网上的**数量型宣称**必须与代码 SSOT 一致；轮播磁贴的 stat 不得是百分比
 *   （读起来就是实测结论）；官网不得出现未交付能力的宣称；
 *   应用内文案不得含未实测百分比、耗时、倍数与绝对准确率宣称
 *
 * [POS]
 * 营销数字守门人：把「数量 → 代码锚点 → 期望值」写成注册表，由本脚本逐项断言：
 * ① 锚点里仍能复现期望值（注册表自身不能过期）；② 中英官网每一处对应数字都与期望值一致，且已登记的句式仍能命中；
 * ③ 轮播没有百分比磁贴、没有归属拔高措辞；④ 官网不含未交付能力词；
 * ⑤ 应用内 locales 没有未实测百分比/耗时/倍数/绝对准确率宣称（官网与文档的同一组门禁随 build 在 validate 脚本里运行）。
 * 锚点在 monorepo 布局的 `myrm-agent/` 里：由 brand-check（并列检出公开仓库）与本地发布 preflight（`release:website`）运行。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendCopyViolations } from './copy-gates';
import { COUNT_CLAIMS } from './marketing-claim-registry';
import { resolveMonorepoRoot } from './monorepo-root';

const BRAND_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

/** 轮播磁贴的 stat 不得是百分比：百分数读起来就是实测结论，磁贴只放计数、规格或机制短语。 */
const STAT_PERCENT = /^\s*\d+(?:\.\d+)?\s?[%％]\+?\s*$/;

/** 守门读取的三处目录。 */
interface ClaimRoots {
  /** 注册表里代码锚点的相对路径从这里起算。 */
  repoRoot: string;
  /** 官网包，`locales/{zh,en}.json` 是被守门的宣称。 */
  websiteRoot: string;
  /** 公开仓库的应用内 locales 目录（前端 locales，每个语种一个 JSON）。 */
  ossLocalesDir: string;
}

/** 默认用当前检出自身的官网目录并自动定位并列 `myrm-agent/`（支持单仓兄弟 worktree）；显式传入根路径时按完整 monorepo 布局解析。 */
function claimRootsFrom(explicitRepoRoot?: string): ClaimRoots {
  if (explicitRepoRoot !== undefined) {
    return {
      repoRoot: explicitRepoRoot,
      websiteRoot: join(explicitRepoRoot, 'myrm-agent-brand', 'myrm-website'),
      ossLocalesDir: join(explicitRepoRoot, 'myrm-agent', 'myrm-agent-frontend', 'locales'),
    };
  }
  const repoRoot = resolveMonorepoRoot(BRAND_ROOT);
  return {
    repoRoot,
    websiteRoot: join(BRAND_ROOT, 'myrm-website'),
    ossLocalesDir: join(repoRoot, 'myrm-agent', 'myrm-agent-frontend', 'locales'),
  };
}

interface ClaimReport {
  errors: string[];
  ossLocaleFileCount: number;
}

/**
 * 归属拔高词：把**我方内部对照实验**说成竞品实测的措辞。
 * 例如把自家的对照通道称作「竞品式通道」，读者会误以为对照数据来自竞品。
 */
export const MISATTRIBUTED_PHRASES = ['竞品式通道', 'capped channel matched'];

/** 未交付能力词：出现即说明官网把路线图当现货宣传。 */
export const UNDELIVERED_WORDS = [
  '外设状态总线', 'Peripheral State Bus', '开放 Vault', '热词', 'YoooClaw', '无损迁移',
  '环回内录', 'mDNS', 'UPnP', '出厂订阅', 'factory-subscribed',
  'Org Marketplace', 'Enterprise Marketplace', '企业级Marketplace', '组织集市',
  // 代码里没有的能力：正交双审评审器、发布审计回执
  '正交双审', '正交盲审', 'Dual orthogonal review', 'Reviewer B', '不可篡改审计回执', 'immutable audit receipt',
  // 代码里没有的保证：安全决策留痕只是会话内的追加列表，没有防篡改机制；迁移引擎遇到已应用迁移的 SHA-256 不一致只写警告日志，不阻断
  'immutable causal accountability', '不可篡改因果追溯', 'SHA-256 tamper-proof', 'SHA-256 防篡改',
  // 代码里没有摄像头视觉输入：语音会话只在按住说话时自动截屏
  'Camera+PTT', 'sees camera', '摄像头+PTT', '能看摄像头',
  // 无生产调用方的能力：已安装技能的供应链重扫与自动隔离、技能 SHA-256 哈希锁
  '技能供应链投毒秒级重扫', 'supply chain malicious package rescan', 'AdvisoryAck', 'SHA-256 Lockfile', 'SHA-256 跨平台哈希锁',
  // 技能导入前只做静态文件扫描，没有 CVE 查询；安全仪表板只有依赖告警、限流、审计日志、审计统计四个页签
  'pre-import CVE', '供应链与 CVE 漏洞', '6 维度实时体检',
];

/** 守卫只读取轮播磁贴的 stat，其余字段保持不透明。 */
interface MarketingLocale {
  marketing?: { highlightsCarousel?: { slides?: Record<string, { stat?: string }> } };
}

function readLocale(websiteRoot: string, loc: string): MarketingLocale {
  return JSON.parse(readFileSync(join(websiteRoot, 'locales', `${loc}.json`), 'utf8'));
}

/** 目录型锚点的正文 = 其中 .py 文件按名排序后的拼接，供 countPattern 对「一个包分多文件」的注册表做结构计数。 */
function readAnchorText(path: string): string {
  if (!statSync(path).isDirectory()) return readFileSync(path, 'utf8');
  return readdirSync(path)
    .filter((name) => name.endsWith('.py'))
    .sort()
    .map((name) => readFileSync(join(path, name), 'utf8'))
    .join('\n');
}

function allMatches(text: string, pattern: RegExp): RegExpMatchArray[] {
  const re = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
  return [...text.matchAll(re)];
}

function countMatches(text: string, pattern: RegExp): number {
  return allMatches(text, pattern).length;
}

/** 官网宣称与代码事实、应用内文案的全部不一致，连同应用内 locale 文件数（摘要行用）。 */
export function collectClaimViolations(roots: ClaimRoots = claimRootsFrom()): ClaimReport {
  const errors: string[] = [];
  const locales: Record<string, MarketingLocale> = {
    zh: readLocale(roots.websiteRoot, 'zh'),
    en: readLocale(roots.websiteRoot, 'en'),
  };

  for (const claim of COUNT_CLAIMS) {
    const anchorPath = join(roots.repoRoot, claim.anchor);
    if (!existsSync(anchorPath)) {
      errors.push(`[${claim.id}] 锚点文件不存在: ${claim.anchor}`);
      continue;
    }
    const anchorText = readAnchorText(anchorPath);

    // ① 锚点仍能复现期望值（注册表自身不能过期）
    if ('literal' in claim && claim.literal) {
      if (!anchorText.includes(claim.literal)) {
        errors.push(`[${claim.id}] 锚点里找不到 ${claim.literal}（期望值 ${claim.expect} 可能已过期）: ${claim.anchor}`);
        continue;
      }
    }
    if ('sumPattern' in claim && claim.sumPattern) {
      const re = new RegExp(claim.sumPattern.source, 'g');
      const total = [...anchorText.matchAll(re)].reduce((acc, m) => acc + Number(m[1]), 0);
      if (total !== claim.expect) {
        errors.push(`[${claim.id}] 锚点求和 ${total} ≠ 期望值 ${claim.expect}: ${claim.anchor}`);
        continue;
      }
    }
    if ('dirCount' in claim && claim.dirCount) {
      const excluded: readonly string[] = claim.dirCount.exclude;
      const entries = readdirSync(anchorPath).filter((e) => !excluded.includes(e));
      if (entries.length !== claim.expect) {
        errors.push(`[${claim.id}] 锚点目录计数 ${entries.length} ≠ 期望值 ${claim.expect}: ${claim.anchor}`);
        continue;
      }
    }
    if ('countPattern' in claim && claim.countPattern) {
      const n = countMatches(anchorText, claim.countPattern);
      if (n !== claim.expect) {
        errors.push(`[${claim.id}] 锚点计数 ${n} ≠ 期望值 ${claim.expect}: ${claim.anchor}`);
        continue;
      }
    }

    // ②a 轮播磁贴 stat 精确匹配（若有声明）
    if ('slide' in claim && claim.slide) {
      for (const [loc, data] of Object.entries(locales)) {
        const slide: { stat?: string } | undefined = data.marketing?.highlightsCarousel?.slides?.[claim.slide];
        if (!slide) continue;
        const stat: string = String(slide.stat ?? '');
        const digits: RegExpMatchArray | null = stat.match(/\d+/);
        if (!digits) continue;
        if (Number(digits[0]) !== claim.expect) {
          errors.push(`[${claim.id}] ${loc} 轮播磁贴 ${claim.slide}.stat = ${stat}，与代码 SSOT ${claim.expect} 不一致`);
        }
      }
    }

    // ②b 中英官网正文里每一处对应数字都必须与期望值一致；已登记的句式至少要命中一处，
    // 否则措辞已变、数字不再受保护（宣称改写时同步注册表，或删掉该正则）
    for (const [loc, patterns] of Object.entries(claim.locales)) {
      const blob = JSON.stringify(locales[loc]);
      for (const pattern of patterns) {
        const found = allMatches(blob, pattern);
        if (found.length === 0) {
          errors.push(`[${claim.id}] ${loc} 官网文案里找不到已登记的句式 ${pattern.source}（措辞改了？请同步注册表）`);
        }
        for (const m of found) {
          const value = Number(m[1]);
          if (value !== claim.expect) {
            errors.push(`[${claim.id}] ${loc} 官网数字 ${value} ≠ 代码 SSOT ${claim.expect}（${pattern.source}）`);
          }
        }
      }
    }
  }

  // ③ 轮播磁贴的 stat 不得是百分比
  for (const [loc, data] of Object.entries(locales)) {
    const slides = data.marketing?.highlightsCarousel?.slides ?? {};
    for (const [key, slide] of Object.entries(slides)) {
      if (STAT_PERCENT.test(String(slide.stat ?? ''))) {
        errors.push(`[stat] ${loc} 轮播磁贴 ${key} 的 stat 是百分比 ${slide.stat}，请改为计数、规格或机制表述`);
      }
    }
  }

  // ③b 官网不得把内部对照实验说成竞品实测
  for (const [loc, data] of Object.entries(locales)) {
    const blob = JSON.stringify(data);
    for (const phrase of MISATTRIBUTED_PHRASES) {
      if (blob.includes(phrase)) errors.push(`[attribution] ${loc} 官网出现归属拔高表述「${phrase}」`);
    }
  }

  // ④ 官网不得出现未交付能力词
  for (const [loc, data] of Object.entries(locales)) {
    const blob = JSON.stringify(data);
    for (const word of UNDELIVERED_WORDS) {
      if (blob.includes(word)) errors.push(`[claim] ${loc} 官网出现未交付能力词「${word}」`);
    }
  }

  // ⑤ 公开仓库的应用内文案与官网、文档同一组未实测宣称门禁
  const ossLocaleFiles = existsSync(roots.ossLocalesDir)
    ? readdirSync(roots.ossLocalesDir).filter((name) => name.endsWith('.json')).sort()
    : [];
  if (ossLocaleFiles.length === 0) errors.push(`[claims] 应用内 locales 不存在或为空: ${roots.ossLocalesDir}`);
  for (const name of ossLocaleFiles) {
    const relPath = `myrm-agent/myrm-agent-frontend/locales/${name}`;
    appendCopyViolations('appLocale', readFileSync(join(roots.ossLocalesDir, name), 'utf8'), relPath, errors);
  }

  return { errors, ossLocaleFileCount: ossLocaleFiles.length };
}

if (import.meta.main) {
  const { errors, ossLocaleFileCount } = collectClaimViolations(claimRootsFrom(process.argv[2]));
  if (errors.length) {
    console.error(`[error] 营销宣称守门失败，共 ${errors.length} 条:`);
    for (const e of errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(
    `Marketing claims check OK (${COUNT_CLAIMS.length} count claims, ${MISATTRIBUTED_PHRASES.length} attribution phrases, ` +
      `${UNDELIVERED_WORDS.length} undelivered words, ${ossLocaleFileCount} app locale files claim-scanned)`,
  );
}
