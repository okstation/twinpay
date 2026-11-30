import { describe, expect, it } from "vitest";
import { SIMULATED_PAYMENT } from "@/lib/payment-simulation";

describe("Dock payment simulation", () => {
  it("requests exactly 500 SGD through Alipay+ for the existing demo merchant", () => {
    expect(SIMULATED_PAYMENT).toEqual({
      p_merchant_code: "SG88001", p_amount: 500, p_channel: "Alipay+", p_currency: "SGD",
    });
  });
});
