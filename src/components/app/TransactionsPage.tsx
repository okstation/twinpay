import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { Download, Search } from "lucide-react";
import { merchantDashboardQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { SplitDrawer } from "./SplitDrawer";
import { TxTable, downloadStatementCsv, type Order } from "./shared";

const route = getRouteApi("/");
type FilterKey = "q" | "terminal" | "channel" | "status";

export function TransactionsPage() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [selected, setSelected] = useState<Order | null>(null);
  const [q, setQ] = useState(search.q ?? "");

  const channels = Array.from(new Set(data.orders.map((o) => o.channel_code)));
  const rows = data.orders.filter((o) =>
    (!search.q || o.order_no.toLowerCase().includes(search.q.toLowerCase())) &&
    (!search.terminal || o.terminal_type === search.terminal) &&
    (!search.channel || o.channel_code === search.channel) &&
    (!search.status || o.settlement_status === search.status));

  const setFilter = (key: FilterKey, value: string | undefined) =>
    navigate({ search: (prev) => { const next = { ...prev }; delete next[key]; return value ? { ...next, [key]: value } : next; } });

  const group = (key: Exclude<FilterKey, "q">, label: string, allLabel: string, opts: { v: string; label: string }[]) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[11px] text-muted-foreground">{label}</span>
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
      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-3">
          <form onSubmit={(e) => { e.preventDefault(); setFilter("q", q.trim() || undefined); }} className="flex max-w-sm items-center gap-2 rounded-full border border-input bg-card px-3">
            <Search className="size-4 text-muted-foreground" />
            <input aria-label={t("searchOrder")} value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setFilter("q", undefined); }}
              placeholder={t("searchOrder")} className="w-full bg-transparent py-2 text-sm outline-hidden" />
          </form>
          {group("terminal", t("termType"), t("allTypes"), [{ v: "POS", label: t("posMachine") }, { v: "ONLINE", label: t("website") }])}
          {group("channel", t("channel"), t("allChannels"), channels.map((c) => ({ v: c, label: c })))}
          {group("status", t("status"), t("allStatus"), [{ v: "SETTLED", label: t("settled") }, { v: "PENDING", label: t("inTransit") }])}
        </div>
        <button onClick={() => downloadStatementCsv(rows)} className="inline-flex h-fit items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
          <Download className="size-3.5" />{t("exportCsv")}
        </button>
      </div>
      <TxTable rows={rows} onSelect={setSelected} />
      <p className="mt-3 text-[11px] text-muted-foreground">{t("gstNote")}</p>
      <SplitDrawer order={selected} onClose={() => setSelected(null)} />
    </BentoCard>
  );
}
