import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { ArrowUpRight, ArrowRight, ShieldCheck, Wallet, Clock3, LockKeyhole, CircleCheck, Receipt, RotateCcw } from "lucide-react";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import { merchantDashboardQuery, merchantRefundsQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { Money } from "./Money";
import { FxDrawer } from "./FxDrawer";
import { ChannelBadge, StatusBadge, fmtTime } from "./shared";

const route = getRouteApi("/");

export function MerchantDashboard() {
  const { t, lang } = useI18n();
  const en = lang === "en";
  const navigate = route.useNavigate();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const { data: refunds } = useSuspenseQuery(merchantRefundsQuery(CURRENT_MERCHANT_CODE));
  const [currency, setCurrency] = useState("SGD");
  const [fxOpen, setFxOpen] = useState(false);
  const ledger = data.ledgers.find((l) => l.currency === currency);
  const sgd = data.ledgers.find((l) => l.currency === "SGD");
  const markup = Math.max(0, ...data.fees.map((f) => f.fx_markup_rate));
  const bank = (data.merchant.settlement_bank ?? {}) as { bank_name?: string; account_no?: string };
  const daily = new Map<string, number>();
  for (const o of data.orders) {
    if (o.tx_currency !== currency || !o.created_at) continue;
    const day = o.created_at.slice(0, 10);
    daily.set(day, (daily.get(day) ?? 0) + o.tx_amount);
  }
  const paid = data.orders.filter((o) => o.tx_currency === currency);
  const paidAmount = paid.reduce((n, o) => n + o.tx_amount, 0);
  const activeRefunds = refunds.filter((r) => r.currency === currency && r.status !== "FAILED");
  const refundAmount = activeRefunds.reduce((n, r) => n + r.refund_amount, 0);
  const trend = [...daily.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-14).map(([day, amount]) => ({ day, amount }));

  return (
    <div className="space-y-7">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <BentoCard className="flex min-h-[300px] lg:col-span-2 flex-col p-8">
          <div className="flex items-center justify-between gap-4">
            <p className="flex items-center gap-2 text-base font-medium text-foreground"><Wallet className="size-5 text-muted-foreground" />{en ? "Available balance" : "可提现余额"}</p>
            <div role="group" aria-label={en ? "Balance currency" : "余额币种"} className="flex items-center gap-1 rounded-full bg-muted/60 p-1">
              {["SGD", "USD"].map(c => <Button key={c} variant="ghost" size="sm" aria-pressed={currency === c} onClick={() => setCurrency(c)} className={cn("h-7 rounded-full px-3 text-xs", currency === c ? "bg-card text-foreground shadow-soft hover:bg-card" : "text-muted-foreground")}>{c}</Button>)}
            </div>
          </div>
          <div className="my-7 grid grid-cols-[minmax(0,1fr)_180px] items-center gap-6">
            <div><Money value={ledger?.available_balance ?? 0} currency={currency} />{!ledger && <p className="mt-2 text-xs text-muted-foreground">{en ? "No balance in this currency" : "暂无该币种余额"}</p>}</div>
            <figure className="min-w-0" aria-label={en ? "Recent daily payment amounts" : "近期每日收款金额走势"}>
              <div className="h-16 w-full">
                {trend.length > 1 ? <ResponsiveContainer width="100%" height="100%"><LineChart data={trend}><Line type="monotone" dataKey="amount" stroke="var(--success)" strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-xs text-muted-foreground">{en ? "Not enough history" : "暂无足够走势数据"}</div>}
              </div>
              <figcaption className="mt-1 text-right text-[10px] text-subtle-foreground">{en ? "Recent payment trend" : "近期收款走势"}</figcaption>
            </figure>
          </div>
          <div className="mt-auto flex items-center justify-between gap-4">
            <Button disabled={currency !== "SGD"} title={currency !== "SGD" ? (en ? "Payouts currently debit SGD balances" : "当前提现支持从 SGD 余额发起") : undefined} onClick={() => setFxOpen(true)} className="h-10 shrink-0 rounded-full px-6">{en ? "Exchange & withdraw" : "发起汇兑提现"}<ArrowUpRight /></Button>
            <p className="flex max-w-[290px] items-start gap-1.5 text-[11px] leading-5 text-muted-foreground"><ShieldCheck className="mt-1 size-3.5 shrink-0" /><span>{en ? "Funds held by licensed upstream institution" : "资金由持牌上游机构托管于专属子账户"}<span className="block font-medium tabular-nums text-foreground">{data.merchant.upstream_sub_mid ?? "—"}</span></span></p>
          </div>
        </BentoCard>
        <BentoCard className="flex flex-col justify-between gap-8 p-8">
          <div><p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground"><Clock3 className="size-4 text-muted-foreground" />{en ? "T+0 · Pending settlement" : "T+0 在途待清算"}</p><Money value={ledger?.pending_balance ?? 0} currency={currency} size="md" /><p className="mt-2 text-xs text-subtle-foreground">{en ? "Awaiting upstream clearing" : "等待上游机构清算"}</p></div>
          <div className="border-t border-border pt-6"><p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground"><LockKeyhole className="size-4 text-muted-foreground" />{en ? "Frozen for withdrawal" : "提现冻结中"}</p><Money value={ledger?.frozen_balance ?? 0} currency={currency} size="md" /></div>
        </BentoCard>
      </div>


      <section aria-label={en ? "Account payment summary" : "当前账户交易概况"} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <BentoCard className="p-7">
          <p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground"><CircleCheck className="size-4 text-muted-foreground" />{en ? "Successful payment amount" : "支付成功金额"}</p>
          <Money value={paidAmount} currency={currency} size="md" />
        </BentoCard>
        <BentoCard className="p-7">
          <p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground"><Receipt className="size-4 text-muted-foreground" />{en ? "Successful payments" : "支付成功笔数"}</p>
          <p className="text-2xl font-bold tabular-nums text-foreground">{paid.length.toLocaleString("en-US")} <span className="text-sm font-medium text-muted-foreground">{en ? "payments" : "笔"}</span></p>
        </BentoCard>
        <BentoCard className="p-7">
          <p className="mb-4 flex items-center gap-2 text-sm font-medium text-foreground"><RotateCcw className="size-4 text-muted-foreground" />{en ? "Refunds & disputes" : "退款与客诉"}</p>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums">
            <div><dt className="text-xs text-muted-foreground">{en ? "Refund count" : "退款笔数"}</dt><dd className="mt-1 text-lg font-semibold text-foreground">{activeRefunds.length}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{en ? "Refund amount" : "退款金额"}</dt><dd className="mt-1 text-lg font-semibold text-foreground">{refundAmount.toFixed(2)} <span className="text-xs font-normal text-subtle-foreground">{currency}</span></dd></div>
            <div className="border-t border-border pt-4"><dt className="text-xs text-muted-foreground">{en ? "Dispute count" : "客诉笔数"}</dt><dd className="mt-1 text-lg font-semibold text-foreground">0</dd></div>
            <div className="border-t border-border pt-4"><dt className="text-xs text-muted-foreground">{en ? "Dispute amount" : "客诉金额"}</dt><dd className="mt-1 text-lg font-semibold text-foreground">0.00 <span className="text-xs font-normal text-subtle-foreground">{currency}</span></dd></div>
          </dl>
          <p className="mt-4 text-[11px] text-subtle-foreground">{en ? "Refunds include processing; failed refunds excluded. Disputes await upstream data." : "退款含处理中，不含失败；客诉数据待上游接入"}</p>
        </BentoCard>
      </section>

      <section aria-label={en ? "Merchant summary" : "商户速览"} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{data.merchant.merchant_name}</span>
        <span>ACRA UEN: <span className="tabular-nums">{data.merchant.uen_number ?? "—"}</span></span>
        <span>{en ? "Default clearing bank" : "默认清算行"}: <span className="tabular-nums">{bank.bank_name ?? "—"} {bank.account_no ?? ""}</span></span>
      </section>

      <BentoCard className="p-8" title={en ? "Latest transactions" : "最新交易"} action={<Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => navigate({ search: { page: "transactions" } })}>{t("viewAll")}<ArrowRight className="size-3.5" /></Button>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm tabular-nums">
            <thead><tr className="text-left text-xs uppercase text-subtle-foreground"><th className="pb-4 font-medium">{t("orderNo")}</th><th className="pb-4 font-medium">{t("channel")}</th><th className="pb-4 text-right font-medium">{t("amount")}</th><th className="pb-4 text-right font-medium">{t("netToMerchant")}</th><th className="pb-4 pl-8 font-medium">{t("status")}</th></tr></thead>
            <tbody>{data.orders.slice(0, 6).map(o => <tr key={o.id} className="hover:bg-muted/40"><td className="py-4"><span className="block font-medium text-foreground">{o.order_no}</span><span className="mt-1 block text-[11px] text-subtle-foreground">{fmtTime(o.created_at)}</span></td><td className="py-4"><ChannelBadge channel={o.channel_code} /></td><td className="py-4 text-right text-foreground">{o.tx_amount.toFixed(2)} <span className="text-xs text-subtle-foreground">{o.tx_currency}</span></td><td className="py-4 text-right font-medium text-foreground">{o.merchant_net_amt.toFixed(2)} <span className="text-xs font-normal text-subtle-foreground">{o.tx_currency}</span></td><td className="py-4 pl-8"><StatusBadge status={o.settlement_status} /></td></tr>)}</tbody>
          </table>
          {!data.orders.length && <p className="py-10 text-center text-sm text-muted-foreground">{t("noRows")}</p>}
        </div>
      </BentoCard>
      <FxDrawer open={fxOpen} onOpenChange={setFxOpen} available={sgd?.available_balance ?? 0} markup={markup} bank={bank} />
    </div>
  );
}
