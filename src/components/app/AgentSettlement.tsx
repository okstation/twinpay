import { useSimulation } from "@/lib/simulation-context";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarCheck, Landmark, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAgentOverviewOptions } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { BentoCard } from "./Card";
import { Money } from "./Money";
import { currencyTotals } from "@/lib/agent-financials";

export function AgentSettlement() {
  const { active } = useSimulation();
  const { t, lang } = useI18n();
  const zh = lang === "zh-Hans";
  const { data } = useSuspenseQuery(useAgentOverviewOptions());
  const qc = useQueryClient();
  const names = new Map(data.merchants.map((m) => [m.id, m.merchant_name]));
  const pending = data.orders.filter((o) => o.settlement_status === "PENDING");
  const processing = data.withdrawals.filter((w) => w.status === "PROCESSING");
  const pendingTotals = currencyTotals(pending, o => o.tx_currency, o => o.tx_amount);
  const processingTotals = currencyTotals(processing, w => w.source_currency, w => w.source_amount);
  const done = (msg: string) => () => {
    void qc.invalidateQueries({ queryKey: ["agent-overview"] });
    void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] });
    toast.success(msg);
  };
  const t1 = useMutation({
    mutationFn: async () => { if (active) throw new Error("模拟资金不能发起真实清算"); const { data: count, error } = await supabase.rpc("settle_t1"); if (error) throw error; return count; },
    onSuccess: done(t("t1Done")), onError: () => toast.error("Failed"),
  });
  const payout = useMutation({
    mutationFn: async () => { if (active) throw new Error("模拟资金不能发起真实清算"); const { data: count, error } = await supabase.rpc("confirm_payouts"); if (error) throw error; return count; },
    onSuccess: done(t("payoutDone")), onError: () => toast.error("Failed"),
  });

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <BentoCard className="flex min-h-[370px] flex-col p-8">
        <span className="grid size-11 place-items-center rounded-2xl bg-warning/10 text-warning"><CalendarCheck className="size-5" /></span>
        <h2 className="mt-4 text-lg font-semibold text-foreground">{t("t1Title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("t1Desc")}: <b className="tabular-nums text-foreground">{pending.length}</b> {t("orders")}</p>
        <div className="mt-5 flex flex-wrap gap-4">{pendingTotals.length ? pendingTotals.map(total => <Money key={total.currency} value={total.amount} currency={total.currency} />) : <Money value={0} currency="SGD" />}</div>
        <ul className="mt-4 flex-1 space-y-1 text-xs tabular-nums text-muted-foreground">
          {pending.slice(0, 6).map((o) => <li key={o.id} className="flex justify-between gap-2 py-2"><span className="truncate">{o.order_no} · {names.get(o.merchant_id ?? "")}</span><span className="shrink-0">{o.merchant_net_amt.toFixed(2)} {o.tx_currency}</span></li>)}
        </ul>
        <Button size="lg" className="mt-6" onClick={() => t1.mutate()} disabled={!!active || !pending.length || t1.isPending}>
          {t1.isPending && <Loader2 className="animate-spin" />}{pending.length ? t("runT1") : t("nothing")}
        </Button>
      </BentoCard>
      <BentoCard className="flex min-h-[370px] flex-col p-8">
        <span className="grid size-11 place-items-center rounded-2xl bg-info/10 text-info"><Landmark className="size-5" /></span>
        <h2 className="mt-4 text-lg font-semibold text-foreground">{t("payoutTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("processing")}: <b className="tabular-nums text-foreground">{processing.length}</b></p>
        <div className="mt-5 flex flex-wrap gap-4">{processingTotals.length ? processingTotals.map(total => <Money key={total.currency} value={total.amount} currency={total.currency} />) : <Money value={0} currency="SGD" />}</div>
        <ul className="mt-4 flex-1 divide-y divide-border">
          {processing.map((w) => (
            <li key={w.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2 text-xs tabular-nums">
              <span className="min-w-0"><span className="block truncate font-medium text-foreground">{w.withdrawal_no}</span><span className="block truncate text-muted-foreground">{names.get(w.merchant_id ?? "")}</span></span>
              <span className="text-right"><span className="block font-semibold text-foreground">{w.target_payout_amt.toFixed(2)} {w.target_currency}</span><span className="block text-muted-foreground">−{w.source_amount.toFixed(2)} {w.source_currency}</span></span>
            </li>
          ))}
        </ul>
        <Button size="lg" className="mt-6" onClick={() => payout.mutate()} disabled={!!active || !processing.length || payout.isPending}>
          {payout.isPending && <Loader2 className="animate-spin" />}{processing.length ? t("runPayout") : t("nothing")}
        </Button>
      </BentoCard>
      <BentoCard title={zh ? "商户提现申请" : "Merchant withdrawal requests"} className="md:col-span-2">
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead><tr className="text-left text-xs text-muted-foreground">
              {(zh ? ["申请时间", "提现单号", "商户", "扣款金额", "到账金额", "状态"] : ["Requested", "Withdrawal no.", "Merchant", "Debited", "Payout", "Status"]).map(h => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {data.withdrawals.map(w => (
                <tr key={w.id}>
                  <td className="py-3 pr-4 text-muted-foreground">{w.created_at ? new Date(w.created_at).toLocaleString(zh ? "zh-CN" : "en-SG", { hour12: false }) : "—"}</td>
                  <td className="py-3 pr-4 font-medium text-foreground">{w.withdrawal_no}</td>
                  <td className="py-3 pr-4">{names.get(w.merchant_id ?? "") ?? "—"}</td>
                  <td className="py-3 pr-4">{w.source_amount.toFixed(2)} {w.source_currency}</td>
                  <td className="py-3 pr-4 font-semibold text-foreground">{w.target_payout_amt.toFixed(2)} {w.target_currency}</td>
                  <td className="py-3"><span className={w.status === "SUCCESS" ? "rounded-full bg-success/10 px-2.5 py-1 text-xs text-success" : w.status === "PROCESSING" ? "rounded-full bg-warning/10 px-2.5 py-1 text-xs text-warning" : "rounded-full bg-destructive/10 px-2.5 py-1 text-xs text-destructive"}>{w.status === "SUCCESS" ? (zh ? "已出款" : "Paid out") : w.status === "PROCESSING" ? (zh ? "处理中" : "Processing") : (zh ? "失败" : "Failed")}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.withdrawals.length && <p className="py-8 text-center text-sm text-muted-foreground">{t("nothing")}</p>}
        </div>
      </BentoCard>
    </div>
  );
}
