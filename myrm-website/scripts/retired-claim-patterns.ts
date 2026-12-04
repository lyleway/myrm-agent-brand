/**
 * [INPUT]
 * - scripts/retired-claim-types.ts::NO_MEASUREMENT (POS: 已撤回宣称清单共用的类型与报错原因)
 * - scripts/retired-measurement-claims.ts::RETIRED_MEASUREMENT_CLAIMS (POS: 未实测数字宣称的正则清单)
 * - scripts/retired-capability-claims.ts::RETIRED_CAPABILITY_CLAIMS (POS: 代码里不存在的能力与机制说法的正则清单)
 *
 * [OUTPUT]
 * - RETIRED_CLAIM_PATTERNS: 数字类在前、能力类在后拼成的完整清单，报错顺序固定
 * - appendRetiredClaimViolations: 每条规则取内容中的首个命中，连同行号与原因写入 errors
 *
 * [POS]
 * 已撤回宣称禁止项（未实测的数字、代码里不存在的能力说法）的入口；copy-gates.ts 把它接入官网 locale 与文档站。
 */

import { NO_MEASUREMENT, type RetiredClaim } from './retired-claim-types';
import { RETIRED_CAPABILITY_CLAIMS } from './retired-capability-claims';
import { RETIRED_MEASUREMENT_CLAIMS } from './retired-measurement-claims';

export const RETIRED_CLAIM_PATTERNS: ReadonlyArray<RetiredClaim> = [...RETIRED_MEASUREMENT_CLAIMS, ...RETIRED_CAPABILITY_CLAIMS];

export function appendRetiredClaimViolations(
  content: string,
  relPath: string,
  errors: string[],
): void {
  for (const { pattern, label, reason = NO_MEASUREMENT } of RETIRED_CLAIM_PATTERNS) {
    const match = pattern.exec(content);
    if (match) {
      const line = content.slice(0, match.index).split('\n').length;
      errors.push(`Retired claim (${label}) in ${relPath}:${line}; ${reason}`);
    }
  }
}
