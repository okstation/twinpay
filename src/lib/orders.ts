export type OrderStatus = "SUCCESS" | "REFUNDING" | "PARTIAL_REFUND" | "REFUNDED";
export type RefundLite = { payment_order_id: string | null; refund_amount: number; status: string };

export function refundTotals(orderId: string, refunds: RefundLite[]) {
  let refunded = 0, refunding = 0;
  for (const r of refunds) {
    if (r.payment_order_id !== orderId) continue;
    if (r.status === "SUCCESS") refunded += r.refund_amount;
    else if (r.status === "PROCESSING") refunding += r.refund_amount;
  }
  return { refunded: round2(refunded), refunding: round2(refunding) };
}

/** Refund in progress wins; otherwise full vs partial by successful refunds. */
export function orderStatus(amount: number, t: { refunded: number; refunding: number }): OrderStatus {
  if (t.refunding > 0) return "REFUNDING";
  if (t.refunded >= amount) return "REFUNDED";
  if (t.refunded > 0) return "PARTIAL_REFUND";
  return "SUCCESS";
}

/** Failed refunds free the amount again. */
export const refundable = (amount: number, t: { refunded: number; refunding: number }) => round2(amount - t.refunded - t.refunding);

const round2 = (n: number) => Math.round(n * 100) / 100;
