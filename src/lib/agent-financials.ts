type Payment = { tx_currency: string; tx_amount: number; agent_profit_amt: number };
type Withdrawal = { fx_profit_amt: number; base_fx_rate: number };

/** Report SGD totals without adding incomparable currency amounts. */
export function agentFinancials(orders: readonly Payment[], withdrawals: readonly Withdrawal[]) {
  const sgd = orders.filter(order => order.tx_currency === "SGD");
  const gmv = sgd.reduce((sum, order) => sum + order.tx_amount, 0);
  const feeProfit = sgd.reduce((sum, order) => sum + order.agent_profit_amt, 0);
  // Withdrawal FX profit is stored in target currency; convert each snapshot back to SGD.
  const fxProfit = withdrawals.reduce((sum, withdrawal) => sum + (withdrawal.base_fx_rate > 0 ? withdrawal.fx_profit_amt / withdrawal.base_fx_rate : 0), 0);
  return { gmv, feeProfit, fxProfit, netProfit: feeProfit + fxProfit };
}

export function currencyTotals<T>(rows: readonly T[], currency: (row: T) => string, amount: (row: T) => number) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(currency(row), (totals.get(currency(row)) ?? 0) + amount(row));
  return [...totals.entries()].map(([currency, amount]) => ({ currency, amount }));
}
