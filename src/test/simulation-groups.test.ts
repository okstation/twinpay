import { describe, expect, it } from "vitest";
import { CHANNEL_GROUPS, eligibleChannels, presetCounts, presetPricing } from "@/lib/global-regions";
import { activeSimulationDraft, previewSimulation, simulationDraftSchema, type SimulationDraft } from "@/lib/simulation-batch";

const counts = presetCounts("SG", "SGD", "ALL");
const draft: SimulationDraft = {
  merchantName: "Channel Selection Merchant", merchantCode: "TPGROUP", uen: "REG123", contactName: "Operations",
  phone: "+65 55550000", email: "channels@example.com", bankName: "DBS", accountName: "Merchant", accountNo: "123456", swift: "",
  country: "SG", currency: "SGD", paymentMode: "ALL", amountMode: "fixed", amountMin: 500, amountMax: 500,
  count: Object.values(counts).reduce((sum, n) => sum + n, 0), channels: Object.keys(counts), channelCounts: counts,
  channelPricing: presetPricing("SG", "SGD", "ALL"), from: "2026-12-01", to: "2026-12-06",
  refundCount: 0, refundPercent: 100, refundReason: "订单取消",
};
const now = new Date("2026-12-06T13:00:00Z");

describe("支付渠道分组开关", () => {
  it.each(CHANNEL_GROUPS)("关闭%s会排除其笔数、费率和生成订单", group => {
    const disabledKeys = eligibleChannels("SG", "SGD", "ALL").filter(row => row.group === group).map(row => row.key);
    const selected = activeSimulationDraft(draft, [group]);
    expect(disabledKeys.length).toBeGreaterThan(0);
    expect(selected.count).toBe(draft.count - disabledKeys.length);
    for (const key of disabledKeys) {
      expect(selected.channelCounts).not.toHaveProperty(key);
      expect(selected.channelPricing).not.toHaveProperty(key);
      expect(selected.channels).not.toContain(key);
    }
    const rows = previewSimulation(selected, 42, now);
    expect(rows).toHaveLength(selected.count);
    expect(rows.some(row => disabledKeys.includes(row.channel))).toBe(false);
  });
  it("关闭分组无需填写该组费率或笔数", () => {
    const input = { ...draft, channelCounts: { ...counts, "Visa · ONLINE": NaN },
      channelPricing: { ...draft.channelPricing, "Visa · ONLINE": { upstream: NaN, merchant: NaN, service: NaN, fixed: NaN, fx: NaN } } };
    expect(simulationDraftSchema.safeParse(activeSimulationDraft(input, ["国际卡"])).success).toBe(true);
    expect(simulationDraftSchema.safeParse(activeSimulationDraft(input, [])).success).toBe(false);
  });
  it("重新开启保留原笔数与自定义费率", () => {
    const input = { ...draft, channelCounts: { ...counts, "Visa · ONLINE": 3 },
      channelPricing: { ...draft.channelPricing, "Visa · ONLINE": { upstream: 0.01, merchant: 0.025, service: 0.005, fixed: 8, fx: 0.002 } } };
    activeSimulationDraft(input, ["国际卡"]);
    const restored = activeSimulationDraft(input, []);
    expect(restored.channelCounts?.["Visa · ONLINE"]).toBe(3);
    expect(restored.channelPricing?.["Visa · ONLINE"]?.fixed).toBe(8);
    expect(restored.count).toBe(draft.count + 2);
  });
  it("全部关闭禁止生成空批次", () => {
    const selected = activeSimulationDraft(draft, [...CHANNEL_GROUPS]);
    expect(selected.count).toBe(0);
    expect(selected.channels).toEqual([]);
    expect(simulationDraftSchema.safeParse(selected).success).toBe(false);
  });
  it("关闭后仍按有效总笔数校验退款上限", () => {
    const input = { ...draft, refundCount: 9 };
    const selected = activeSimulationDraft(input, ["国际卡", "手机钱包", "跨境钱包", "本地转账", "本地卡"]);
    expect(selected.count).toBe(2);
    expect(simulationDraftSchema.safeParse(selected).success).toBe(false);
  });
});