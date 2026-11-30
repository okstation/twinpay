import { Fragment, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { BadgeDollarSign, ChevronDown, CircleDollarSign, Download, Layers, ReceiptText, Undo2, WalletCards, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { merchantDashboardQuery, merchantRefundsQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { orderStatus, refundTotals, type OrderStatus } from "@/lib/orders";
import { toCsv } from "@/lib/split";
import { useI18n, type TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { Money } from "./Money";
import { ChannelBadge, fmtTime, type Order } from "./shared";

const route = getRouteApi("/");
type Row = Order & { status: OrderStatus | "PENDING_PAY"; refunded: number; refunding: number };
const STATUSES = ["SUCCESS", "PENDING_PAY", "REFUNDING", "PARTIAL_REFUND", "REFUNDED"] as const;
const STATUS_CLS: Record<string, string> = {
  SUCCESS: "bg-success/10 text-success", PENDING_PAY: "bg-muted text-muted-foreground", REFUNDING: "bg-warning/10 text-warning",
  PARTIAL_REFUND: "bg-info/10 text-info", REFUNDED: "bg-destructive/10 text-destructive",
};
const DEFAULT_WIDTHS = [56, 230, 100, 110, 110, 260, 110, 190, 210, 190, 150, 140, 170];

function Resizer({ i, onResize }: { i: number; onResize: (i: number, w: number) => void }) {
  const start = (e: React.PointerEvent<HTMLSpanElement>) => {
    e.preventDefault();
    const th = e.currentTarget.parentElement;
    if (!th) return;
    const x0 = e.clientX, w0 = th.getBoundingClientRect().width;
    const move = (ev: PointerEvent) => onResize(i, w0 + ev.clientX - x0);
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); document.body.style.cursor = ""; };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); document.body.style.cursor = "col-resize";
  };
  return <span role="separator" aria-orientation="vertical" aria-label="resize" title="resize" onPointerDown={start}
    className="absolute inset-y-3 right-0 z-10 w-3 cursor-col-resize touch-none before:absolute before:inset-y-0 before:left-1/2 before:w-px before:bg-input/80 before:transition-colors hover:before:bg-primary active:before:bg-primary motion-reduce:before:transition-none" />;
}
const inputCls = "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm outline-hidden focus:ring-2 focus:ring-ring/30";

export function TransactionsPage() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const { data: refunds } = useSuspenseQuery(merchantRefundsQuery(CURRENT_MERCHANT_CODE));
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const empty = { from: "", to: "", channel: "", status: "", q: "", mno: "", uno: "" };
  const [form, setForm] = useState({ ...empty, ...Object.fromEntries(Object.keys(empty).map((k) => [k, (search as Record<string, string | undefined>)[k] ?? ""])) });
  const [widths, setWidths] = useState(DEFAULT_WIDTHS);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const resize = (i: number, w: number) => setWidths((ws) => ws.map((x, j) => (j === i ? Math.max(48, w) : x)));

  const all: Row[] = data.orders.map((o) => { const tt = refundTotals(o.id, refunds); return { ...o, ...tt, status: orderStatus(o.tx_amount, tt) }; });
  const channels = Array.from(new Set(data.orders.map((o) => o.channel_code)));
  const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA") : "");
  const rows = all.filter((o) =>
    (!search.from || day(o.created_at) >= search.from) && (!search.to || day(o.created_at) <= search.to) &&
    (!search.channel || o.channel_code === search.channel) && (!search.status || o.status === search.status) &&
    (!search.q || o.order_no === search.q.trim()) &&
    (!search.mno || (o.merchant_order_no ?? "").toLowerCase().includes(search.mno.toLowerCase())) &&
    (!search.uno || (o.upstream_order_no ?? "").includes(search.uno)));

  const paid = rows.reduce((s, o) => s + o.tx_amount, 0);
  const refunded = rows.reduce((s, o) => s + o.refunded, 0);
  const stats: { key: TKey; icon: LucideIcon; tone: string; node: React.ReactNode }[] = [
    { key: "txNet", icon: CircleDollarSign, tone: "bg-primary/10 text-primary", node: <Money value={paid - refunded} currency="SGD" size="md" /> },
    { key: "txPaidAmt", icon: BadgeDollarSign, tone: "bg-success/10 text-success", node: <Money value={paid} currency="SGD" size="md" /> },
    { key: "txPaidCount", icon: Layers, tone: "bg-info/10 text-info", node: <span className="text-xl font-bold tabular-nums text-foreground">{rows.length.toLocaleString("en-US")}</span> },
    { key: "txRefunded", icon: Undo2, tone: "bg-destructive/10 text-destructive", node: <Money value={refunded} currency="SGD" size="md" /> },
    { key: "txRefunding", icon: WalletCards, tone: "bg-warning/10 text-warning", node: <Money value={rows.reduce((s, o) => s + o.refunding, 0)} currency="SGD" size="md" /> },
    { key: "txRefundOrders", icon: ReceiptText, tone: "bg-chart-1/10 text-chart-1", node: <span className="text-xl font-bold tabular-nums text-foreground">{rows.filter((o) => o.refunded + o.refunding > 0).length}</span> },
  ];

  const query = () => navigate({ to: ".", search: (prev) => {
    const next: Record<string, unknown> = { ...prev };
    for (const k of [...Object.keys(empty), "terminal"]) delete next[k];
    for (const [k, v] of Object.entries(form)) if (v.trim()) next[k] = v.trim();
    return next as typeof prev;
  } });
  const clear = () => { setForm(empty); navigate({ to: ".", search: { page: "transactions" } }); };

  const exportCsv = () => {
    const csv = toCsv([
      ["no", "platform_order_no", "status", "order_amount", "refund_amount", "merchant_name", "merchant_code", "channel", "merchant_order_no", "channel_order_no", "created_at", "outlet", "terminal_id", "fee", "net_amount", "notes", "currency", "merchant_rate", "service_fee_rate", "fixed_fee", "service_fee_amount"],
      ...rows.map((o, i) => [i + 1, o.order_no, o.status, o.tx_amount.toFixed(2), o.refunded.toFixed(2), data.merchant.merchant_name, data.merchant.merchant_code, o.channel_code,
        o.merchant_order_no ?? "", o.upstream_order_no ?? "", o.created_at ?? "", o.outlet_name ?? "", o.terminal_id ?? "", o.merchant_fee_amt.toFixed(2), o.merchant_net_amt.toFixed(2), o.remark ?? "", o.tx_currency,
        (o.snap_merchant_rate * 100).toFixed(2) + "%", (o.snap_service_fee_rate * 100).toFixed(2) + "%", o.snap_fixed_fee.toFixed(2), o.service_fee_amt.toFixed(2)]),
    ]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `TwinPay_transactions_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  };

  const field = (label: string, child: React.ReactNode) => (
    <label className="grid gap-1.5 text-[11px] font-medium text-muted-foreground">{label}{child}</label>
  );
  const text = (k: "q" | "mno" | "uno", label: TKey) => field(t(label),
    <input aria-label={t(label)} value={form[k]} placeholder={t("txInput")} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={inputCls} />);

  return (
    <div className="space-y-4">
      <BentoCard>
        <form onSubmit={(e) => { e.preventDefault(); query(); }} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
          <div className="sm:col-span-2">{field(t("txTime"),
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <input type="date" aria-label={t("txFrom")} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} className={inputCls} />
              <span className="text-xs">{t("txUntil")}</span>
              <input type="date" aria-label={t("txTo")} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} className={inputCls} />
            </div>)}</div>
          {field(t("channel"), <select aria-label={t("channel")} value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className={inputCls}>
            <option value="">{t("txAll")}</option>{channels.map((c) => <option key={c} value={c}>{c}</option>)}</select>)}
          {field(t("txStatus"), <select aria-label={t("txStatus")} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
            <option value="">{t("txAll")}</option>{STATUSES.map((s) => <option key={s} value={s}>{t(`st${s}` as TKey)}</option>)}</select>)}
          {text("q", "txPlatformNo")}
          {text("mno", "txMerchantNo")}
          {text("uno", "txUpstreamNo")}
          <div className="flex flex-wrap items-end gap-2 sm:col-span-2 xl:col-span-5">
            <Button type="submit">{t("txQuery")}</Button>
            <Button type="button" variant="ghost" className="rounded-full px-5" onClick={clear}>{t("txClear")}</Button>
            <Button type="button" onClick={exportCsv}><Download className="size-4" />{t("txExport")}</Button>
          </div>
        </form>
      </BentoCard>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 min-[1760px]:grid-cols-6">
        {stats.map((s) => (
          <BentoCard key={s.key} className="min-w-0 p-4">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5">
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", s.tone)}><s.icon className="size-4" /></span>
              <p className="truncate text-xs text-muted-foreground">{t(s.key)}</p>
            </div>
            <div className="mt-3 overflow-hidden">{s.node}</div>
          </BentoCard>
        ))}
      </div>

      <BentoCard className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="table-fixed text-sm tabular-nums" style={{ width: widths.reduce((a, b) => a + b, 0) }}>
            <colgroup>{widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
            <thead>
              <tr className="text-left text-xs text-subtle-foreground [&>th]:relative [&>th]:truncate [&>th]:px-3 [&>th]:py-4 [&>th]:font-medium [&>th:last-child]:sticky [&>th:last-child]:right-0 [&>th:last-child]:bg-card">
                <th>{t("txSeq")}<Resizer i={0} onResize={resize} /></th><th>{t("txPlatformNo")}<Resizer i={1} onResize={resize} /></th><th>{t("txOrderStatus")}<Resizer i={2} onResize={resize} /></th><th className="text-right">{t("txOrderAmt")}<Resizer i={3} onResize={resize} /></th><th className="text-right">{t("txRefundAmt")}<Resizer i={4} onResize={resize} /></th><th>{t("txMerchantName")}<Resizer i={5} onResize={resize} /></th><th>{t("txMerchantCode")}<Resizer i={6} onResize={resize} /></th><th>{t("channel")}<Resizer i={7} onResize={resize} /></th><th>{t("txMerchantNo")}<Resizer i={8} onResize={resize} /></th><th>{t("txUpstreamNo")}<Resizer i={9} onResize={resize} /></th><th>{t("txTime")}<Resizer i={10} onResize={resize} /></th><th>{t("txRemark")}<Resizer i={11} onResize={resize} /></th>
                <th className="sticky right-0 bg-card text-center">{t("txActions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o, i) => (
                <Fragment key={o.id}>
                <tr className={cn("hover:bg-muted/40 [&>td]:truncate [&>td]:px-3 [&>td]:py-4", expandedOrderId === o.id && "bg-accent/60 hover:bg-accent/60")}>
                  <td className="text-muted-foreground">{i + 1}</td>
                  <td className="font-medium text-foreground">{o.order_no}</td>
                  <td><span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", STATUS_CLS[o.status])}>{t(`st${o.status}` as TKey)}</span></td>
                  <td className="text-right text-foreground">{o.tx_amount.toFixed(2)}</td>
                  <td className={cn("text-right", o.refunded + o.refunding > 0 ? "text-destructive" : "text-muted-foreground")}>{(o.refunded + o.refunding).toFixed(2)}</td>
                  <td className="text-foreground" title={data.merchant.merchant_name}>{data.merchant.merchant_name}</td>
                  <td className="text-muted-foreground">{data.merchant.merchant_code}</td>
                  <td><ChannelBadge channel={o.channel_code} /></td>
                  <td className="font-mono text-xs text-foreground" title={o.merchant_order_no ?? undefined}>{o.merchant_order_no ?? "—"}</td>
                  <td className="font-mono text-xs text-muted-foreground">{o.upstream_order_no ?? "—"}</td>
                  <td className="text-muted-foreground">{fmtTime(o.created_at)}</td>
                  <td className="text-muted-foreground" title={o.remark ?? undefined}>{o.remark ?? "—"}</td>
                  <td className={cn("sticky right-0 text-center", expandedOrderId === o.id ? "bg-accent" : "bg-card")}>
                    <Button variant="link" size="sm" className="max-w-full px-0 text-xs font-semibold"
                      aria-expanded={expandedOrderId === o.id} aria-controls={`order-detail-${o.id}`}
                      onClick={() => setExpandedOrderId((current) => current === o.id ? null : o.id)}>
                      {t("txDetail")}<ChevronDown className={cn("transition-transform motion-reduce:transition-none", expandedOrderId === o.id && "rotate-180")} />
                    </Button>
                  </td>
                </tr>
                {expandedOrderId === o.id && (
                  <tr id={`order-detail-${o.id}`}>
                    <td colSpan={DEFAULT_WIDTHS.length} className="transaction-detail-cell bg-background">
                      <section aria-label={`${t("txDetail")} ${o.order_no}`} className="sticky left-4 ml-4 w-[min(72rem,calc(100vw-24rem))] max-w-full overflow-hidden rounded-xl border border-border bg-card">
                        <header className="flex items-center gap-3 border-b border-border px-6 py-4">
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary"><ReceiptText className="size-4" /></span>
                          <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm font-semibold text-foreground">
                            <span>{t("txDetail")}</span><span className="break-all font-mono text-xs font-normal text-muted-foreground">{o.order_no}</span>
                          </h2>
                        </header>
                        <dl className="grid grid-cols-3 gap-x-8 gap-y-5 px-6 py-5 text-sm">
                          {([
                            [t("txPlatformNo"), o.order_no],
                            [t("txMerchantNo"), o.merchant_order_no],
                            [t("txMerchantName"), data.merchant.merchant_name],
                            [t("txMerchantCode"), data.merchant.merchant_code],
                            [t("txOrderStatus"), t(`st${o.status}` as TKey)],
                            [t("channel"), o.channel_code],
                            [t("txOrderAmt"), `${o.tx_amount.toFixed(2)} ${o.tx_currency}`],
                            [t("txRefundAmt"), `${(o.refunded + o.refunding).toFixed(2)} ${o.tx_currency}`],
                            [t("txUpstreamNo"), o.upstream_order_no],
                            [t("txTime"), fmtTime(o.created_at)],
                            [t("outlet"), o.outlet_name],
                            [t("terminal"), o.terminal_id],
                            [t("txRemark"), o.remark],
                          ] as const).map(([label, value]) => (
                            <div key={label} className="min-w-0 space-y-1.5">
                              <dt className="text-xs text-muted-foreground">{label}</dt>
                              <dd className="break-words text-foreground">{value ?? "—"}</dd>
                            </div>
                          ))}
                        </dl>
                      </section>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("noRows")}</p>}
        </div>
        <p className="px-5 py-3 text-[11px] text-muted-foreground">{t("gstNote")}</p>
      </BentoCard>
    </div>
  );
}
