import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  collectSymbolViolations,
  extractAnchors,
  mentionsSymbol,
  resolveCodePaths,
  verifyAnchor,
} from './check-docs-symbols';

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

// 官网文案与文档页的真实锚点只能在 myrm-agent/ 与本仓库并列时对照代码；没有并列的 myrm-agent/ 时整体跳过。
const monorepo = existsSync(join(import.meta.dir, '..', '..', '..', 'myrm-agent'));

describe.skipIf(!monorepo)('docs and website copy against the product code', () => {
  test('every named symbol and code anchor resolves', () => {
    expect(collectSymbolViolations().errors).toEqual([]);
  }, 120_000);
});
