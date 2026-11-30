import { describe, expect, it } from "vitest";
import { agentFinancials, currencyTotals } from "@/lib/agent-financials";
import { paymentFees, profitProjection } from "@/lib/split";

describe("Agent reporting", () => {
  it("aggregates stored payment profits rather than recalculating historical fees", () => {
    const totals = agentFinancials([{ tx_currency: "SGD", tx_amount: 500, agent_profit_amt: 1.5 }, { tx_currency: "SGD", tx_amount: 500, agent_profit_amt: 4 }], []);
    expect(totals).toEqual({ gmv: 1000, feeProfit: 5.5, fxProfit: 0, netProfit: 5.5 });
  });
  it("normalizes foreign payout profit snapshots to SGD before combining profit", () => {
    expect(agentFinancials([], [{ fx_profit_amt: 300, base_fx_rate: 5 }]).fxProfit).toBe(60);
  });
  it("does not combine SGD and USD payment principal into a mislabeled total", () => {
    expect(agentFinancials([{ tx_currency: "SGD", tx_amount: 500, agent_profit_amt: 1.5 }, { tx_currency: "USD", tx_amount: 500, agent_profit_amt: 1.5 }], []).gmv).toBe(500);
  });
  it("retains distinct pending currency totals", () => {
    expect(currencyTotals([{ currency: "SGD", amount: 500 }, { currency: "USD", amount: 100 }, { currency: "SGD", amount: 500 }], row => row.currency, row => row.amount)).toEqual([{ currency: "SGD", amount: 1000 }, { currency: "USD", amount: 100 }]);
  });
  it("matches the illustrative 2.2% cost and 2.5% merchant-rate comparison before additional service fees", () => {
    expect(paymentFees(500, 0.022, 0.025).agentProfit).toBe(1.5);
  });
  it("shows the requested monthly example without discarding configurable service fees", () => {
    const projection = profitProjection(0.022, 0.025, 0.003, 100000);
    expect(projection.feeProfit).toBe(300);
    expect(projection.fxProfit).toBe(300);
    expect(profitProjection(0.022, 0.025, 0.003, 100000, 0.003, 1, 1000).feeProfit).toBe(1600);
  });
});
