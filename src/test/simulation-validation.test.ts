import { describe, expect, it } from "vitest";
import { simulationDraftErrorMessage, simulationDraftSchema, type SimulationDraft } from "@/lib/simulation-batch";

const valid: SimulationDraft = {
  merchantName: "Validation Merchant", merchantCode: "TPVALID", uen: "202612345Z", contactName: "Owner",
  phone: "+65 6555 0000", email: "owner@example.com", bankName: "DBS", accountName: "Validation Merchant",
  accountNo: "1234567890", swift: "DBSSSGSG", currency: "SGD", country: "SG", paymentMode: "ONLINE",
  amountMode: "fixed", amountMin: 100, amountMax: 100, count: 1, from: "2026-12-01", to: "2026-12-06",
  channels: ["PayNow · ONLINE"], channelCounts: { "PayNow · ONLINE": 1 },
  channelPricing: { "PayNow · ONLINE": { upstream: 0.003, merchant: 0.008, service: 0.003, fixed: 0.2, fx: 0.002 } },
  refundCount: 0, refundPercent: 100, refundReason: "订单取消",
};

function messageFor(input: SimulationDraft): string {
  const parsed = simulationDraftSchema.safeParse(input);
  if (parsed.success) throw new Error("Expected invalid simulation input");
  return simulationDraftErrorMessage(parsed.error);
}

describe("模拟收款中文校验", () => {
  it.each([
    ["merchantName", "请填写公司名称"],
    ["uen", "请填写UEN / 注册编号"],
    ["contactName", "请填写联系人"],
    ["accountName", "请填写账户名称"],
    ["accountNo", "请填写结算账号"],
  ] as const)("空白%s会指出具体字段", (field, expected) => {
    expect(messageFor({ ...valid, [field]: "   " })).toBe(expected);
  });

  it("空邮箱和无效邮箱都显示中文提示", () => {
    expect(messageFor({ ...valid, email: "" })).toBe("请输入有效的联系邮箱");
    expect(messageFor({ ...valid, email: "not-an-email" })).toBe("请输入有效的联系邮箱");
  });

  it("清空的金额不会泄露底层英文错误", () => {
    expect(messageFor({ ...valid, amountMin: Number.NaN })).toBe("请正确填写每笔收款金额");
  });
});
