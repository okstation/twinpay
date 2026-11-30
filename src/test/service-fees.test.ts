import { describe, expect, it } from "vitest";
import { paymentFees, profitProjection, splitLegs } from "@/lib/split";

describe("combined service fee billing", () => {
  it("percentage service fee increases total deductions and agent profit", () => {
    expect(paymentFees(500, 0.022, 0.025, 0.003)).toEqual({ upstreamFee: 11, serviceFee: 1.5, merchantFee: 14, merchantNet: 486, agentProfit: 3 });
  });
  it("fixed fee increases total deductions and agent profit", () => {
    expect(paymentFees(500, 0.022, 0.025, 0, 0.3)).toEqual({ upstreamFee: 11, serviceFee: 0.3, merchantFee: 12.8, merchantNet: 487.2, agentProfit: 1.8 });
  });
  it("both service components are charged once and split legs conserve principal", () => {
    const f = paymentFees(500, 0.022, 0.025, 0.003, 0.3);
    expect(f).toEqual({ upstreamFee: 11, serviceFee: 1.8, merchantFee: 14.3, merchantNet: 485.7, agentProfit: 3.3 });
    const s = splitLegs({ tx_amount: 500, merchant_net_amt: f.merchantNet, upstream_fee_amt: f.upstreamFee, agent_profit_amt: f.agentProfit });
    expect(s.net.amount + s.upstream.amount + s.platform.amount).toBe(500);
  });
  it("zero service fees preserve existing 500 SGD deductions", () => {
    expect(paymentFees(500, 0.022, 0.025).merchantNet).toBe(487.5);
    expect(paymentFees(500, 0.022, 0.025).agentProfit).toBe(1.5);
  });
  it("monthly profit includes fixed fees multiplied by payment count", () => {
    expect(profitProjection(0.022, 0.025, 0.003, 100000, 0.003, 0.3, 1000)).toEqual({ spreadPct: expect.closeTo(0.6), serviceProfit: 600, feeProfit: 900, fxProfit: 300 });
    expect(profitProjection(0.022, 0.025, 0.003, 100000, 0.003, 0.3, 2000).feeProfit).toBe(1200);
  });
  it("rejects combined charges greater than the transaction", () => {
    expect(() => paymentFees(1, 0.022, 0.025, 0.003, 2)).toThrow();
  });
  it("rejects negative and nonfinite service fees", () => {
    expect(() => paymentFees(500, 0.022, 0.025, -0.003, 0)).toThrow();
    expect(() => paymentFees(500, 0.022, 0.025, 0.003, -0.3)).toThrow();
    expect(() => paymentFees(500, 0.022, 0.025, NaN)).toThrow();
  });
});