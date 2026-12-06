import { currencyDecimals, marketSnapshot } from "@/lib/global-regions";
import type { Database } from "@/integrations/supabase/types";
import { toCsv } from "@/lib/split";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type Order = Database["public"]["Tables"]["payment_orders"]["Row"];

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const pending = status === "PENDING";
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-border/60 bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
      <span className={cn("status-dot size-1.5 rounded-full", pending ? "bg-warning text-warning" : "bg-success text-success")} />
      {t(pending ? "inTransit" : "settled")}
    </span>
  );
}

export function downloadStatementCsv(orders: Order[]) {
  const rows: (string | number)[][] = [
    ["order_no", "created_at", "outlet", "terminal_type", "terminal_id", "channel", "currency", "amount", "merchant_rate", "fee", "fee_net_of_gst", "gst_9pct", "net_amount", "status", "service_fee_rate", "fixed_fee", "service_fee_amount", "country", "region", "payment_mode", "payment_method", "pricing_version", "fixed_fee_currency"],
    ...orders.map((o) => {
      const net = Math.round((o.merchant_fee_amt / 1.09) * 100) / 100;
      return [o.order_no, o.created_at ?? "", o.outlet_name ?? "", o.terminal_type, o.terminal_id ?? "", o.channel_code, o.tx_currency,
        o.tx_amount.toFixed(currencyDecimals(o.tx_currency)), (o.snap_merchant_rate * 100).toFixed(2) + "%", o.merchant_fee_amt.toFixed(2), net.toFixed(2),
        (o.merchant_fee_amt - net).toFixed(2), o.merchant_net_amt.toFixed(2), o.settlement_status,
        (o.snap_service_fee_rate * 100).toFixed(2) + "%", o.snap_fixed_fee.toFixed(4), o.service_fee_amt.toFixed(4), ...Object.values(marketSnapshot(o))];
    }),
  ];
  const blob = new Blob(["\ufeff" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `TwinPay_statement_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

const CHANNEL_STYLE: Record<string, string> = {
  "PayNow QR": "bg-chart-1/10 text-chart-1",
  "Alipay+": "bg-info/10 text-info",
  "Visa / Mastercard": "bg-warning/10 text-warning",
  "WeChat Pay": "bg-success/10 text-success",
  "云闪付": "bg-destructive/10 text-destructive",
};

export function ChannelBadge({ channel }: { channel: string }) {
  const glyph = channel.startsWith("PayNow") ? "P" : channel.startsWith("Alipay") ? "A" : channel.startsWith("Visa") ? "V" : channel.slice(0, 1);
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full py-0.5 pl-0.5 pr-2.5 text-xs font-medium", CHANNEL_STYLE[channel] ?? "bg-muted text-muted-foreground")}>
      <span className="grid size-5 place-items-center rounded-full bg-current/15 text-[10px] font-bold">{glyph}</span>
      {channel}
    </span>
  );
}

export function fmtTime(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function TxTable({ rows, onSelect }: { rows: Order[]; onSelect: (o: Order) => void }) {
  const { t } = useI18n();
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-sm tabular-nums">
        <thead>
          <tr className="text-left text-xs uppercase text-subtle-foreground">
            <th className="py-2 font-medium">{t("time")} / {t("orderNo")}</th>
            <th className="py-2 font-medium">{t("outletTerminal")}</th>
            <th className="py-2 font-medium">{t("channel")}</th>
            <th className="py-2 text-right font-medium">{t("amount")}</th>
            <th className="py-2 text-right font-medium">{t("rate")}</th>
            <th className="py-2 text-right font-medium">{t("fee")}</th>
            <th className="py-2 text-right font-medium">{t("netToMerchant")}</th>
            <th className="py-2 pl-4 font-medium">{t("status")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id} onClick={() => onSelect(o)} className="cursor-pointer hover:bg-muted/50">
              <td className="py-3"><span className="block text-xs text-muted-foreground">{fmtTime(o.created_at)}</span><span className="font-medium text-foreground">{o.order_no}</span></td>
              <td className="py-3"><span className="block text-foreground">{o.outlet_name}</span><span className="text-xs text-muted-foreground">{o.terminal_id}</span></td>
              <td className="py-3"><ChannelBadge channel={o.channel_code} /></td>
              <td className="py-3 text-right text-foreground">{o.tx_amount.toFixed(currencyDecimals(o.tx_currency))} <span className="text-xs text-muted-foreground">{o.tx_currency}</span></td>
              <td className="py-3 text-right text-muted-foreground">{(o.snap_merchant_rate * 100).toFixed(2)}%</td>
              <td className="py-3 text-right text-muted-foreground">−{o.merchant_fee_amt.toFixed(2)}</td>
              <td className="py-3 text-right font-bold text-success">+{o.merchant_net_amt.toFixed(2)} <span className="text-xs font-normal">{o.tx_currency}</span></td>
              <td className="py-3 pl-4"><StatusBadge status={o.settlement_status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("noRows")}</p>}
    </div>
  );
}
