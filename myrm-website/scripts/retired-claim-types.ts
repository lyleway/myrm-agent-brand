/**
 * [INPUT]
 * - 无运行时依赖（纯类型与常量）
 *
 * [OUTPUT]
 * - RetiredClaim: 一条已撤回宣称（正则、label，能力类另带 reason）
 * - NO_MEASUREMENT / NO_MECHANISM: 两种报错原因，缺省按「缺测量」报错
 *
 * [POS]
 * 已撤回宣称清单共用的类型与报错原因，供两份清单与聚合模块引用。
 */

export interface RetiredClaim {
  pattern: RegExp;
  label: string;
  /** Why the claim is retired; defaults to the missing measurement. */
  reason?: string;
}

export const NO_MEASUREMENT = 'it has no reproducible measurement, drop the number';
export const NO_MECHANISM = 'the code has no such mechanism, describe what exists instead';
