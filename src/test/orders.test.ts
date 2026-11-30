import { describe, expect, it } from "vitest";
import { orderStatus, refundTotals, refundable } from "@/lib/orders";

const refunds = [
  { payment_order_id: "a", refund_amount: 100, status: "SUCCESS" },
  { payment_order_id: "a", refund_amount: 50, status: "FAILED" },
  { payment_order_id: "b", refund_amount: 30, status: "PROCESSING" },
];
describe("order refund status", () => {
  it("partial refund ignores failed refunds", () => {
    const t = refundTotals("a", refunds);
    expect(t).toEqual({ refunded: 100, refunding: 0 });
    expect(orderStatus(500, t)).toBe("PARTIAL_REFUND");
    expect(refundable(500, t)).toBe(400);
  });
  it("refund in progress shows refunding and reserves amount", () => {
    const t = refundTotals("b", refunds);
    expect(orderStatus(200, t)).toBe("REFUNDING");
    expect(refundable(200, t)).toBe(170);
  });
  it("full refund and untouched order", () => {
    expect(orderStatus(100, { refunded: 100, refunding: 0 })).toBe("REFUNDED");
    expect(orderStatus(100, refundTotals("c", refunds))).toBe("SUCCESS");
  });
});
