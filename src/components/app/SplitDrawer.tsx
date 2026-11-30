import { ArrowRight, Building2, Landmark, Store } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useI18n } from "@/lib/i18n";
import { splitLegs } from "@/lib/split";
import { splitGst } from "@/lib/gst";
import { cn } from "@/lib/utils";
import { Money } from "./Money";
import { StatusBadge, type Order } from "./shared";

export function SplitDrawer({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet open={!!order} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {order && <Body order={order} t={t} />}
      </SheetContent>
    </Sheet>
  );
}

/** Compact split breakdown shown inline inside the transactions table's last column. */
export function SplitInline({ order: o }: { order: Order }) {
  const { t } = useI18n();
  const s = splitLegs(o);
  const g = splitGst(o.merchant_fee_amt);
  const legs = [
    { key: "net", label: t("netToMerchant"), leg: s.net, dot: "bg-success" },
    { key: "up", label: t("upstreamFee"), leg: s.upstream, dot: "bg-info" },
    { key: "pf", label: t("platformFee"), leg: s.platform, dot: "bg-warning" },
  ];
  const lines = [
    { k: `${t("merchantRate")} ${(o.snap_merchant_rate * 100).toFixed(2)}%`, v: (o.merchant_fee_amt - o.service_fee_amt).toFixed(2) },
    { k: `${t("serviceRate")} ${(o.snap_service_fee_rate * 100).toFixed(2)}%`, v: (o.service_fee_amt - o.snap_fixed_fee).toFixed(2) },
    { k: t("fixedServiceFee"), v: o.snap_fixed_fee.toFixed(2) },
    { k: t("totalMerchantFee"), v: o.merchant_fee_amt.toFixed(2), bold: true },
    { k: t("feeNet"), v: g.net.toFixed(2) },
    { k: t("gst"), v: g.gst.toFixed(2) },
  ];
  return (
    <div className="space-y-2 whitespace-normal text-[11px] tabular-nums">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
        {legs.map((l) => <div key={l.key} className={l.dot} style={{ width: `${Math.max(l.leg.pct, 1.5)}%` }} />)}
      </div>
      <ul className="space-y-1">
        {legs.map((l) => (
          <li key={l.key} className="flex items-baseline justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              <span className={cn("size-1.5 shrink-0 rounded-full", l.dot)} />
              <span className="truncate">{l.label}</span>
              <span className="shrink-0 text-[10px]">{l.leg.pct.toFixed(1)}%</span>
            </span>
            <span className="shrink-0 font-semibold text-foreground">{l.leg.amount.toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-0.5 border-t border-border/70 pt-1.5">
        {lines.map((l) => (
          <div key={l.k} className={cn("flex items-baseline justify-between gap-2", l.bold && "font-semibold text-foreground")}>
            <dt className="truncate text-muted-foreground">{l.k}</dt>
            <dd className="shrink-0">{l.v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Body({ order: o, t }: { order: Order; t: ReturnType<typeof useI18n>["t"] }) {
  const s = splitLegs(o);
  const g = splitGst(o.merchant_fee_amt);
  const legs = [
    { key: "net", label: t("netToMerchant"), icon: Store, leg: s.net, bar: "bg-success" },
    { key: "up", label: t("upstreamFee"), icon: Landmark, leg: s.upstream, bar: "bg-info" },
    { key: "pf", label: t("platformFee"), icon: Building2, leg: s.platform, bar: "bg-warning" },
  ];
  return (
    <>
      <SheetHeader>
        <SheetTitle>{t("splitDetail")}</SheetTitle>
        <SheetDescription className="tabular-nums">{o.order_no} · {o.outlet_name} · {o.terminal_id}</SheetDescription>
      </SheetHeader>
      <div className="space-y-5 px-4 pb-6">
        <div className="rounded-2xl bg-gradient-ink p-5 text-ink-foreground">
          <p className="mb-1 text-xs text-ink-foreground/60">{t("grossTotal")} · {o.channel_code}</p>
          <Money value={o.tx_amount} currency={o.tx_currency} inverse />
          <div className="mt-3"><StatusBadge status={o.settlement_status} /></div>
        </div>
        <div>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted">
            {legs.map((l) => <div key={l.key} className={l.bar} style={{ width: `${Math.max(l.leg.pct, 1.5)}%` }} />)}
          </div>
        </div>
        <ul className="space-y-2">
          {legs.map((l) => (
            <li key={l.key} className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3">
              <ArrowRight className="size-3.5 text-muted-foreground" />
              <span className="grid size-8 place-items-center rounded-lg bg-muted"><l.icon className="size-4 text-muted-foreground" /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{l.label}</p>
                <p className="text-xs tabular-nums text-muted-foreground">{l.leg.pct.toFixed(1)}%</p>
              </div>
              <Money value={l.leg.amount} currency={o.tx_currency} size="sm" />
            </li>
          ))}
        </ul>
        <dl className="divide-y divide-border rounded-xl border border-border text-xs tabular-nums">
          {([[t("txMerchantNo"), o.merchant_order_no], [t("txUpstreamNo"), o.upstream_order_no], [t("txTime"), o.created_at ? new Date(o.created_at).toLocaleString("en-CA", { hour12: false }) : null], [t("txRemark"), o.remark]] as const).map(([k, v]) => (
            <div key={k} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-4 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="truncate text-right font-medium text-foreground">{v ?? "—"}</dd></div>
          ))}
        </dl>
        <div className="rounded-xl bg-muted p-4 text-xs text-muted-foreground tabular-nums space-y-1">
          <p className="flex justify-between gap-3"><span>{t("merchantRate")} ({(o.snap_merchant_rate * 100).toFixed(2)}%)</span><span>{(o.merchant_fee_amt - o.service_fee_amt).toFixed(2)} {o.tx_currency}</span></p>
          <p className="flex justify-between gap-3"><span>{t("serviceRate")} ({(o.snap_service_fee_rate * 100).toFixed(2)}%)</span><span>{(o.service_fee_amt - o.snap_fixed_fee).toFixed(2)} {o.tx_currency}</span></p>
          <p className="flex justify-between gap-3"><span>{t("fixedServiceFee")}</span><span>{o.snap_fixed_fee.toFixed(2)} {o.tx_currency}</span></p>
          <p className="flex justify-between gap-3 font-semibold text-foreground"><span>{t("totalMerchantFee")}</span><span>{o.merchant_fee_amt.toFixed(2)} {o.tx_currency}</span></p>
          <p className="flex justify-between"><span>{t("feeNet")}</span><span>{g.net.toFixed(2)}</span></p>
          <p className="flex justify-between"><span>{t("gst")}</span><span>{g.gst.toFixed(2)}</span></p>
        </div>
      </div>
    </>
  );
}
