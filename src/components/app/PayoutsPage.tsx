import { useSuspenseQuery } from "@tanstack/react-query";
import { merchantDashboardQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { Money } from "./Money";
import { FxForm } from "./FxDrawer";
import { fmtTime } from "./shared";

export function PayoutsPage() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const sgd = data.ledgers.find((l) => l.currency === "SGD");
  const markup = Math.max(0, ...data.fees.map((f) => f.fx_markup_rate));
  const bank = (data.merchant.settlement_bank ?? {}) as { bank_name?: string; account_no?: string };
  const statusStyle = (s: string) => s === "SUCCESS" ? "bg-success/10 text-success" : s === "FAILED" ? "bg-destructive/10 text-destructive" : "bg-info/10 text-info";
  const statusLabel = (s: string) => t(s === "SUCCESS" ? "wdSuccess" : s === "FAILED" ? "wdFailed" : "wdProcessing");

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
      <BentoCard title={t("fxDesk")} className="md:col-span-7">
        <FxForm available={sgd?.available_balance ?? 0} markup={markup} bank={bank} />
      </BentoCard>
      <div className="flex flex-col gap-4 md:col-span-5">
        <section className="rounded-2xl bg-gradient-ink p-6 text-ink-foreground shadow-dock">
          <p className="text-sm text-ink-foreground/70">{t("availableSgd")}</p>
          <Money value={sgd?.available_balance ?? 0} currency="SGD" inverse className="mt-2 block" />
        </section>
        <BentoCard><p className="mb-2 text-xs text-muted-foreground">{t("frozenShort")}</p><Money value={sgd?.frozen_balance ?? 0} currency="SGD" size="md" /></BentoCard>
        <BentoCard><p className="mb-2 text-xs text-muted-foreground">{t("toAccount")}</p><p className="text-sm font-semibold tabular-nums text-foreground">{bank.bank_name} · {bank.account_no}</p></BentoCard>
      </div>
      <BentoCard title={t("payoutHistory")} className="md:col-span-12">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 font-medium">{t("wdNo")}</th>
                <th className="py-2 text-right font-medium">{t("debit")}</th>
                <th className="py-2 text-right font-medium">{t("dealRate")}</th>
                <th className="py-2 text-right font-medium">{t("received2")}</th>
                <th className="py-2 pl-6 font-medium">{t("status")}</th>
                <th className="py-2 font-medium">{t("appliedAt")}</th>
              </tr>
            </thead>
            <tbody>
              {data.withdrawals.map((w) => (
                <tr key={w.id} className="border-b border-border/60">
                  <td className="py-3 font-medium text-foreground">{w.withdrawal_no}</td>
                  <td className="py-3 text-right text-foreground">−{w.source_amount.toFixed(2)} {w.source_currency}</td>
                  <td className="py-3 text-right text-muted-foreground">{w.applied_fx_rate.toFixed(4)}</td>
                  <td className="py-3 text-right font-bold text-foreground">{w.target_payout_amt.toFixed(2)} {w.target_currency}</td>
                  <td className="py-3 pl-6"><span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium", statusStyle(w.status))}>{statusLabel(w.status)}</span></td>
                  <td className="py-3 text-muted-foreground">{fmtTime(w.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.withdrawals.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{t("nothing")}</p>}
        </div>
      </BentoCard>
    </div>
  );
}
