type Order = { tx_amount: number; merchant_net_amt: number; upstream_fee_amt: number; agent_profit_amt: number };

/** Breaks a transaction into the three split legs with their share of the gross amount. */
export function splitLegs(o: Order) {
  const pct = (v: number) => (o.tx_amount ? (v / o.tx_amount) * 100 : 0);
  return {
    net: { amount: o.merchant_net_amt, pct: pct(o.merchant_net_amt) },
    upstream: { amount: o.upstream_fee_amt, pct: pct(o.upstream_fee_amt) },
    platform: { amount: o.agent_profit_amt, pct: pct(o.agent_profit_amt) },
  };
}

export function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => {
    const s = String(c);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");
}

/** Mirrors simulate_payment: service charges are included once in the total merchant fee. */
export function paymentFees(amount: number, upstreamRate: number, merchantRate: number, serviceRate = 0, fixedFee = 0) {
  if (![amount, upstreamRate, merchantRate, serviceRate, fixedFee].every(Number.isFinite) || amount <= 0 || [upstreamRate, merchantRate, serviceRate, fixedFee].some((v) => v < 0)) throw new Error("Invalid fees");
  const round = (v: number) => Math.round(v * 10000) / 10000;
  const upstreamFee = round(amount * upstreamRate);
  const serviceFee = round(amount * serviceRate + fixedFee);
  const merchantFee = round(round(amount * merchantRate) + serviceFee);
  if (merchantFee > amount || merchantFee < upstreamFee) throw new Error("Invalid fees");
  return { upstreamFee, serviceFee, merchantFee, merchantNet: round(amount - merchantFee), agentProfit: round(merchantFee - upstreamFee) };
}

/** Agent monthly projection includes percentage service charges and fixed fees per payment. */
export function profitProjection(upstreamRate: number, merchantRate: number, fxRate: number, monthlyVolume: number, serviceRate = 0, fixedFee = 0, monthlyCount = 0) {
  const spread = merchantRate - upstreamRate + serviceRate;
  return {
    spreadPct: spread * 100,
    serviceProfit: Math.round((monthlyVolume * serviceRate + monthlyCount * fixedFee) * 100) / 100,
    feeProfit: Math.round((monthlyVolume * spread + monthlyCount * fixedFee) * 100) / 100,
    fxProfit: Math.round(monthlyVolume * fxRate * 100) / 100,
  };
}
