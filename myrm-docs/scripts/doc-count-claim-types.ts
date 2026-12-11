/**
 * [INPUT]
 * - doc-count-counters.ts::CodeCounter (POS: 「代码里有几个」的取法)
 *
 * [OUTPUT]
 * - CountClaim, PageSentence, DocsSentence, SiteSentence: 注册表条目的形状
 *
 * [POS]
 * 数量型宣称注册表的类型面：条目长什么样在这里定义，注册表只放数据，守门脚本与单测只依赖形状、不依赖具体条目。
 */
import type { CodeCounter } from './doc-count-counters';

interface SentencePatterns {
  /** 英文侧的句式：恰好一个捕获组（取数字），该处每一处命中都必须等于期望值，且至少命中一处。 */
  en: readonly RegExp[];
  zh: readonly RegExp[];
}

/** 文档页里的句式：英文页路径相对 `docs/`，中文页取 `docs/zh/` 下的同名页。 */
export interface DocsSentence extends SentencePatterns {
  page: string;
}

/** 官网文案里的句式：英文取 `myrm-website/locales/en.json`，中文取同目录的 `zh.json`。 */
export interface SiteSentence extends SentencePatterns {
  site: true;
}

export type PageSentence = DocsSentence | SiteSentence;

export interface CountClaim {
  id: string;
  /** 代码里数出来的值；代码变了而没同步这里，守门先报「代码里数出 N ≠ 期望值」。 */
  expect: number;
  counter: CodeCounter;
  sentences: readonly PageSentence[];
}
