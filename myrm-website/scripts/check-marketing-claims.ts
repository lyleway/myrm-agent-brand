/**
 * [INPUT]
 * - myrm-website/locales/{zh,en,ko}.json（落地页对比表与轮播磁贴）
 * - myrm-agent / myrm-agent-harness 仓库内的代码锚点（数量型宣称的 SSOT）
 *
 * [OUTPUT]
 * - 校验：官网上的**数量型宣称**必须与代码 SSOT 一致；轮播磁贴不得出现
 *   「100%」这类读起来像统计结论的绝对表述；官网不得出现未交付能力的宣称；ko 页面不得残留中文
 *
 * [POS]
 * 营销数字守门人：把「数量 → 代码锚点 → 期望值」写成注册表，由本脚本逐项断言：
 * ① 锚点里仍能复现期望值（注册表自身不能过期）；② 各语种官网每一处对应数字都与期望值一致，且已登记的句式仍能命中；
 * ③ 轮播没有 100% 磁贴、没有归属拔高措辞；④ 官网不含未交付能力词；⑤ ko 页面没有漏翻的中文。
 * 锚点在 monorepo 布局的 `myrm-agent/` 里：由 brand-check（并列检出公开仓库）与本地发布 preflight（`release:website`）运行。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COUNT_CLAIMS } from './marketing-claim-registry';

const REPO_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');
const WEBSITE_ROOT = join(REPO_ROOT, 'myrm-agent-brand', 'myrm-website');

/** 轮播磁贴不得出现的绝对表述。 */
const FORBIDDEN_STATS = ['100%'];

/**
 * 归属拔高词：把**我方内部对照实验**说成竞品实测的措辞。
 * 例如把自家的对照通道称作「竞品式通道」，读者会误以为对照数据来自竞品。
 */
const MISATTRIBUTED_PHRASES = ['竞品式通道', 'capped channel matched'];

/** 未交付能力词：出现即说明官网把路线图当现货宣传。 */
const UNDELIVERED_WORDS = [
  '外设状态总线', 'Peripheral State Bus', '开放 Vault', '热词', 'YoooClaw', '无损迁移',
  '环回内录', 'mDNS', 'UPnP', '出厂订阅', 'factory-subscribed', '출고 시 구독',
  'Org Marketplace', 'Enterprise Marketplace', '企业级Marketplace', '组织集市',
  // 已从代码中移除的能力：正交双审评审器、发布审计回执
  '正交双审', '正交盲审', 'Dual orthogonal review', 'Reviewer B', '不可篡改审计回执', 'immutable audit receipt', '변조 불가 감사 기록',
  // 已从代码中移除的能力：摄像头视觉输入（语音会话只保留按住说话时的自动截屏）
  'Camera+PTT', 'sees camera', '摄像头+PTT', '能看摄像头', '카메라+PTT', '카메라와 화면',
  // 无生产调用方的能力：已安装技能的供应链重扫与自动隔离、技能 SHA-256 哈希锁
  '技能供应链投毒秒级重扫', 'supply chain malicious package rescan', 'AdvisoryAck', 'SHA-256 Lockfile', 'SHA-256 跨平台哈希锁',
  // 技能导入前只做静态文件扫描，没有 CVE 查询；安全仪表板只有依赖告警、限流、审计日志、审计统计四个页签
  'pre-import CVE', '供应链与 CVE 漏洞', '6 维度实时体检',
];

/**
 * ko 落地域名里只允许出现「品牌专名」里的汉字，其余一律视为漏翻的中文：
 * 韩国访客读到成段的中文工具清单不是排版问题，而是漏翻。
 */
const KO_ALLOWED_CJK = new Set(['雪', '球']);
const CJK_RE = /[\u4e00-\u9fff]+/g;

/** 守卫只读取轮播磁贴的 stat，其余字段保持不透明。 */
interface MarketingLocale {
  marketing?: { highlightsCarousel?: { slides?: Record<string, { stat?: string }> } };
}

function readLocale(loc: string): MarketingLocale {
  return JSON.parse(readFileSync(join(WEBSITE_ROOT, 'locales', `${loc}.json`), 'utf8'));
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

function main(): void {
  const errors: string[] = [];
  const locales: Record<string, MarketingLocale> = { zh: readLocale('zh'), en: readLocale('en'), ko: readLocale('ko') };

  for (const claim of COUNT_CLAIMS) {
    const anchorPath = join(REPO_ROOT, claim.anchor);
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
      const dir = join(REPO_ROOT, claim.anchor);
      const excluded: readonly string[] = claim.dirCount.exclude;
      const entries = readdirSync(dir).filter((e) => !excluded.includes(e));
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
        // 部分语言的轮播磁贴是另写的（内容不同），只有形态匹配时才断言
        if ('slideOnlyIf' in claim && claim.slideOnlyIf && !new RegExp(claim.slideOnlyIf).test(stat)) continue;
        const digits: RegExpMatchArray | null = stat.match(/\d+/);
        if (!digits) continue;
        if (Number(digits[0]) !== claim.expect) {
          errors.push(`[${claim.id}] ${loc} 轮播磁贴 ${claim.slide}.stat = ${stat}，与代码 SSOT ${claim.expect} 不一致`);
        }
      }
    }

    // ②b 三语官网正文里每一处对应数字都必须与期望值一致；已登记的句式至少要命中一处，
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

  // ③ 轮播磁贴不得出现 100%
  for (const [loc, data] of Object.entries(locales)) {
    const slides = data.marketing?.highlightsCarousel?.slides ?? {};
    for (const [key, slide] of Object.entries(slides)) {
      for (const bad of FORBIDDEN_STATS) {
        if (slide.stat === bad) errors.push(`[stat] ${loc} 轮播磁贴 ${key} 的 stat 仍是 ${bad}，请改为机制表述`);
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

  // ⑤ ko 落地不得混入中文（品牌专名除外）——漏翻的中文工具清单会让韩国访客直接读中文
  {
    const koBlob = JSON.stringify(locales.ko);
    for (const m of koBlob.matchAll(CJK_RE)) {
      const bad = [...new Set(m[0])].filter((ch) => !KO_ALLOWED_CJK.has(ch));
      if (bad.length) {
        errors.push(`[i18n] ko 官网出现中文残留「${bad.join('')}」（${m[0]}）——漏翻请补译，品牌专名请加入 KO_ALLOWED_CJK`);
      }
    }
  }

  if (errors.length) {
    console.error(`[error] 营销宣称守门失败，共 ${errors.length} 条:`);
    for (const e of errors) console.error(`  ${e}`);
    process.exit(1);
  }
  console.log(`Marketing claims check OK (${COUNT_CLAIMS.length} count claims, ${FORBIDDEN_STATS.length} forbidden stat, ${MISATTRIBUTED_PHRASES.length} attribution phrases, ${UNDELIVERED_WORDS.length} undelivered words)`);
}

main();
