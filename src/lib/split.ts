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
