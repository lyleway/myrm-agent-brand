import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  collectSymbolViolations,
  extractAnchors,
  extractIdentifiers,
  isKnownIdentifier,
  mentionsSymbol,
  resolveCodePaths,
  verifyAnchor,
} from './check-docs-symbols';
import { EXTERNAL_SYMBOLS } from './external-symbols';

const FILES = [
  'myrm-agent/myrm-agent-server/app/services/approvals/registry.py',
  'myrm-agent/myrm-agent-server/app/services/agent/wakeup_handler.py',
  'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/agent/plugins/writer.py',
  'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/browser/doctor.py',
  'myrm-agent/myrm-agent-harness/src/myrm_agent_harness/memory/doctor.py',
  'myrm-agent/myrm-agent-frontend/src/components/ChatHistorySections.tsx',
];

const SOURCES: Record<string, string> = {
  [FILES[0]]: 'async def cleanup_expired_approvals(session):\n    return 0\n',
  [FILES[3]]: 'class BrowserDoctor:\n    pass\n',
  [FILES[4]]: 'def run_memory_doctor():\n    pass\n',
  [FILES[5]]: 'export function PinnedSection() { return null; }\n',
};

const readSource = (relPath: string): string => SOURCES[relPath] ?? '';

describe('extractAnchors', () => {
  test.each([
    ['`PinnedSection` in `ChatHistorySections.tsx`', 'PinnedSection', 'ChatHistorySections.tsx'],
    ['`ChatHistorySections.tsx` 的 `PinnedSection`', 'PinnedSection', 'ChatHistorySections.tsx'],
    ['`shell_bleed.py` の `scan_content_for_env_leaks`', 'scan_content_for_env_leaks', 'shell_bleed.py'],
    ['`app/api/turn.py`의 `avg_count`', 'avg_count', 'app/api/turn.py'],
    ['`model_override` (`decompose/orchestrator.py`)', 'model_override', 'decompose/orchestrator.py'],
    ['`goals/trigger.py`（`trigger_goal_stream`）', 'trigger_goal_stream', 'goals/trigger.py'],
    ['`app/services/agent/wakeup_handler.py` `on_async_wakeup`', 'on_async_wakeup', 'app/services/agent/wakeup_handler.py'],
    ['`ApprovalRecord.payload` in `app/database/models/approval.py`', 'ApprovalRecord.payload', 'app/database/models/approval.py'],
    ['`build_env()` of `myrm-agent/harness/.../env_isolation.py`', 'build_env()', 'myrm-agent/harness/.../env_isolation.py'],
  ])('%s', (text, symbol, path) => {
    expect(extractAnchors(text)).toEqual([{ symbol, path }]);
  });

  test.each([
    ['config file is not a code file', '`mcp.json` の `url`'],
    ['list joined by a comma', '`GlobalBrowserPool`, `doctor.py`'],
    ['list joined by a Chinese enumeration mark', '`GlobalBrowserPool` 健康检测、`doctor.py`'],
    ['two code files', '`a.py` in `b.py`'],
    ['two symbols', '`foo` in `bar`'],
    ['table cells', '`_run_once` | `acceptance_verification.py`'],
  ])('ignores %s', (_label, text) => {
    expect(extractAnchors(text)).toEqual([]);
  });

  test('extracts every anchor in a sentence, one per pair', () => {
    const text = '`A` in `a.py`, then `b.ts` 的 `B`';
    expect(extractAnchors(text)).toEqual([
      { symbol: 'A', path: 'a.py' },
      { symbol: 'B', path: 'b.ts' },
    ]);
  });
});

describe('resolveCodePaths', () => {
  test('matches suffixes on path-segment boundaries', () => {
    expect(resolveCodePaths('app/services/approvals/registry.py', FILES)).toEqual([FILES[0]]);
    expect(resolveCodePaths('registry.py', FILES)).toEqual([FILES[0]]);
    expect(resolveCodePaths('gistry.py', FILES)).toEqual([]);
  });

  test('expands `...` over the middle directories', () => {
    expect(resolveCodePaths('myrm-agent/myrm-agent-harness/.../agent/plugins/writer.py', FILES)).toEqual([FILES[2]]);
    expect(resolveCodePaths('myrm-agent/myrm-agent-server/.../writer.py', FILES)).toEqual([]);
  });

  test('a bare file name can resolve to several files', () => {
    expect(resolveCodePaths('doctor.py', FILES)).toEqual([FILES[3], FILES[4]]);
  });
});

describe('mentionsSymbol', () => {
  test('requires whole words, not substrings', () => {
    expect(mentionsSymbol('def record_use(): pass', 'record_use')).toBe(true);
    expect(mentionsSymbol('def record_users(): pass', 'record_use')).toBe(false);
  });

  test('requires every segment of a dotted symbol and ignores a call suffix', () => {
    expect(mentionsSymbol('class ApprovalRecord:\n    payload: dict', 'ApprovalRecord.payload')).toBe(true);
    expect(mentionsSymbol('class ApprovalRecord:\n    body: dict', 'ApprovalRecord.payload')).toBe(false);
    expect(mentionsSymbol('def run(): pass', 'run()')).toBe(true);
  });
});

describe('verifyAnchor', () => {
  test('passes when the symbol is in the resolved file', () => {
    const anchor = { symbol: 'cleanup_expired_approvals', path: 'app/services/approvals/registry.py' };
    expect(verifyAnchor(anchor, FILES, readSource)).toBeNull();
  });

  test('reports a missing file', () => {
    const anchor = { symbol: 'cleanup_expired_approvals', path: 'app/services/approvals/registry_moved.py' };
    expect(verifyAnchor(anchor, FILES, readSource)).toBe('file-not-found');
  });

  test('reports a symbol that is no longer in the file', () => {
    const anchor = { symbol: 'cleanup_old_approvals', path: 'app/services/approvals/registry.py' };
    expect(verifyAnchor(anchor, FILES, readSource)).toBe('symbol-missing');
  });

  test('passes when any file behind an ambiguous name contains the symbol', () => {
    expect(verifyAnchor({ symbol: 'run_memory_doctor', path: 'doctor.py' }, FILES, readSource)).toBeNull();
    expect(verifyAnchor({ symbol: 'run_missing_doctor', path: 'doctor.py' }, FILES, readSource)).toBe('symbol-missing');
  });
});

describe('extractIdentifiers', () => {
  test.each([
    ['multi-word tool name', '用 `file_read_tool` 读取', ['file_read_tool']],
    ['snake_case with a leading underscore', '`_run_once` 是内部函数', ['_run_once']],
    ['UPPER_SNAKE env var', '设置 `MYRM_DATA_DIR`', ['MYRM_DATA_DIR']],
    ['env var with a value keeps the name only', '`MYRM_FOO_BAR=1`', ['MYRM_FOO_BAR']],
    ['CamelCase class', '`FactTrustPolicy` 决定权重', ['FactTrustPolicy']],
    ['camelCase config key', '`allowDirectoryGrants`', ['allowDirectoryGrants']],
    ['call suffix is stripped', '`build_env(x, y)`', ['build_env']],
    ['dotted names are judged segment by segment', '`ApprovalRecord.payload_json`', ['ApprovalRecord', 'payload_json']],
    ['file name contributes its stem', '`fact_trust_contract.py`', ['fact_trust_contract']],
    ['glob keeps the pattern', '`*_tool` 与 `myrm_*`', ['*_tool', 'myrm_*']],
    ['family prefix keeps the trailing underscore', '`myrm_stats_`', ['myrm_stats_']],
  ])('%s', (_label, text, expected) => {
    expect(extractIdentifiers(text)).toEqual(expected);
  });

  test.each([
    ['fenced code block', '```bash\nexport MYRM_DATA_DIR=/x\nfile_read_tool\n```'],
    ['path', '`app/services/agent_runner.py` 与 `src/some_module.ts`'],
    ['url', '`https://example.com/some_path`'],
    ['command with spaces', '`bun run validate:symbols` 与 `git commit_all now`'],
    ['config file without a shaped stem', '`pyproject.toml` / `package.json`'],
    ['kebab-case package', '`my-package-name`'],
    ['single word', '`asyncio` `Settings` `payload`'],
    ['placeholder', '`{chat_id}` `<chat_id>`'],
    ['masked number', '`138****5678`'],
    ['lone wildcard', '`*` `**`'],
    ['plain prose outside code spans', 'file_read_tool and MYRM_DATA_DIR in prose'],
  ])('ignores %s', (_label, text) => {
    expect(extractIdentifiers(text)).toEqual([]);
  });
});

describe('isKnownIdentifier', () => {
  const corpus = new Set(['file_read_tool', 'FactTrustPolicy', 'myrm_stats_total', 'myrm_stats_latency', 'web_search_tool']);

  test('exact names resolve, near misses do not', () => {
    expect(isKnownIdentifier('file_read_tool', corpus)).toBe(true);
    expect(isKnownIdentifier('file_reed_tool', corpus)).toBe(false);
    expect(isKnownIdentifier('FactTrustBadge', corpus)).toBe(false);
  });

  test('a name is not a prefix of another name unless it says so', () => {
    expect(isKnownIdentifier('web_search', corpus)).toBe(false);
    expect(isKnownIdentifier('web_search_', corpus)).toBe(true);
  });

  test('wildcards match whole identifiers', () => {
    expect(isKnownIdentifier('*_tool', corpus)).toBe(true);
    expect(isKnownIdentifier('myrm_stats_*', corpus)).toBe(true);
    expect(isKnownIdentifier('*_gateway', corpus)).toBe(false);
  });

  test('a metric family name resolves through the myrm_ prefix', () => {
    expect(isKnownIdentifier('myrm_stats', corpus)).toBe(true);
    expect(isKnownIdentifier('myrm_unknown', corpus)).toBe(false);
  });
});

describe('EXTERNAL_SYMBOLS', () => {
  test('every entry states why it is not product code', () => {
    for (const [name, reason] of EXTERNAL_SYMBOLS) expect(reason.length, name).toBeGreaterThan(10);
  });
});

// 官网文案与文档页的真实锚点只能在 myrm-agent/ 与本仓库并列时对照代码；没有并列的 myrm-agent/ 时整体跳过。
const monorepo = existsSync(join(import.meta.dir, '..', '..', '..', 'myrm-agent'));

describe.skipIf(!monorepo)('docs and website copy against the product code', () => {
  test('every identifier and code anchor resolves', () => {
    expect(collectSymbolViolations().errors).toEqual([]);
  }, 120_000);
});
