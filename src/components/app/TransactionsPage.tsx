import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { merchantDashboardQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { SplitDrawer } from "./SplitDrawer";
import { StatusBadge, downloadStatementCsv, type Order } from "./shared";

const route = getRouteApi("/");

export function TransactionsPage() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [selected, setSelected] = useState<Order | null>(null);

  const outlets = Array.from(new Set(data.orders.map((o) => o.outlet_name ?? "—")));
  const rows = data.orders.filter((o) =>
    (!search.outlet || o.outlet_name === search.outlet) &&
    (!search.terminal || o.terminal_type === search.terminal) &&
    (!search.status || o.settlement_status === search.status));

  const setFilter = (key: "outlet" | "terminal" | "status", value: string | undefined) =>
    navigate({ search: (prev) => { const next = { ...prev }; delete next[key]; return value ? { ...next, [key]: value } : next; } });

  const group = (key: "outlet" | "terminal" | "status", allLabel: string, opts: { v: string; label: string }[]) => (
    <div role="group" className="flex flex-wrap gap-1.5">
      {[{ v: "", label: allLabel }, ...opts].map((o) => {
        const active = (search[key] ?? "") === o.v;
        return (
          <button key={o.v || "all"} onClick={() => setFilter(key, o.v || undefined)} aria-pressed={active}
            className={cn("rounded-full px-3 py-1 text-xs font-medium", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}>{o.label}</button>
        );
      })}
    </div>
  );

  return (
    <BentoCard>
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
        <div className="space-y-2">
          {group("outlet", t("allOutlets"), outlets.map((o) => ({ v: o, label: o })))}
          {group("terminal", t("allTypes"), [{ v: "POS", label: "POS" }, { v: "ONLINE", label: "ONLINE" }])}
          {group("status", t("allStatus"), [{ v: "PENDING", label: t("pending") }, { v: "SETTLED", label: t("settled") }])}
        </div>
        <button onClick={() => downloadStatementCsv(rows)} className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
          <Download className="size-3.5" />{t("exportCsv")}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th className="py-2 font-medium">{t("orderNo")}</th>
              <th className="py-2 font-medium">{t("outletTerminal")}</th>
              <th className="py-2 font-medium">{t("channel")}</th>
              <th className="py-2 text-right font-medium">{t("amount")}</th>
              <th className="py-2 text-right font-medium">{t("rate")}</th>
              <th className="py-2 text-right font-medium">{t("fee")}</th>
              <th className="py-2 text-right font-medium">{t("netToMerchant")}</th>
              <th className="py-2 pl-4 font-medium">{t("status")}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((o) => (
              <tr key={o.id} onClick={() => setSelected(o)} className="cursor-pointer border-b border-border/60 hover:bg-muted/50">
                <td className="py-3 font-medium text-foreground">{o.order_no}</td>
                <td className="py-3"><span className="block text-foreground">{o.outlet_name}</span><span className="text-xs text-muted-foreground">{o.terminal_id}</span></td>
                <td className="py-3 text-foreground">{o.channel_code}</td>
                <td className="py-3 text-right font-semibold text-foreground">{o.tx_amount.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{o.tx_currency}</span></td>
                <td className="py-3 text-right text-muted-foreground">{(o.snap_merchant_rate * 100).toFixed(2)}%</td>
                <td className="py-3 text-right text-muted-foreground">−{o.merchant_fee_amt.toFixed(2)}</td>
                <td className="py-3 text-right font-semibold text-foreground">{o.merchant_net_amt.toFixed(2)}</td>
                <td className="py-3 pl-4"><StatusBadge status={o.settlement_status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("noRows")}</p>}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">{t("gstNote")}</p>
      <SplitDrawer order={selected} onClose={() => setSelected(null)} />
    </BentoCard>
  );
}
