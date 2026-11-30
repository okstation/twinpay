export const FX_TARGETS = ["SGD", "HKD", "USD", "CNY"] as const;
export type FxTarget = (typeof FX_TARGETS)[number];

/** Upstream base rates: 1 SGD = x target. */
export const BASE_RATES: Record<FxTarget, number> = { SGD: 1, HKD: 5.75, USD: 0.742, CNY: 5.38 };

/** Same-currency SGD payouts (local FAST) take no spread; FX payouts deduct the merchant's markup. */
export function quoteFx(sourceAmount: number, target: FxTarget, markupRate: number) {
  const base = BASE_RATES[target];
  const applied = target === "SGD" ? 1 : Math.round(base * (1 - markupRate) * 1e6) / 1e6;
  const payout = Math.round(sourceAmount * applied * 100) / 100;
  const spread = Math.round(sourceAmount * (base - applied) * 100) / 100;
  return { base, applied, payout, spread };
}
