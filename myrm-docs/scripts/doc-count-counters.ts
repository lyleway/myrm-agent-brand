/**
 * [INPUT]
 * - node:fs（读取并列检出的 myrm-agent/ 里的代码锚点）
 *
 * [OUTPUT]
 * - CodeCounter: 「代码里有几个」的取法（源文件文本里按条目计数、目录下多个源文件里按条目累计、JSON 清单里按条目计数、目录里的文件数、若干清单的并集、两个取法之差、若干取法之积）
 * - countCode: 按取法对代码锚点计数；锚点缺失或形状变了就抛错，不返回猜测值
 * - globalCopy: 带 `g` 标志的正则副本（matchAll 要求），不改动调用方的正则
 * - blockAfter: 取起始行之后、缩进回到起始行同级之前的文本，把计数限定在一个字典、列表或枚举内
 *
 * [POS]
 * check-doc-count-claims.ts 的计数面：取法在这里实现一次，注册表只引用取法，不重复写读文件的逻辑。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** 在源文件文本里数条目：`block` 圈定范围（缺省为整个文件），`entry` 逐个匹配（`g` 标志可省）。 */
export interface TextCounter {
  kind: 'text';
  /** 相对 monorepo 根的文件路径。 */
  file: string;
  /** 起始行的匹配式（按行测试）；只数这一行之后、缩进回到同级之前的内容。 */
  block?: RegExp;
  entry: RegExp;
}

/**
 * 数 JSON 清单的条目：`path` 是一个数组文件，或是装着多个数组文件的目录。
 * `exclude` 排除任一字段取给定值的条目；`distinct` 改数某字段的去重个数。
 */
export interface JsonCounter {
  kind: 'json';
  path: string;
  distinct?: string;
  exclude?: Readonly<Record<string, string | boolean>>;
}

/**
 * 两个取法之差：总数减去其中不算的部分。宣称的数字是「全部 N 种里去掉不满足某条件的」时，
 * 把条件的代码判定也登记成取法，条件变了数字才会联动，而不是按名字硬排除。
 */
export interface DifferenceCounter {
  kind: 'difference';
  total: CodeCounter;
  minus: CodeCounter;
}

/**
 * 数目录里的文件：内容库「一个条目一个文件」的写法（设计系统模板、信息图的布局与风格各占一个 `.md`）。
 * 只数该目录直接下面、以 `suffix` 结尾的普通文件；子目录与其他后缀的文件不算。
 */
export interface FilesCounter {
  kind: 'files';
  dir: string;
  suffix: string;
}

/**
 * 数目录里全部指定后缀文件的条目总数：一类规则分写在多个文件里（每个威胁类别一个规则文件）时，新增文件自动纳入。
 * 文件范围同 FilesCounter（只读该目录直接下面的普通文件），条目按 `entry` 在每个文件的全文里逐个匹配。
 */
export interface DirTextCounter {
  kind: 'dirText';
  dir: string;
  suffix: string;
  entry: RegExp;
}

/**
 * 若干取法之积：宣称的数字由几个独立的数相乘得来时（布局数 × 风格数），把每个因子都登记成取法，
 * 任何一个因子变了乘积才会联动，而不是把乘积写死。
 */
export interface ProductCounter {
  kind: 'product';
  factors: readonly CodeCounter[];
}

/**
 * 若干清单的并集：同一个名字出现在几处清单里只算一个，与代码里的集合并集（`a | b`）一致。
 * 每一部分照 TextCounter 圈定范围并逐条匹配；条目的身份取第一个捕获组，没有捕获组时取整个匹配（去掉首尾空白）。
 */
export interface UnionCounter {
  kind: 'union';
  parts: readonly TextCounter[];
}

export type CodeCounter =
  | TextCounter
  | JsonCounter
  | FilesCounter
  | DirTextCounter
  | UnionCounter
  | DifferenceCounter
  | ProductCounter;

const indentOf = (line: string): number => line.length - line.trimStart().length;

/** `matchAll` 要求全局标志：返回带 `g` 的副本，不改动调用方的正则。 */
export function globalCopy(pattern: RegExp): RegExp {
  return new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
}

/** 起始行之后的文本，到第一条缩进不深于起始行的非空行为止：字典、列表、元组的收尾括号和下一个同级定义都在这里截断。 */
export function blockAfter(text: string, start: RegExp): string {
  const lineStart = new RegExp(start.source, start.flags.replace('g', ''));
  const lines = text.split('\n');
  const first = lines.findIndex((line) => lineStart.test(line));
  if (first < 0) throw new Error(`起始行不存在: ${start.source}`);
  const base = indentOf(lines[first]);
  const body: string[] = [];
  for (const line of lines.slice(first + 1)) {
    if (line.trim() !== '' && indentOf(line) <= base) break;
    body.push(line);
  }
  return body.join('\n');
}

function textEntries(counter: TextCounter, repoRoot: string): string[] {
  const text = readFileSync(join(repoRoot, counter.file), 'utf8');
  const scope = counter.block ? blockAfter(text, counter.block) : text;
  return [...scope.matchAll(globalCopy(counter.entry))].map((match) => (match[1] ?? match[0]).trim());
}

type JsonEntry = Readonly<Record<string, unknown>>;

function readJsonEntries(repoRoot: string, path: string): JsonEntry[] {
  const absolute = join(repoRoot, path);
  const files = statSync(absolute).isDirectory()
    ? readdirSync(absolute)
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => join(absolute, name))
    : [absolute];
  return files.flatMap((file) => {
    const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(data)) throw new Error(`不是 JSON 数组: ${file}`);
    return data as JsonEntry[];
  });
}

function countJson(counter: JsonCounter, repoRoot: string): number {
  const excluded = Object.entries(counter.exclude ?? {});
  const kept = readJsonEntries(repoRoot, counter.path).filter(
    (entry) => !excluded.some(([field, value]) => entry[field] === value),
  );
  const field = counter.distinct;
  return field === undefined ? kept.length : new Set(kept.map((entry) => entry[field])).size;
}

/** 目录直接下面、以 `suffix` 结尾的普通文件的绝对路径；目录不存在就抛错。 */
function directFiles(dir: string, suffix: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(suffix))
    .map((entry) => join(dir, entry.name));
}

function countDirText(counter: DirTextCounter, repoRoot: string): number {
  const entry = globalCopy(counter.entry);
  return directFiles(join(repoRoot, counter.dir), counter.suffix).reduce(
    (total, file) => total + [...readFileSync(file, 'utf8').matchAll(entry)].length,
    0,
  );
}

export function countCode(counter: CodeCounter, repoRoot: string): number {
  switch (counter.kind) {
    case 'text':
      return textEntries(counter, repoRoot).length;
    case 'json':
      return countJson(counter, repoRoot);
    case 'files':
      return directFiles(join(repoRoot, counter.dir), counter.suffix).length;
    case 'dirText':
      return countDirText(counter, repoRoot);
    case 'union':
      return new Set(counter.parts.flatMap((part) => textEntries(part, repoRoot))).size;
    case 'difference':
      return countCode(counter.total, repoRoot) - countCode(counter.minus, repoRoot);
    case 'product':
      return counter.factors.reduce((product, factor) => product * countCode(factor, repoRoot), 1);
  }
}
