import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Emphasis } from '../src/components/marketing/Emphasis';
import { isBalancedEmphasis, splitEmphasis } from '../src/lib/emphasis';
import { EMPHASIS_RENDER_SITES, appendEmphasisViolations } from './emphasis-markers';

const strong = (text: string) => ({ text, strong: true });
const plain = (text: string) => ({ text, strong: false });

describe('splitEmphasis', () => {
  test('text without markers is one plain segment', () => {
    expect(splitEmphasis('no markers here')).toEqual([plain('no markers here')]);
  });

  test('every odd part is strong', () => {
    expect(splitEmphasis('a **b** c **d** e')).toEqual([plain('a '), strong('b'), plain(' c '), strong('d'), plain(' e')]);
  });

  test('spans at the edges and back to back', () => {
    expect(splitEmphasis('**only**')).toEqual([strong('only')]);
    expect(splitEmphasis('**a****b**')).toEqual([strong('a'), strong('b')]);
  });

  test('empty input and empty spans produce no segments', () => {
    expect(splitEmphasis('')).toEqual([]);
    expect(splitEmphasis('****')).toEqual([]);
  });

  test('unbalanced copy stays one literal segment', () => {
    expect(splitEmphasis('a **b')).toEqual([plain('a **b')]);
    expect(splitEmphasis('**a** and **b')).toEqual([plain('**a** and **b')]);
  });

  test('keeps CJK, punctuation and inner spaces of a span', () => {
    expect(splitEmphasis('支持 **Chrome E2E（2026-08）** 实测')).toEqual([
      plain('支持 '),
      strong('Chrome E2E（2026-08）'),
      plain(' 实测'),
    ]);
  });

  test('segments rejoin to the copy without its markers', () => {
    const copy = '**零 LLM 规则引擎**（去重 + 压缩）+ 实时 **Token 观测** · a * b';
    expect(splitEmphasis(copy).map((s) => s.text).join('')).toBe(copy.replaceAll('**', ''));
  });
});

describe('isBalancedEmphasis', () => {
  test('even marker counts are balanced', () => {
    expect(isBalancedEmphasis('')).toBe(true);
    expect(isBalancedEmphasis('a')).toBe(true);
    expect(isBalancedEmphasis('**a** **b**')).toBe(true);
  });

  test('odd marker counts are not', () => {
    expect(isBalancedEmphasis('**a')).toBe(false);
    expect(isBalancedEmphasis('**a** **b')).toBe(false);
  });
});

describe('Emphasis component', () => {
  test('renders strong spans with the shared class and leaves the rest as text', () => {
    const html = renderToStaticMarkup(createElement(Emphasis, { text: 'a **b** & c' }));
    expect(html).toBe('a <strong class="ed-emphasis">b</strong> &amp; c');
  });

  test('renders unbalanced copy verbatim', () => {
    expect(renderToStaticMarkup(createElement(Emphasis, { text: 'a **b' }))).toBe('a **b');
  });

  test('the stylesheet keeps strong spans in the surrounding font', () => {
    // `.ed-page *` forces the sans font on every descendant, which would reset spans inside mono cells.
    const css = readFileSync(join(import.meta.dir, '../src/components/marketing/landing/landing-editorial.css'), 'utf8');
    expect(css).toMatch(/\.ed-page \.ed-emphasis\s*\{[^}]*font-family:\s*inherit/);
  });
});

describe('appendEmphasisViolations', () => {
  const check = (locale: unknown): string[] => {
    const errors: string[] = [];
    appendEmphasisViolations(JSON.stringify(locale), 'locales/x.json', errors);
    return errors;
  };

  test('balanced markers in rendered fields pass', () => {
    expect(
      check({
        marketing: {
          faq: { items: { what: { answer: 'is **great**' } } },
          whyMyrmAgent: { rows: { memory: { hermes: '**a**', openclaw: 'b', myrmAgent: '**c** + **d**' } } },
        },
        cloud: { trust: { items: { security: { description: '**x**' } } } },
      }),
    ).toEqual([]);
  });

  test('an unbalanced field is reported with its path', () => {
    const errors = check({ marketing: { faq: { items: { what: { answer: 'lost the **closing marker' } } } } });
    expect(errors).toEqual(['Unbalanced bold markers (**) in locales/x.json at marketing.faq.items.what.answer']);
  });

  test('markers in a field that is not rendered through Emphasis are reported', () => {
    const errors = check({ cloud: { faq: { items: { billing: { answer: 'pay **monthly**' } } } } });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('cloud.faq.items.billing.answer');
    expect(errors[0]).toContain('<Emphasis>');
  });

  test('the compare feature column is not a render site', () => {
    expect(check({ marketing: { whyMyrmAgent: { rows: { memory: { feature: '**Memory**' } } } } })).toHaveLength(1);
  });

  test('every chip of an integration list must pair its own markers', () => {
    const list = (toolsList: string) => check({ marketing: { integrations: { toolsList } } });
    expect(list('**Theme Studio** · Plain chip')).toEqual([]);
    expect(list('**Spans · two chips**')).toEqual([
      'Unbalanced bold markers (**) in locales/x.json at marketing.integrations.toolsList',
    ]);
  });

  test('strings without markers pass anywhere', () => {
    expect(check({ legal: { terms: { intro: 'plain * text' } }, list: ['a', 1, null] })).toEqual([]);
  });

  test('each render site pattern accepts the path its component reads', () => {
    const examples = [
      'marketing.whyMyrmAgent.rows.memory.hermes',
      'marketing.whyMyrmAgent.rows.memory.openclaw',
      'marketing.whyMyrmAgent.rows.memory.myrmAgent',
      'marketing.faq.items.what.answer',
      'marketing.highlightsCarousel.slides.aiWorkstation.desc',
      'marketing.useCases.items.office.description',
      'marketing.integrations.llmList',
      'marketing.integrations.toolsList',
      'cloud.trust.items.security.description',
    ];
    for (const site of EMPHASIS_RENDER_SITES) {
      expect(examples.some((path) => site.test(path))).toBe(true);
    }
  });
});
