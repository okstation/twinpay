import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { splitGst } from "@/lib/gst";
import { cn } from "@/lib/utils";
import { CreditCard, Globe } from "lucide-react";
import { merchantDashboardQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { BentoCard, Placeholder } from "./Card";
import { Money } from "./Money";

const route = getRouteApi("/");

export function MerchantView() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const sorted = [...data.ledgers].sort((a, b) => (a.currency === "SGD" ? -1 : b.currency === "SGD" ? 1 : a.currency.localeCompare(b.currency)));
  const [primary, ...others] = sorted;
  const { outlet } = route.useSearch();
  const navigate = route.useNavigate();
  const outlets = Array.from(new Set(data.orders.map((o) => o.outlet_name ?? "—")));
  const orders = outlet ? data.orders.filter((o) => o.outlet_name === outlet) : data.orders;
  const chip = (label: string, value: string | undefined) => (
    <button
      key={label}
      onClick={() => navigate({ search: (prev) => { const { outlet: _o, ...rest } = prev; return value ? { ...rest, outlet: value } : rest; } })}
      aria-pressed={outlet === value}
      className={cn(
        "whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors",
        outlet === value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
      {primary && (
        <BentoCard title={`${t("available")} · ${primary.currency}`} className="md:col-span-4">
          <Money value={primary.available_balance} currency={primary.currency} />
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-4">
            <div>
              <p className="mb-1 text-xs text-muted-foreground">{t("pending")}</p>
              <Money value={primary.pending_balance} currency={primary.currency} size="md" />
            </div>
            <div>
              <p className="mb-1 text-xs text-muted-foreground">{t("frozen")}</p>
              <Money value={primary.frozen_balance} currency={primary.currency} size="md" />
            </div>
          </div>
        </BentoCard>
      )}
      <BentoCard title={t("balances")} className="md:col-span-2">
        <ul className="space-y-3">
          {others.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2">
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{l.currency}</span>
              <Money value={l.available_balance} currency={l.currency} size="md" />
            </li>
          ))}
        </ul>
      </BentoCard>

      <BentoCard title={t("recent")} className="md:col-span-4">
        <div className="-mt-1 mb-3 flex gap-2 overflow-x-auto">
          {chip(t("allOutlets"), undefined)}
          {outlets.map((o) => chip(o, o))}
        </div>
        <ul className="divide-y divide-border">
          {orders.map((o) => {
            const g = splitGst(o.merchant_fee_amt);
            return (
            <li key={o.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3">
              <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
                {o.terminal_type === "POS" ? <CreditCard className="size-4" /> : <Globe className="size-4" />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{o.channel_code}</p>
                <p className="truncate text-xs text-muted-foreground tabular-nums">
                  {o.outlet_name} · {o.terminal_id} · {o.order_no}
                </p>
                <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                  {t("fee")} {o.merchant_fee_amt.toFixed(2)} ({(o.snap_merchant_rate * 100).toFixed(1)}%) = {t("feeNet")} {g.net.toFixed(2)} + {t("gst")} {g.gst.toFixed(2)}
                </p>
              </div>
              <div className="text-right">
                <Money value={o.merchant_net_amt} currency={o.tx_currency} size="sm" />
                <p className={o.settlement_status === "PENDING" ? "text-[11px] text-warning" : "text-[11px] text-success"}>
                  {t(o.settlement_status === "PENDING" ? "pending" : "settled")}
                </p>
              </div>
            </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[11px] text-muted-foreground">{t("gstNote")}</p>
      </BentoCard>
      <div className="flex flex-col gap-4 md:col-span-2">
        <BentoCard title={t("fx")} className="flex-1"><Placeholder label={t("comingSoon")} /></BentoCard>
        <BentoCard title={t("payouts")} className="flex-1"><Placeholder label={t("comingSoon")} /></BentoCard>
      </div>
    </div>
  );
}
