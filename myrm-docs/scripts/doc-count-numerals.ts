/**
 * [INPUT]
 * - none (pure functions)
 *
 * [OUTPUT]
 * - parseCount: 把文案里写出的数量读成整数：阿拉伯数字、英文数词（zero–twenty）、中文数字（零–九十九）；读不出来返回 undefined
 *
 * [POS]
 * check-doc-count-claims.ts 的取数面：文案常把数字拼写出来（「six prefixes」「七类记忆」「六个前缀」），
 * 句式的捕获组可以是这类词；读不出来的由守门报错，不静默当作 0 或 NaN。
 */

const ENGLISH_WORDS: ReadonlyMap<string, number> = new Map(
  [
    ...'zero one two three four five six seven eight nine ten'.split(' '),
    ...'eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' '),
  ].map((word, value): [string, number] => [word, value]),
);

const CHINESE_DIGITS: ReadonlyMap<string, number> = new Map<string, number>([
  ...[...'零一二三四五六七八九'].map((digit, value): [string, number] => [digit, value]),
  ['两', 2],
]);

/** 「十」「十一」「二十」「二十三」与单个数字；不含「百」及以上，文案里的数量不到那个量级。 */
const CHINESE_NUMBER = /^(?:(?<tens>[一二两三四五六七八九])?十(?<ones>[一二三四五六七八九])?|(?<digit>[零一二两三四五六七八九]))$/;

function parseChinese(text: string): number | undefined {
  const groups = CHINESE_NUMBER.exec(text)?.groups;
  if (groups === undefined) return undefined;
  if (groups.digit !== undefined) return CHINESE_DIGITS.get(groups.digit);
  const tens = groups.tens === undefined ? 1 : CHINESE_DIGITS.get(groups.tens);
  const ones = groups.ones === undefined ? 0 : CHINESE_DIGITS.get(groups.ones);
  return tens === undefined || ones === undefined ? undefined : tens * 10 + ones;
}

export function parseCount(text: string): number | undefined {
  const word = text.trim();
  if (/^\d+$/.test(word)) return Number(word);
  return ENGLISH_WORDS.get(word.toLowerCase()) ?? parseChinese(word);
}
