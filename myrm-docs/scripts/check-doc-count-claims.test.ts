import { afterAll, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { claimRootsFrom, collectCountClaimViolations } from './check-doc-count-claims';
import type { CountClaim, PageSentence } from './doc-count-claim-types';
import { COUNT_CLAIMS } from './doc-count-claim-registry';
import { layout, removeLayouts } from './doc-count-test-layout';

afterAll(removeLayouts);

const WIDGETS: CountClaim = {
  id: 'widgets',
  expect: 3,
  counter: { kind: 'json', path: 'myrm-agent/widgets.json' },
  sentences: [{ page: 'guides/widgets.mdx', en: [/ships (\d+) widgets/], zh: [/内置 (\d+) 个组件/] }],
};

const SITE_SENTENCE: PageSentence = { site: true, en: [/(\d+) widgets inline/], zh: [/(\d+) 个组件内联/] };

const DOCS = 'myrm-agent-brand/myrm-docs/docs';
const LOCALES = 'myrm-agent-brand/myrm-website/locales';

const CONSISTENT: Record<string, string> = {
  'myrm-agent/widgets.json': JSON.stringify([{}, {}, {}]),
  [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 3 widgets.\n',
  [`${DOCS}/zh/guides/widgets.mdx`]: 'Myrm 内置 3 个组件。\n',
  [`${LOCALES}/en.json`]: '{ "tag": "3 widgets inline" }',
  [`${LOCALES}/zh.json`]: '{ "tag": "3 个组件内联" }',
};

function violations(overrides: Record<string, string> = {}, claim: CountClaim = WIDGETS): string[] {
  return collectCountClaimViolations([claim], claimRootsFrom(layout({ ...CONSISTENT, ...overrides })));
}

describe('collectCountClaimViolations', () => {
  test('a page that agrees with the code passes', () => {
    expect(violations()).toEqual([]);
  });

  test('an English page that states another number names the claim, the page and both numbers', () => {
    const errors = violations({ [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 4 widgets.\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('[widgets]');
    expect(errors[0]).toContain('guides/widgets.mdx');
    expect(errors[0]).toContain('写的是 4，代码里是 3');
  });

  test('a Chinese page is checked on its own and the message shows the sentence in readable Chinese', () => {
    const errors = violations({ [`${DOCS}/zh/guides/widgets.mdx`]: 'Myrm 内置 2 个组件。\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('zh/guides/widgets.mdx');
    expect(errors[0]).toContain('内置 (\\d+) 个组件');
  });

  test('every occurrence on the page must agree, not just the first', () => {
    const errors = violations({ [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 3 widgets, and later ships 5 widgets.\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('写的是 5');
  });

  test('a reworded sentence is reported instead of silently losing its protection', () => {
    const errors = violations({ [`${DOCS}/guides/widgets.mdx`]: 'Myrm now offers three widgets.\n' });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('找不到已登记的句式');
  });

  test('a missing page is reported for the locale that lacks it', () => {
    const files = { ...CONSISTENT };
    delete files[`${DOCS}/zh/guides/widgets.mdx`];
    const errors = collectCountClaimViolations([WIDGETS], claimRootsFrom(layout(files)));
    expect(errors).toEqual(['[widgets] 文件不存在: zh/guides/widgets.mdx']);
  });

  test('when the code changes, the claim goes red first and points at the pages to update', () => {
    const errors = violations({ 'myrm-agent/widgets.json': JSON.stringify([{}, {}, {}, {}]) });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('代码里数出 4 ≠ 期望值 3');
    expect(errors[0]).toContain('guides/widgets.mdx');
  });

  test('an anchor that no longer exists is reported rather than counted as zero', () => {
    const files = { ...CONSISTENT };
    delete files['myrm-agent/widgets.json'];
    const errors = collectCountClaimViolations([WIDGETS], claimRootsFrom(layout(files)));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('代码锚点读不出来');
  });

  test('sentence flags such as multiline are honoured', () => {
    const claim: CountClaim = {
      ...WIDGETS,
      sentences: [{ page: 'guides/widgets.mdx', en: [/^## (\d+) widgets/m], zh: [/^## (\d+) 个组件/m] }],
    };
    const files = {
      [`${DOCS}/guides/widgets.mdx`]: 'intro\n\n## 3 widgets\n',
      [`${DOCS}/zh/guides/widgets.mdx`]: '简介\n\n## 3 个组件\n',
    };
    expect(violations(files, claim)).toEqual([]);
    expect(violations({ ...files, [`${DOCS}/guides/widgets.mdx`]: 'intro\n\n## 9 widgets\n' }, claim)).toHaveLength(1);
  });

  describe('when the copy spells the number out', () => {
    const spelled: CountClaim = {
      ...WIDGETS,
      sentences: [{ page: 'guides/widgets.mdx', en: [/ships (\w+) widgets/], zh: [/内置(\S+?)个组件/] }],
    };
    const pages = (en: string, zh: string): Record<string, string> => ({
      [`${DOCS}/guides/widgets.mdx`]: en,
      [`${DOCS}/zh/guides/widgets.mdx`]: zh,
    });

    test('an English or Chinese number word equal to the code count passes', () => {
      expect(violations(pages('Myrm ships three widgets.\n', 'Myrm 内置三个组件。\n'), spelled)).toEqual([]);
    });

    test('a number word that differs is reported as written, in either language', () => {
      const errors = violations(pages('Myrm ships four widgets.\n', 'Myrm 内置两个组件。\n'), spelled);
      expect(errors).toHaveLength(2);
      expect(errors[0]).toContain('写的是 four，代码里是 3');
      expect(errors[1]).toContain('写的是 两，代码里是 3');
    });

    test('a capture that is not a number is reported as a wrong sentence pattern, not read as zero', () => {
      const errors = violations(pages('Myrm ships many widgets.\n', 'Myrm 内置三个组件。\n'), spelled);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain('捕获到「many」，读不成数字');
    });
  });
});

describe('collectCountClaimViolations on website copy', () => {
  const siteClaim: CountClaim = { ...WIDGETS, sentences: [SITE_SENTENCE] };

  test('copy that agrees with the code passes', () => {
    expect(violations({}, siteClaim)).toEqual([]);
  });

  test('a number that differs in one language names that locale file', () => {
    const errors = violations({ [`${LOCALES}/en.json`]: '{ "tag": "4 widgets inline" }' }, siteClaim);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('官网 locales/en.json');
    expect(errors[0]).toContain('写的是 4，代码里是 3');
    const zh = violations({ [`${LOCALES}/zh.json`]: '{ "tag": "2 个组件内联" }' }, siteClaim);
    expect(zh).toHaveLength(1);
    expect(zh[0]).toContain('官网 locales/zh.json');
  });

  test('every occurrence in the file must agree, wherever it sits', () => {
    const copy = '{ "hero": "3 widgets inline", "footer": { "tag": "5 widgets inline" } }';
    const errors = violations({ [`${LOCALES}/en.json`]: copy }, siteClaim);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('写的是 5');
  });

  test('reworded copy and a missing locale file are both reported', () => {
    expect(violations({ [`${LOCALES}/en.json`]: '{ "tag": "three widgets" }' }, siteClaim)[0]).toContain('找不到已登记的句式');
    const files = { ...CONSISTENT };
    delete files[`${LOCALES}/zh.json`];
    const errors = collectCountClaimViolations([siteClaim], claimRootsFrom(layout(files)));
    expect(errors).toEqual(['[widgets] 文件不存在: 官网 locales/zh.json']);
  });

  test('one claim checks its docs page and its website copy together', () => {
    const both: CountClaim = { ...WIDGETS, sentences: [...WIDGETS.sentences, SITE_SENTENCE] };
    expect(violations({}, both)).toEqual([]);
    const errors = violations(
      { [`${DOCS}/guides/widgets.mdx`]: 'Myrm ships 4 widgets.\n', [`${LOCALES}/zh.json`]: '{ "tag": "2 个组件内联" }' },
      both,
    );
    expect(errors).toHaveLength(2);
  });

  test('when the code changes, the red message points at the website copy as well', () => {
    const errors = violations({ 'myrm-agent/widgets.json': JSON.stringify([{}, {}]) }, siteClaim);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('代码里数出 2 ≠ 期望值 3');
    expect(errors[0]).toContain('官网文案');
  });
});

/** 一个正则里的捕获组个数：加一个空分支后匹配空串，结果数组长度减一。 */
function groupCount(pattern: RegExp): number {
  const match = new RegExp(`${pattern.source}|`, pattern.flags.replace('g', '')).exec('');
  return (match?.length ?? 1) - 1;
}

describe('COUNT_CLAIMS registry', () => {
  test('ids are unique', () => {
    const ids = COUNT_CLAIMS.map((claim) => claim.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('every claim states a positive number and at least one sentence', () => {
    for (const claim of COUNT_CLAIMS) {
      expect(claim.expect, claim.id).toBeGreaterThan(0);
      expect(claim.sentences.length, claim.id).toBeGreaterThan(0);
    }
  });

  test('every sentence covers both languages and captures exactly one number', () => {
    for (const claim of COUNT_CLAIMS) {
      for (const sentence of claim.sentences) {
        const where = 'page' in sentence ? sentence.page : 'website copy';
        if ('page' in sentence) expect(sentence.page.endsWith('.mdx'), `${claim.id} ${where}`).toBe(true);
        for (const patterns of [sentence.en, sentence.zh]) {
          expect(patterns.length, `${claim.id} ${where}`).toBeGreaterThan(0);
          for (const pattern of patterns) expect(groupCount(pattern), `${claim.id} ${pattern.source}`).toBe(1);
        }
      }
    }
  });
});

// 代码锚点与真实页面只能在 myrm-agent/ 与本仓库并列时核对；没有并列的 myrm-agent/ 时整体跳过。
const monorepo = existsSync(join(import.meta.dir, '..', '..', '..', 'myrm-agent'));

describe.skipIf(!monorepo)('documented numbers against the product code', () => {
  test('every registered number in every page and in the website copy matches the code', () => {
    expect(collectCountClaimViolations()).toEqual([]);
  });
});
