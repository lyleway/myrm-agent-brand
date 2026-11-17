import { describe, expect, test } from 'bun:test';
import { appendTestCountViolations } from './test-count-claims';

function violations(content: string): string[] {
  const errors: string[] = [];
  appendTestCountViolations(content, 'sample', errors);
  return errors;
}

const MESSAGE = 'keep only the aggregate "tests in this area" figures';

// Tallies without a counter word or a test noun after the number ("READ x3 + LIVE x1", "x3 runs") are
// outside what a pattern can tell from product wording; review catches them.
describe('per-feature test counts', () => {
  test.each([
    ['an English count with a bold number', '**300+** credential and secrets security tests'],
    ['an English count with comma digits', '5,000+ desktop Rust tests plus frontend tests'],
    ['an English count after several descriptive words', '920 learning visualization full-chain tests verified'],
    [
      'an English count before a long joined feature list',
      '10864 orchestration+security+recovery+UI+multiplexer+consensus+protocol+budget+workflow tests passed 0 failed',
    ],
    ['an English count before pytest', '300+ policy pytest'],
    ['a bold English count before pytest', '**300+** policy pytest'],
    ['an English count before vitest', '12 vitest and 3 live checks'],
    ['a Chinese count word before the test noun', '5200+项测试验证。'],
    ['a Chinese count with a space before the counter', '44+ 项 WFEL 测试验证'],
    ['a Chinese regression count', '606+ 项 vault 闭环专项回归'],
    ['a Chinese count word before pytest', '44 项 pytest 全部通过'],
    ['a bare Chinese count before a test noun', '5200+ 安全测试验证'],
    ['a bare Chinese count after a Latin word', '120 WFEL 测试'],
    ['a bare Chinese count with comma digits', '1,200+ 端到端测试'],
    ['a bold bare Chinese count', '**800+** 语音测试'],
    ['a Chinese test noun before the count', '语音与后台任务测试 700+ 项'],
    ['an E2E tally', 'Chrome E2E 7/7 (2026-08)'],
    ['a passing tally', 'Goal Chrome E2E 2/2 green'],
    ['a Chinese passing tally', '2/2 通过'],
    ['an E2E count without a total', '3 Chrome E2E Aug 2026'],
    ['an E2E count glued to a plus sign', '12+Chrome E2E PASS 2026-08-07'],
    ['a Chinese E2E count', '4 条 Chrome E2E 全通过'],
    ['a live E2E scenario count', 'verified via live Chrome E2E 6 scenarios'],
    ['a Chinese E2E scenario count', 'E2E 6 大场景'],
    ['a unit and integration tally', '26 unit + integration + real Chrome E2E all green'],
    ['a vitest count', 'vitest 12 + Chrome E2E PASS'],
  ])('flags %s', (_name, content) => {
    expect(violations(content)).toHaveLength(1);
  });

  test.each([
    ['the English aggregate', '**6,300+ tests in this area** (server + harness, measured 2026-10-21)'],
    ['the Chinese aggregate', '**本项相关测试 6,300+ 项**（server + harness，2026-10-21 实测口径）'],
    ['an E2E pass marker with a date', '**Chrome E2E PASS Aug 2026**'],
    ['a Chinese E2E pass marker with a date', 'Chrome E2E 通过（2026-08）'],
    ['a port in front of E2E', 'Real Chrome 9333 E2E verified'],
    ['a host port before E2E', 'live :8080 E2E PASS'],
    ['a scenario count of a product feature', 'writes and re-reads 20 scenarios across 10 memory types'],
    ['an integration count', '27 integrations (9 categories)'],
    ['a channel count', '26 messaging channels share one session'],
    ['a seven-dimension assertion engine', '7 维断言（工具 / 状态 / 沙箱与任务原生测试 / 语义 LLM 判官）'],
    ['a number of dimensions joined to tests by a conjunction', 'PR 4 大维度与测试证据校验'],
    ['a size with a unit glued to the number', '如 200KB JSON 响应、50K 行测试日志'],
    ['a table row whose cells only mention pytest', '| 10 个 Bash 命令专用压缩器 | Shell 输出 | git/pytest |'],
    [
      'a sentence that mentions smoke tests far from the number',
      'Authenticode RFC 3161 timestamping + automated OTA signature cross-validation + unpack runtime smoke tests, signed releases',
    ],
  ])('keeps %s', (_name, content) => {
    expect(violations(content)).toEqual([]);
  });

  test('names the matched text and every line that carries a count', () => {
    const content = 'plain\n5200+项测试验证。\nplain\n920 learning visualization full-chain tests verified\n';
    expect(violations(content)).toEqual([
      `Per-feature test count "5200+项测试" in sample:2; ${MESSAGE}`,
      `Per-feature test count "920 learning visualization full-chain tests" in sample:4; ${MESSAGE}`,
    ]);
  });

  test('reports one error per line however many counts it holds', () => {
    expect(violations('Chrome E2E 5/5 and 300+ security tests and 12 项测试')).toHaveLength(1);
  });

  // Every quantifier is bounded, so a hostile line cannot stall the build.
  test.each([
    ['comma digits', `1${',1'.repeat(100_000)}`],
    ['spaces after E2E', `Chrome E2E${' '.repeat(200_000)}`],
    ['joined tokens after a number', `1 ${'a+'.repeat(100_000)}`],
    ['counter words', `1${'项'.repeat(100_000)}`],
    ['Chinese characters after a number', `1 ${'测'.repeat(100_000)}`],
    ['conjunctions after a number', `1 ${'与'.repeat(100_000)}`],
  ])('stays fast on a hostile line of %s', (_name, line) => {
    const started = performance.now();
    violations(line);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
