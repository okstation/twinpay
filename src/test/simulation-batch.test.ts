import { describe, expect, it } from "vitest";
import { previewSimulation, SIMULATION_CHANNELS, type SimulationDraft } from "@/lib/simulation-batch";

const draft: SimulationDraft = {
  merchantName: "Example Merchant", merchantCode: "EXAMPLE", uen: "202318920W", contactName: "Example",
  phone: "+65 60000000", email: "example@example.com", bankName: "DBS", accountName: "Example Merchant", accountNo: "000000", swift: "DBSSSGSG",
  currency: "SGD", amountMode: "fixed", amountMin: 500, amountMax: 500, count: 10,
  from: "2026-12-01", to: "2026-12-06", channels: [...SIMULATION_CHANNELS],
  refundCount: 0, refundPercent: 100, refundReason: "订单取消",
};
const now = new Date("2026-12-06T13:04:00Z");

describe("模拟收款录入", () => {
  it("精确生成各支付渠道指定笔数并支持零笔渠道", () => {
    const channelCounts = { "PayNow QR": 15, "Alipay+": 8, "WeChat Pay": 10, "云闪付": 2, "Visa / Mastercard": 0 };
    const rows = previewSimulation({ ...draft, count: 35, channelCounts, channels: ["PayNow QR", "Alipay+", "WeChat Pay", "云闪付"] }, 42, now);
    expect(Object.fromEntries(SIMULATION_CHANNELS.map(channel => [channel, rows.filter(row => row.channel === channel).length]))).toEqual(channelCounts);
  });
  it("拒绝渠道笔数与总笔数不一致", () => {
    expect(() => previewSimulation({ ...draft, channelCounts: { "PayNow QR": 1, "Alipay+": 1, "WeChat Pay": 1, "云闪付": 1, "Visa / Mastercard": 1 } }, 42, now)).toThrow();
  });
  it("退款预录入为指定笔数的全额退款", () => {
    const rows = previewSimulation({ ...draft, refundCount: 3 }, 42, now);
    expect(rows.filter(row => row.refundAmount > 0)).toHaveLength(3);
    expect(rows.filter(row => row.refundAmount > 0).map(row => row.refundAmount)).toEqual([500, 500, 500]);
  });
  it("部分退款按录入比例计算", () => {
    expect(previewSimulation({ ...draft, refundCount: 1, refundPercent: 25 }, 42, now).find(row => row.refundAmount > 0)?.refundAmount).toBe(125);
  });
  it("退款笔数不超过收款笔数且允许零笔", () => {
    expect(() => previewSimulation({ ...draft, refundCount: 11 }, 42, now)).toThrow();
    expect(previewSimulation(draft, 42, now).filter(row => row.refundAmount > 0)).toHaveLength(0);
  });
  it("将录入的固定收款金额用于每一笔", () => {
    const rows = previewSimulation(draft, 42, now);
    expect(rows).toHaveLength(10);
    expect(rows.map(row => row.amount)).toEqual(Array(10).fill(500));
  });
  it("将收款时间分布在录入的日期跨度内", () => {
    const rows = previewSimulation(draft, 42, now);
    expect(rows.every(row => Date.parse(row.createdAt) >= Date.parse("2026-12-01T00:00:00+08:00") && Date.parse(row.createdAt) <= now.getTime())).toBe(true);
    expect(new Set(rows.map(row => row.createdAt.slice(0, 10))).size).toBeGreaterThan(1);
  });
  it("覆盖所有选择的支付方式，包括 WeChat Pay 和云闪付", () => {
    expect(new Set(previewSimulation(draft, 42, now).map(row => row.channel))).toEqual(new Set(SIMULATION_CHANNELS));
  });
  it("区间金额保持在输入上下限内且保留两位小数", () => {
    const rows = previewSimulation({ ...draft, amountMode: "range", amountMin: 60.25, amountMax: 359.75 }, 42, now);
    expect(rows.every(row => row.amount >= 60.25 && row.amount <= 359.75 && Math.abs(row.amount * 100 - Math.round(row.amount * 100)) < 0.0001)).toBe(true);
    expect(new Set(rows.map(row => row.amount)).size).toBeGreaterThan(1);
  });
  it("相同预览输入不会重新随机分配", () => {
    expect(previewSimulation(draft, 42, now)).toEqual(previewSimulation(draft, 42, now));
  });
  it("拒绝倒置日期或未来收款", () => {
    expect(() => previewSimulation({ ...draft, from: "2026-12-06", to: "2026-12-01" }, 42, now)).toThrow();
    expect(() => previewSimulation({ ...draft, to: "2026-12-07" }, 42, now)).toThrow("不能生成未来收款");
  });
});