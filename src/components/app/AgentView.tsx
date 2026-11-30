import { useSuspenseQuery } from "@tanstack/react-query";
import { agentOverviewQuery } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { BentoCard } from "./Card";
import { Money } from "./Money";

export function AgentView() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(agentOverviewQuery());
  const names = new Map(data.merchants.map((m) => [m.id, m.merchant_name]));
  const sgd = data.orders.filter((o) => o.tx_currency === "SGD");
  const gmv = sgd.reduce((s, o) => s + o.tx_amount, 0);
  const feeProfit = sgd.reduce((s, o) => s + o.agent_profit_amt, 0);
  // fx_profit_amt is stored in the payout currency; convert back to SGD via the base rate.
  const fxProfit = data.withdrawals.reduce((s, w) => s + (w.base_fx_rate ? w.fx_profit_amt / w.base_fx_rate : 0), 0);

  const stats = [
    { k: "gmv" as const, v: gmv },
    { k: "feeSpread" as const, v: feeProfit },
    { k: "fxSpread" as const, v: fxProfit },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      {stats.map((s) => (
        <BentoCard key={s.k} title={t(s.k)}><Money value={s.v} currency="SGD" size="md" /></BentoCard>
      ))}
      <section className="rounded-2xl bg-gradient-ink p-6 text-ink-foreground shadow-dock">
        <p className="mb-4 text-sm text-ink-foreground/70">{t("netProfit")}</p>
        <Money value={feeProfit + fxProfit} currency="SGD" size="md" inverse />
      </section>
      <BentoCard title={t("profitBreakdown")} className="md:col-span-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">{t("orderNo")}</th>
                <th className="py-2 font-medium">{t("merchantCol")}</th>
                <th className="py-2 font-medium">{t("channel")}</th>
                <th className="py-2 text-right font-medium">{t("principal")}</th>
                <th className="py-2 text-right font-medium">{t("upstreamCost")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("serviceFee")}</th>
                <th className="py-2 text-right font-medium">{t("merchantRate")}</th>
                <th className="py-2 text-right font-medium">{t("agentEarn")}</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.slice(0, 30).map((o) => (
                <tr key={o.id} className="border-b border-border/60">
                  <td className="py-2.5 font-medium text-foreground">{o.order_no}</td>
                  <td className="max-w-48 truncate py-2.5 text-muted-foreground">{names.get(o.merchant_id ?? "") ?? "—"}</td>
                  <td className="py-2.5 text-foreground">{o.channel_code}</td>
                  <td className="py-2.5 text-right font-semibold text-foreground">{o.tx_amount.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{o.tx_currency}</span></td>
                  <td className="py-2.5 text-right text-muted-foreground">{(o.snap_upstream_rate * 100).toFixed(2)}% · {o.upstream_fee_amt.toFixed(2)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-foreground">{o.service_fee_amt.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{o.tx_currency}</span><span className="block text-[11px] font-normal text-muted-foreground">{(o.snap_service_fee_rate * 100).toFixed(2)}% + {o.snap_fixed_fee.toFixed(2)}</span></td>
                  <td className="py-2.5 text-right text-muted-foreground">{(o.snap_merchant_rate * 100).toFixed(2)}% · {(o.merchant_fee_amt - o.service_fee_amt).toFixed(2)}</td>
                  <td className="py-2.5 text-right font-semibold text-success">+{o.agent_profit_amt.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </BentoCard>
    </div>
  );
}
