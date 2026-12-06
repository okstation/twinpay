import { beforeEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";

const mocks = vi.hoisted(() => ({ eq: vi.fn(), maybeSingle: vi.fn(), select: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { loadPaymentSimulation } from "@/lib/payment-simulations.server";

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  const chain = { select: mocks.select, eq: mocks.eq, maybeSingle: mocks.maybeSingle };
  mocks.from.mockReturnValue(chain); mocks.select.mockReturnValue(chain); mocks.eq.mockReturnValue(chain);
});

describe("独立模拟商户读取", () => {
  it("同时校验商户数据标识和访问凭证，不能只凭商户编号读取", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(loadPaymentSimulation({ id: "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa", token: "a".repeat(64) })).rejects.toThrow("模拟数据不可用");
    expect(mocks.eq).toHaveBeenCalledWith("id", "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa");
    expect(mocks.eq).toHaveBeenCalledWith("access_hash", expect.stringMatching(/^[a-f0-9]{64}$/));
  });
  it("只返回当前模拟商户的资料、订单与余额", async () => {
    const payload = { merchant: { id: "merchant-a", merchant_code: "TP_A" }, orders: [{ id: "order-a", merchant_id: "merchant-a", order_no: "TP_A_1", tx_amount: 100 }], ledgers: [{ pending_balance: 99 }], fees: [], withdrawals: [] };
    mocks.maybeSingle.mockResolvedValue({ data: { payload }, error: null });
    const result = await loadPaymentSimulation({ id: "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa", token: "b".repeat(64) });
    expect(result.merchant.id).toBe("merchant-a");
    expect(result.orders[0]?.id).toBe("order-a");
    expect(result.orders[0]?.merchant_id).toBe("merchant-a");
    expect(result.orders[0]?.tx_amount).toBe(100);
    expect(result.ledgers[0]?.pending_balance).toBe(99);
    expect(result.refunds).toEqual([]);
    expect(result.orders).toHaveLength(1);
  });
  it("同一商户的退款金额和原订单关联读取后保持不变", async () => {
    const payload = { merchant: { id: "merchant-a", merchant_code: "TP_A" }, orders: [], ledgers: [], fees: [], withdrawals: [], refunds: [{ payment_order_id: "order-a", original_order_no: "TP1", refund_amount: 125, fee_refund_amt: 3.75, net_deduct_amt: 121.25, status: "SUCCESS" }] };
    mocks.maybeSingle.mockResolvedValue({ data: { payload }, error: null });
    const result = await loadPaymentSimulation({ id: "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa", token: "b".repeat(64) });
    expect(result.refunds[0]?.payment_order_id).toBe("order-a");
    expect(result.refunds[0]?.refund_amount).toBe(125);
    expect(result.refunds[0]?.fee_refund_amt).toBe(3.75);
    expect(result.refunds[0]?.net_deduct_amt).toBe(121.25);
  });
});