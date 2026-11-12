/**
 * [INPUT]
 * - src/lib/emphasis.ts (POS: `**` 成对判定)
 * - src/components/marketing/landing/marketing-keys.ts (POS: 集成 chip 分隔符)
 *
 * [OUTPUT]
 * - EMPHASIS_RENDER_SITES, appendEmphasisViolations
 *
 * [POS]
 * locale 文案里 `**加粗**` 标记的契约：标记必须成对，且只出现在经 <Emphasis> 渲染的字段；validate-marketing-locales.ts 共用。
 */
import { INTEGRATION_LIST_DELIMITER } from '../src/components/marketing/landing/marketing-keys';
import { isBalancedEmphasis } from '../src/lib/emphasis';

/** Locale paths whose components render through <Emphasis>; a marker anywhere else would show as literal asterisks. */
export const EMPHASIS_RENDER_SITES: readonly RegExp[] = [
  /^marketing\.whyMyrmAgent\.rows\.\w+\.(?:hermes|openclaw|myrmAgent)$/, // WhyMyrmAgentSection
  /^marketing\.faq\.items\.\w+\.answer$/, // FaqSection
  /^marketing\.highlightsCarousel\.slides\.\w+\.desc$/, // HighlightsCarouselSection
  /^marketing\.useCases\.items\.\w+\.description$/, // UseCasesSection
  /^marketing\.integrations\.(?:llmList|toolsList)$/, // IntegrationsSection
  /^cloud\.trust\.items\.\w+\.description$/, // CloudTrustSection
];

/** Chip lists render one <Emphasis> per segment, so each segment must pair its own markers. */
const CHIP_LIST_PATH = /^marketing\.integrations\.(?:llmList|toolsList)$/;

function collectStrings(node: unknown, path: string, out: Array<[string, string]>): void {
  if (typeof node === 'string') {
    out.push([path, node]);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    collectStrings(value, path === '' ? key : `${path}.${key}`, out);
  }
}

export function appendEmphasisViolations(raw: string, relPath: string, errors: string[]): void {
  const strings: Array<[string, string]> = [];
  collectStrings(JSON.parse(raw), '', strings);
  for (const [path, text] of strings) {
    if (!text.includes('**')) continue;
    if (!EMPHASIS_RENDER_SITES.some((site) => site.test(path))) {
      errors.push(
        `Bold markers (**) in ${relPath} at ${path} are never rendered as bold: wrap its component in <Emphasis> and register the path in scripts/emphasis-markers.ts`,
      );
      continue;
    }
    const units = CHIP_LIST_PATH.test(path) ? text.split(INTEGRATION_LIST_DELIMITER) : [text];
    if (!units.every(isBalancedEmphasis)) {
      errors.push(`Unbalanced bold markers (**) in ${relPath} at ${path}`);
    }
  }
}
