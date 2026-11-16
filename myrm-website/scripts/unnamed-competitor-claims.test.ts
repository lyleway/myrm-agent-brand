import { describe, expect, test } from 'bun:test';
import {
  UNNAMED_COMPETITOR_ALLOWANCES,
  appendUnnamedCompetitorViolations,
  findRawUnnamedCompetitorClaims,
  findUnnamedCompetitorClaims,
} from './unnamed-competitor-claims';

function violations(content: string, relPath = 'sample'): string {
  const errors: string[] = [];
  appendUnnamedCompetitorViolations(content, relPath, errors);
  return errors.join('\n');
}

describe('unnamed competitor claims', () => {
  test.each([
    // An unnamed competitor as the subject of a claim.
    'Competitors only ship a CLI',
    "Competitors' tools lock you into one vendor",
    'competitors restart cold on every run',
    'Unlike competitors, Myrm keeps every session',
    'Myrm beats most competitors on setup time',
    'No competitor offers a rollback you can rewind',
    'Every competitor treats memory as a black box',
    'Competing agents hide their memory',
    'A list of common competitor pain points',
    // A generic contrast subject.
    'Most agents restart cold every run',
    'Many assistants cannot undo a file write',
    'Some frameworks skip the approval step',
    'Typical agents show a raw traceback',
    'Other tools leave you with a log file',
    'Traditional approaches lock you into one vendor',
    'It replaces conventional workflows built by hand',
    'In traditional frameworks you wire this by hand',
    'Unlike most agents, Myrm keeps the history',
    'This works because most agents rely on a single prompt',
    'Centralized commercial vendors hold your data',
    // Exclusivity and superlatives.
    'Myrm is the only agent that rewinds files',
    'the only tool that keeps both copies',
    'an industry-first sandbox',
    'unrivaled memory transparency',
    'no other agent does this',
    'nobody else ships a checkpoint tree',
    'the Myrm-exclusive snapshot engine',
    'This is the most transparent billing panel in the AI agent market',
    'the deepest privacy protection of any AI agent platform',
    "Myrm's memory system is the most complete implementation of the paradigm",
    'Unlike naive systems that evict the previous image, Myrm keeps a buffer',
    'Retrieving outdated information causes naive agents to fail repeatedly',
    // Chinese.
    '竞品都只做对话框',
    '在竞品中，用户往往需要手动复制结果',
    '相比竞品，Myrm 更省心',
    '多数 Agent 不支持回滚',
    '传统方案需要手工拼接',
    '长周期任务会丢失上下文。其他工具需要手动 recap 或昂贵的全量历史搜索。',
    '其它产品都不支持回滚',
    '业界唯一支持文件回滚',
    '这是 AI Agent 市场中最透明的计费面板',
    '具备 57+ 种检测能力 — 市场上隐私保护最深的 AI Agent 平台',
    '会导致朴素 Agent 盲目使用失效上下文并反复失败',
    '独家快照引擎',
    // Korean.
    '경쟁사는 되돌리기를 지원하지 않습니다',
    '타사는 대화만 저장합니다',
    '대부분의 에이전트는 되돌릴 수 없습니다',
    '업계 최초 파일 되돌리기',
    '업계에서 가장 투명한 청구 패널입니다',
    // Japanese.
    '競合は巻き戻しに対応していません',
    '多くのエージェントは取り消せません',
    '従来のツールでは手作業が必要です',
    '業界初のファイル巻き戻し',
    'これは AI Agent 市場で最も透明な課金パネルです',
  ])('flags "%s"', (content) => {
    expect(violations(content)).toContain('Unnamed competitor claim');
  });

  test.each([
    // A named product is a comparison with a source, not an unnamed claim.
    'Hermes has no GUI; its desktop app is a separate project',
    'OpenClaw ships a managed browser profile',
    // Words that merely appear in headings, links and neutral prose.
    '## Competitor Comparison',
    'See [Competitor Comparison](/getting-started/competitor-comparison) for the sources',
    'Typical use: a daily briefing',
    'Typical Workflows',
    'Traditional Chinese (zh-TW) is supported',
    'Monitor competitors on a schedule',
    "scraping the competitors' pricing pages every morning",
    // A competitor-research task is the user's own work, not a claim about competitors.
    '如果竞品调研任务失败，你会收到告警',
    '3 家竞品中的 2 家数据已抓取',
    '競合の価格を毎朝まとめます',
    // 其他 + Agent names peer sub-agents and migration sources, and 其他 inside a clause is a plain determiner.
    '其它 Agent 不受影响',
    '避免误委派给其他 Agent 或误注入 wiki 引用',
    '正在从其他 Agent 迁移？',
    '放在其他工具技能目录里的技能不会被它动',
    '用 OpenAI 线上协议承载其他厂商的模型',
    // Myrm's own mechanism, worded without a contrast.
    'Every write is snapshotted before it happens',
    '每次写入前都会先做快照',
  ])('keeps "%s"', (content) => {
    expect(violations(content)).toBe('');
  });

  test('markdown fences hold sample output and are skipped, locale JSON has no fences', () => {
    const doc = 'intro\n```\nMost agents restart cold\n```\nCompetitors only ship a CLI.\n';
    expect(violations(doc, 'guide.mdx')).toContain('guide.mdx:5');
    expect(violations('```\nMost agents restart cold\n```\n', 'guide.mdx')).toBe('');
    expect(violations('```\nMost agents restart cold\n```\n', 'en.json')).toContain('en.json:2');
  });

  test('reports the line of the claim, the matched text and where to register a denial', () => {
    const message = violations('intro\nCompetitors only ship a CLI\n');
    expect(message).toContain('sample:2');
    expect(message).toContain('Competitors only');
    expect(message).toContain('UNNAMED_COMPETITOR_ALLOWANCES');
  });

  test('counts each claim once and keeps separate claims separate', () => {
    expect(findUnnamedCompetitorClaims('Most agents never lock you in')).toHaveLength(1);
    expect(findUnnamedCompetitorClaims('Competitors only ship a CLI, and no other agent rewinds files')).toHaveLength(2);
  });

  test('every registered allowance is a real claim shape, excuses itself and names its reason', () => {
    const seen = new Set<string>();
    for (const { snippet, reason } of UNNAMED_COMPETITOR_ALLOWANCES) {
      expect(reason.length).toBeGreaterThan(10);
      expect(seen.has(snippet)).toBe(false);
      seen.add(snippet);
      expect(findRawUnnamedCompetitorClaims(snippet).length).toBeGreaterThan(0);
      expect(violations(`prefix ${snippet} suffix`)).toBe('');
    }
  });

  test('an allowance only excuses its own sentence', () => {
    const line = 'not proof that the competitor lacks it, and competitors only ship a CLI';
    expect(findUnnamedCompetitorClaims(line).map((claim) => claim.text)).toEqual(['competitors only']);
  });
});
