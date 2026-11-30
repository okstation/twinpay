import { describe, expect, it } from "vitest";
import { quoteFx } from "@/lib/fx";
import { splitLegs } from "@/lib/split";

describe("quoteFx", () => {
  it("SGD local FAST payout has no spread", () => {
    expect(quoteFx(1000, "SGD", 0.003)).toEqual({ base: 1, applied: 1, payout: 1000, spread: 0 });
  });
  it("HKD payout deducts the 0.3% markup from 5.75", () => {
    const q = quoteFx(1000, "HKD", 0.003);
    expect(q.applied).toBe(5.73275);
    expect(q.payout).toBe(5732.75);
    expect(q.spread).toBe(17.25);
  });
});

describe("splitLegs", () => {
  it("500 SGD Alipay+ splits 487.50 / 11.00 / 1.50", () => {
    const s = splitLegs({ tx_amount: 500, merchant_net_amt: 487.5, upstream_fee_amt: 11, agent_profit_amt: 1.5 });
    expect(s.net.pct).toBeCloseTo(97.5);
    expect(s.upstream.pct).toBeCloseTo(2.2);
    expect(s.platform.pct).toBeCloseTo(0.3);
  });
});

import { profitProjection } from "@/lib/split";
describe("profitProjection", () => {
  it("2.2% cost, 2.5% rate, 0.3% FX on 100,000 SGD → 300 + 300", () => {
    const p = profitProjection(0.022, 0.025, 0.003, 100000);
    expect(p.spreadPct).toBeCloseTo(0.3);
    expect(p.feeProfit).toBe(300);
    expect(p.fxProfit).toBe(300);
  });
});
