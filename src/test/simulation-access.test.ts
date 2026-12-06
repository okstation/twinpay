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
    const payload = { merchant: { merchant_code: "SIM_A" }, orders: [{ order_no: "SIM_A_1" }], ledgers: [{ pending_balance: 99 }], fees: [], withdrawals: [] };
    mocks.maybeSingle.mockResolvedValue({ data: { payload }, error: null });
    const result = await loadPaymentSimulation({ id: "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa", token: "b".repeat(64) });
    expect(result).toEqual(payload);
    expect(result.orders).toHaveLength(1);
    expect(result.merchant.merchant_code).toBe("SIM_A");
  });
});