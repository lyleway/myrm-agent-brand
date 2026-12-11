/**
 * [INPUT]
 * - doc-count-anchors.ts::FRONTEND, SKILLS (POS: 代码锚点的路径前缀)
 * - doc-count-claim-types.ts::CountClaim (POS: 注册表条目的形状)
 * - doc-count-counters.ts::CodeCounter (POS: 「代码里有几个」的取法)
 *
 * [OUTPUT]
 * - DESIGN_CLAIMS: 设计与工件类数量宣称：工件类型、设计系统模板、信息图的布局 / 风格 / 组合
 *
 * [POS]
 * 数量型宣称注册表的设计分册（由 doc-count-claim-registry.ts 汇总）：这些数字写在设计工作流页、智能体模板页、竞品对比页与官网文案里。
 */
import { FRONTEND, SKILLS } from './doc-count-anchors';
import type { CountClaim } from './doc-count-claim-types';
import type { CodeCounter } from './doc-count-counters';

const ARTIFACT_TYPES: CodeCounter = {
  kind: 'text',
  file: `${FRONTEND}/store/chat/types/artifacts.ts`,
  block: /^export const ARTIFACT_TYPES = \[/,
  entry: /^\s+'[a-z_]+',$/gm,
};

// 设计系统模板、信息图的布局与风格都是「一个条目一个 .md」。
const DESIGN_TEMPLATES: CodeCounter = {
  kind: 'files',
  dir: `${SKILLS}/popular-web-designs/templates`,
  suffix: '.md',
};
const INFOGRAPHIC_LAYOUTS: CodeCounter = { kind: 'files', dir: `${SKILLS}/infographic/references/layouts`, suffix: '.md' };
const INFOGRAPHIC_STYLES: CodeCounter = { kind: 'files', dir: `${SKILLS}/infographic/references/styles`, suffix: '.md' };

export const DESIGN_CLAIMS: readonly CountClaim[] = [
  {
    // 其中 binary 没有内联预览，只列出并可下载；页面正文单独说明这一点，总数仍按 18 种写。
    id: 'artifactTypes',
    expect: 18,
    counter: ARTIFACT_TYPES,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/and (\d+) artifact types\./, /^## (\d+) artifact types/m],
        zh: [/与 (\d+) 种工件。/, /^## (\d+) 种工件/m],
      },
    ],
  },
  {
    // 官网写「N 种工件内联渲染」：全部类型减去渲染器里 `cannotPreview` 列出的类型（现为 binary）。
    // 后一项取渲染器里那个数组的成员数（向后断言，数到 `[` 与 `]` 之间的引号串），不按名字硬排除。
    id: 'inlineArtifactTypes',
    expect: 17,
    counter: {
      kind: 'difference',
      total: ARTIFACT_TYPES,
      minus: {
        kind: 'text',
        file: `${FRONTEND}/components/features/artifacts/ArtifactRenderer.tsx`,
        entry: /(?<=const cannotPreview = \[[^\]]*)'[a-z_]+'/g,
      },
    },
    sentences: [
      {
        site: true,
        en: [/(\d+) artifact types previewed inline/, /(\d+) artifact types render inline/, /"(\d+) artifact types inline"/],
        zh: [/(\d+)种工件预览/, /(\d+) 种工件内联渲染，主题自动适配/, /"(\d+) 种工件内联渲染"/],
      },
    ],
  },
  {
    // 竞品对比页另有「Hermes 带有同样的 54 套」这类竞品事实，不是我们的数，句式只取我们自己的那一句。
    id: 'designSystems',
    expect: 54,
    counter: DESIGN_TEMPLATES,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [
          /(\d+) design systems, \d+ infographic combinations, frontend UI/,
          /The (\d+) templates are full CSS token systems/,
          /^## (\d+) design systems$/m,
          /contains (\d+) real-world design systems/,
          /\*\*(\d+), not \d+, design systems\.\*\*/,
        ],
        zh: [
          /(\d+) 套设计系统、\d+ 种信息图组合、前端 UI/,
          /等 (\d+) 个真实品牌的视觉语言/,
          /^## (\d+) 套设计系统$/m,
          /内置 (\d+) 套真实网站设计系统/,
          /\*\*是 (\d+) 套，不是 \d+ 套设计系统。\*\*/,
        ],
      },
      {
        page: 'guides/agent-templates.mdx',
        en: [/(\d+) brand design systems as CSS tokens/],
        zh: [/(\d+) 套品牌设计系统以 CSS token 落地/],
      },
      {
        page: 'getting-started/competitor-comparison.mdx',
        en: [/popular-web-designs \((\d+) brand design systems as CSS tokens\)/],
        zh: [/popular-web-designs（(\d+) 套品牌设计系统，以 CSS token 落地）/],
      },
      {
        site: true,
        en: [/"(\d+) design systems \+ \d+ infographic combinations/, /"(\d+) real brand design systems/, /Mermaid \+ (\d+) design systems/],
        zh: [/"(\d+) 套设计系统 \+ \d+ 种信息图/, /内置 (\d+) 套真实品牌设计系统/, /Mermaid \+ (\d+) 设计系统/],
      },
    ],
  },
  {
    id: 'infographicLayouts',
    expect: 21,
    counter: INFOGRAPHIC_LAYOUTS,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/Choose from (\d+) layouts ×/, /combines (\d+) layouts with/],
        zh: [/(\d+) 种布局 × \d+ 种风格/, /把 (\d+) 种布局与/],
      },
      { site: true, en: [/(\d+)×\d+=\d+ infographic combinations/], zh: [/(\d+)×\d+=\d+ 种信息图组合/] },
    ],
  },
  {
    id: 'infographicStyles',
    expect: 21,
    counter: INFOGRAPHIC_STYLES,
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/layouts × (\d+) styles/, /layouts with (\d+) visual styles/],
        zh: [/× (\d+) 种风格/, /与 (\d+) 种视觉风格/],
      },
      { site: true, en: [/\d+×(\d+)=\d+ infographic combinations/], zh: [/\d+×(\d+)=\d+ 种信息图组合/] },
    ],
  },
  {
    // 布局数 × 风格数：两个因子各自登记，任何一个变了乘积跟着变。
    id: 'infographicCombinations',
    expect: 441,
    counter: { kind: 'product', factors: [INFOGRAPHIC_LAYOUTS, INFOGRAPHIC_STYLES] },
    sentences: [
      {
        page: 'guides/design-and-creative.mdx',
        en: [/, (\d+) infographic combinations,/, /styles = (\d+) combinations/, /^## (\d+) infographic combinations$/m],
        zh: [/、(\d+) 种信息图组合、/, /风格 = (\d+) 种组合/, /^## (\d+) 种信息图组合$/m],
      },
      {
        site: true,
        en: [/\+ (\d+) infographic combinations, rendered/, /×\d+=(\d+) infographic combinations/, /design systems \+ (\d+) infographics"/],
        zh: [/\+ (\d+) 种信息图，结果直接/, /×\d+=(\d+) 种信息图组合/, /设计系统 \+ (\d+) 信息图"/],
      },
    ],
  },
];
