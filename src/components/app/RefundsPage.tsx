import { useState } from "react";
import { Button } from "@/components/ui/button";
import { currencyDecimals, marketSnapshot, resolveReportCurrency, rowsInCurrency } from "@/lib/global-regions";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { Download, Info, Search } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";
import { useMerchantDashboardOptions, useMerchantRefundsOptions } from "@/lib/merchant-queries";
import { useI18n, type TKey } from "@/lib/i18n";
import { toCsv } from "@/lib/split";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { FloatingPanel } from "./FloatingPanel";
import { Money } from "./Money";
import { fmtTime } from "./shared";

type Refund = Database["public"]["Tables"]["refund_orders"]["Row"];
const route = getRouteApi("/");

const STATUS: Record<string, { key: TKey; cls: string; dot: string }> = {
  SUCCESS: { key: "rfSuccess", cls: "bg-success/10 text-success", dot: "bg-success" },
  PROCESSING: { key: "rfPending", cls: "bg-warning/10 text-warning", dot: "bg-warning" },
  FAILED: { key: "rfFailed", cls: "bg-destructive/10 text-destructive", dot: "bg-destructive" },
};

function RefundBadge({ status, onDark = false }: { status: string; onDark?: boolean }) {
  const { t } = useI18n();
  const s = STATUS[status] ?? STATUS["PROCESSING"];
  if (!s) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium", onDark ? "bg-ink-foreground/10 text-ink-foreground/90" : s.cls)}>
      <span className={cn("size-1.5 rounded-full", onDark ? "bg-ink-foreground/80" : s.dot)} />{t(s.key)}
    </span>
  );
}

function downloadRefundsCsv(rows: Refund[]) {
  const csv = toCsv([
    ["refund_no", "original_order_no", "created_at", "completed_at", "currency", "original_amount", "refund_amount", "fee_returned", "net_deducted", "reason", "status", "country", "payment_mode", "channel"],
    ...rows.map((r) => [r.refund_no, r.original_order_no, r.created_at ?? "", r.completed_at ?? "", r.currency, r.original_amount.toFixed(currencyDecimals(r.currency)),
      r.refund_amount.toFixed(currencyDecimals(r.currency)), r.fee_refund_amt.toFixed(4), r.net_deduct_amt.toFixed(4), r.reason, r.status, marketSnapshot(r).country, marketSnapshot(r).mode, marketSnapshot(r).method]),
  ]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  a.download = `TwinPay_refunds_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function RefundsPage() {
  const { t } = useI18n();
  const { data: allRefunds } = useSuspenseQuery(useMerchantRefundsOptions());
  const { data: dash } = useSuspenseQuery(useMerchantDashboardOptions());
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [q, setQ] = useState(search.q ?? "");
  const [selected, setSelected] = useState<Refund | null>(null);
  // Keeps the last opened refund so the card still shows its content while it fades out.
  const [shown, setShown] = useState<Refund | null>(null);

  const currencies = [...new Set(dash.orders.map(o => o.tx_currency))];
  const [chosenCurrency, setChosenCurrency] = useState<string | null>(null);
  const currency = resolveReportCurrency(currencies, chosenCurrency);
  const refunds = rowsInCurrency(allRefunds, currency, r => r.currency);
  const needle = search.q?.toLowerCase();
  const rows = refunds.filter((r) =>
    (!needle || r.refund_no.toLowerCase().includes(needle) || r.original_order_no.toLowerCase().includes(needle)) &&
    (!search.status || r.status === search.status));

  const ok = refunds.filter((r) => r.status === "SUCCESS");
  const refunded = ok.reduce((s, r) => s + r.refund_amount, 0);
  const gmv = rowsInCurrency(dash.orders, currency, o => o.tx_currency).reduce((s, o) => s + o.tx_amount, 0);
  const processing = refunds.filter((r) => r.status === "PROCESSING");

  const setFilter = (key: "q" | "status", value: string | undefined) =>
    navigate({ to: ".", search: (prev) => { const next = { ...prev }; delete next[key]; return value ? { ...next, [key]: value } : next; } });

  const stats = [
    { label: t("rfTotalCount"), node: <p className="text-3xl font-bold tabular-nums text-foreground">{refunds.length}</p> },
    { label: t("rfTotalAmt"), node: <Money value={refunded} currency={currency} size="md" /> },
    { label: t("rfFeeBack"), node: <Money value={ok.reduce((s, r) => s + r.fee_refund_amt, 0)} currency={currency} size="md" /> },
    { label: `${t("rfProcessing")} · ${processing.length}`, node: <Money value={processing.reduce((s, r) => s + r.refund_amount, 0)} currency={currency} size="md" /> },
    { label: t("rfRate"), node: <p className="text-3xl font-bold tabular-nums text-foreground">{gmv ? ((refunded / gmv) * 100).toFixed(2) : "0.00"}<span className="text-lg text-muted-foreground">%</span></p> },
  ];

  return (
    <div className="space-y-4">
      {currencies.length > 1 && <div className="flex flex-wrap gap-2" aria-label="退款币种">{currencies.map(c => <Button key={c} size="sm" variant={c === currency ? "default" : "outline"} aria-pressed={c === currency} onClick={() => setChosenCurrency(c)}>{c}</Button>)}</div>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {stats.map((s) => (
          <BentoCard key={s.label} className="p-5"><p className="mb-3 text-[11px] text-muted-foreground">{s.label}</p>{s.node}</BentoCard>
        ))}
      </div>
      <BentoCard>
        <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="space-y-3">
            <form onSubmit={(e) => { e.preventDefault(); setFilter("q", q.trim() || undefined); }} className="flex max-w-md items-center gap-2 rounded-full border border-input bg-card px-3">
              <Search className="size-4 text-muted-foreground" />
              <input aria-label={t("rfSearch")} value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setFilter("q", undefined); }}
                placeholder={t("rfSearch")} className="w-full bg-transparent py-2 text-sm outline-hidden" />
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-muted-foreground">{t("status")}</span>
              {[{ v: "", label: t("allStatus") }, ...Object.entries(STATUS).map(([v, s]) => ({ v, label: t(s.key) }))].map((o) => {
                const active = (search.status ?? "") === o.v;
                return <Button variant="ghost" size="sm" key={o.v || "all"} aria-pressed={active} onClick={() => setFilter("status", o.v || undefined)}
                  className={cn("rounded-full px-3 py-1 text-xs font-medium", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}>{o.label}</Button>;
              })}
            </div>
          </div>
          <button onClick={() => downloadRefundsCsv(rows)} className="inline-flex h-fit items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
            <Download className="size-3.5" />{t("rfExport")}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">{t("rfNo")}</th>
                <th className="py-2 font-medium">{t("rfOrigNo")}</th>
                <th className="py-2 text-right font-medium">{t("rfOrigAmt")}</th>
                <th className="py-2 text-right font-medium">{t("rfAmt")}</th>
                <th className="py-2 text-right font-medium">{t("rfFee")}</th>
                <th className="py-2 pl-6 font-medium">{t("rfReason")}</th>
                <th className="py-2 pl-4 font-medium">{t("status")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} onClick={() => { setShown(r); setSelected(r); }} className="cursor-pointer border-b border-border/60 hover:bg-muted/50">
                  <td className="py-3"><span className="block text-xs text-muted-foreground">{fmtTime(r.created_at)}</span><span className="font-medium text-foreground">{r.refund_no}</span></td>
                  <td className="py-3 text-muted-foreground">{r.original_order_no}</td>
                  <td className="py-3 text-right text-foreground">{r.original_amount.toFixed(currencyDecimals(r.currency))} <span className="text-xs text-muted-foreground">{r.currency}</span></td>
                  <td className="py-3 text-right font-bold text-destructive">−{r.refund_amount.toFixed(currencyDecimals(r.currency))}
                    <span className="block text-[11px] font-normal text-muted-foreground">{t(r.refund_amount >= r.original_amount ? "rfFull" : "rfPartial")}</span></td>
                  <td className="py-3 text-right text-success">{r.status === "FAILED" ? "—" : `+${r.fee_refund_amt.toFixed(2)}`}
                    <span className="block text-[11px] text-muted-foreground">{r.status === "FAILED" ? "" : `${((r.refund_amount / r.original_amount) * 100).toFixed(0)}%`}</span></td>
                  <td className="max-w-[180px] truncate py-3 pl-6 text-muted-foreground">{r.reason}</td>
                  <td className="py-3 pl-4"><RefundBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("rfNone")}</p>}
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted-foreground"><Info className="mt-0.5 size-3 shrink-0" />{t("rfFeeNote")}</p>
      </BentoCard>
      <FloatingPanel
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        title={t("rfDetail")}
        subtitle={shown?.refund_no}
      >
        {shown && <Detail r={shown} />}
      </FloatingPanel>
    </div>
  );
}

function Detail({ r }: { r: Refund }) {
  const { t } = useI18n();
  const failed = r.status === "FAILED";
  const pct = (r.refund_amount / r.original_amount) * 100;
  const lines: [string, string][] = [
    [t("rfOrigNo"), r.original_order_no],
    ["收款国家", marketSnapshot(r).country || "—"],
    ["收款方式", marketSnapshot(r).mode === "POS" ? "线下 POS" : "线上"],
    [t("rfOrigAmt"), `${r.original_amount.toFixed(currencyDecimals(r.currency))} ${r.currency}`],
    [t("rfAmt"), `−${r.refund_amount.toFixed(currencyDecimals(r.currency))} (${pct.toFixed(0)}%)`],
    [t("rfFee"), failed ? "—" : `+${r.fee_refund_amt.toFixed(2)}`],
    [t("rfDeduct"), failed ? "0.00" : `−${r.net_deduct_amt.toFixed(2)}`],
    [t("rfApplied"), fmtTime(r.created_at)],
    [t("rfDone"), fmtTime(r.completed_at)],
  ];
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-gradient-ink p-5 text-ink-foreground">
        <p className="mb-1 text-xs text-ink-foreground/60">{t("rfAmt")} · {t(pct >= 100 ? "rfFull" : "rfPartial")}</p>
        <Money value={r.refund_amount} currency={r.currency} inverse />
        <div className="mt-3"><RefundBadge status={r.status} onDark /></div>
      </div>
      <div>
        <div className="flex h-2 overflow-hidden rounded-full bg-muted">
          <div className="bg-destructive" style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
        <p className="mt-1.5 text-[11px] tabular-nums text-muted-foreground">{pct.toFixed(0)}% / {t("rfOrigAmt")}</p>
      </div>
      <dl className="overflow-hidden rounded-2xl border border-border/70 text-sm tabular-nums">
        {lines.map(([k, v], i) => (
          <div key={k} className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-2.5", i < lines.length - 1 && "border-b border-border/60")}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-medium text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="rounded-2xl bg-muted/70 p-4 text-xs text-muted-foreground">
        <p className="mb-1 font-medium text-foreground">{t("rfReason")}</p>
        <p>{r.reason}</p>
        <p className="mt-3">{failed ? t("rfFailNote") : t("rfFeeNote")}</p>
      </div>
    </div>
  );
}
