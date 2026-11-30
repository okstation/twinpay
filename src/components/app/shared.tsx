import type { Database } from "@/integrations/supabase/types";
import { toCsv } from "@/lib/split";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type Order = Database["public"]["Tables"]["payment_orders"]["Row"];

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const pending = status === "PENDING";
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium", pending ? "bg-warning/10 text-warning" : "bg-success/10 text-success")}>
      <span className={cn("size-1.5 rounded-full", pending ? "bg-warning" : "bg-success")} />
      {t(pending ? "pending" : "settled")}
    </span>
  );
}

export function downloadStatementCsv(orders: Order[]) {
  const rows: (string | number)[][] = [
    ["order_no", "created_at", "outlet", "terminal_type", "terminal_id", "channel", "currency", "amount", "merchant_rate", "fee", "fee_net_of_gst", "gst_9pct", "net_amount", "status"],
    ...orders.map((o) => {
      const net = Math.round((o.merchant_fee_amt / 1.09) * 100) / 100;
      return [o.order_no, o.created_at ?? "", o.outlet_name ?? "", o.terminal_type, o.terminal_id ?? "", o.channel_code, o.tx_currency,
        o.tx_amount.toFixed(2), (o.snap_merchant_rate * 100).toFixed(2) + "%", o.merchant_fee_amt.toFixed(2), net.toFixed(2),
        (o.merchant_fee_amt - net).toFixed(2), o.merchant_net_amt.toFixed(2), o.settlement_status];
    }),
  ];
  const blob = new Blob(["\ufeff" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `LionPay_statement_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
