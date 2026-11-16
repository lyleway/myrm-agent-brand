/**
 * [INPUT]
 * - 无运行时依赖（纯常量与校验 helper）
 *
 * [OUTPUT]
 * - appendNativeEmojiViolations: 逐行报告 locale 原文里的原生 emoji，连同行号写入 errors
 *
 * [POS]
 * locale 文案禁止原生 emoji：各平台渲染不一致，页面用文字或图标组件表达；validate-marketing-locales.ts 使用。
 */

/**
 * Default-emoji-presentation characters plus the U+FE0F selector that turns a text symbol
 * (shield, warning sign) into an emoji. ©, ™, arrows and the middle dot are plain text and pass.
 */
const NATIVE_EMOJI = /[\p{Emoji_Presentation}\uFE0F]/u;

export function appendNativeEmojiViolations(raw: string, relPath: string, errors: string[]): void {
  raw.split('\n').forEach((line, index) => {
    if (NATIVE_EMOJI.test(line)) {
      errors.push(`Native emoji in ${relPath}:${index + 1}; say it in words or use an icon component`);
    }
  });
}
