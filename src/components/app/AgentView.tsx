import { useSuspenseQuery } from "@tanstack/react-query";
import { useAgentOverviewOptions } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { BentoCard } from "./Card";
import { Money } from "./Money";
import { agentFinancials, currencyTotals } from "@/lib/agent-financials";

export function AgentView() {
  const { t, lang } = useI18n();
  const { data } = useSuspenseQuery(useAgentOverviewOptions());
  const names = new Map(data.merchants.map((m) => [m.id, m.merchant_name]));
  const { gmv, feeProfit, fxProfit, netProfit } = agentFinancials(data.orders, data.withdrawals);
  const foreignVolumes = currencyTotals(data.orders.filter(o => o.tx_currency !== "SGD"), o => o.tx_currency, o => o.tx_amount);

  const stats = [
    { k: "gmv" as const, v: gmv },
    { k: "feeSpread" as const, v: feeProfit },
    { k: "fxSpread" as const, v: fxProfit },
    { k: "netProfit" as const, v: netProfit },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      {stats.map((s) => (
        <BentoCard key={s.k} title={t(s.k)}><Money value={s.v} currency="SGD" size="md" /></BentoCard>
      ))}
      {foreignVolumes.length > 0 && <div className="flex gap-6 px-1 text-xs text-muted-foreground md:col-span-4">{foreignVolumes.map(v => <span key={v.currency}>{v.currency} GMV · {v.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>)}</div>}
      <BentoCard title={t("profitBreakdown")} className="md:col-span-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] table-fixed text-sm tabular-nums">
            <colgroup><col className="w-[170px]" /><col className="w-[185px]" /><col className="w-[140px]" /><col className="w-[105px]" /><col className="w-[110px]" /><col className="w-[125px]" /><col className="w-[135px]" /><col className="w-[130px]" /></colgroup>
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
              {data.orders.map((o) => (
                <tr key={o.id} className="border-b border-border/60">
                  <td className="py-2.5 font-medium text-foreground">{o.order_no}</td>
                  <td className="truncate py-2.5 pr-5 text-muted-foreground" title={names.get(o.merchant_id ?? "") ?? "—"}>{names.get(o.merchant_id ?? "") ?? "—"}</td>
                  <td className="py-2.5 text-foreground">{o.channel_code}</td>
                  <td className="py-2.5 text-right font-semibold text-foreground">{o.tx_amount.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{o.tx_currency}</span></td>
                  <td className="py-2.5 text-right text-muted-foreground">{(o.snap_upstream_rate * 100).toFixed(2)}% · {o.upstream_fee_amt.toFixed(2)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-foreground">{o.service_fee_amt.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{o.tx_currency}</span><span className="block text-[11px] font-normal text-muted-foreground">{(o.snap_service_fee_rate * 100).toFixed(2)}% + {o.snap_fixed_fee.toFixed(2)}</span></td>
                  <td className="py-2.5 text-right text-muted-foreground">{(o.snap_merchant_rate * 100).toFixed(2)}% · {(o.merchant_fee_amt - o.service_fee_amt).toFixed(2)}</td>
                  <td className="py-2.5 text-right font-semibold text-success">+{o.agent_profit_amt.toFixed(2)} <span className="text-xs font-normal">{o.tx_currency}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </BentoCard>
      <p className="px-1 text-[11px] text-muted-foreground md:col-span-4">{lang === "en" ? "SGD reporting · FX profit converted using each payout's original base rate. Order profits retain original fee snapshots, including percentage and fixed service fees." : "SGD 汇总口径 · 汇兑收益按各提现单原始基准汇率折算；单笔利润采用原始费率快照，包含服务费与单笔手续费。"}</p>
    </div>
  );
}
