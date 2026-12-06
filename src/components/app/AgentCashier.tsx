import { useSimulation } from "@/lib/simulation-context";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CreditCard, QrCode, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BentoCard } from "@/components/app/Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const MERCHANT = { code: "SG88001", name: "Merlion Specialty Coffee Pte. Ltd.", uen: "202318920W" };
const CHANNELS = ["PayNow QR", "Alipay+", "WeChat Pay", "云闪付", "Visa / Mastercard"] as const;
type Channel = (typeof CHANNELS)[number];

const copy = {
  "zh-Hans": { setup: "收银台参数", merchant: "收款商户", amount: "交易金额 (SGD)", channel: "支付通道", order: "商户订单号", regen: "重新生成", note: "费用由系统按该商户当前通道费率在服务端计算，付款后写入真实订单并进入待结算。", checkout: "TwinPay 收银台", pay: "应付金额", scan: "请使用对应 App 扫码支付", card: "卡号", simulate: "模拟买家付款", paying: "付款处理中…", success: "支付成功", platformNo: "平台流水号", fee: "总手续费", net: "商户净得", profit: "平台分润", again: "再收一笔", invalid: "请输入 0.01 – 100,000 之间的金额", failed: "付款失败，请重试" },
  en: { setup: "Checkout setup", merchant: "Merchant", amount: "Amount (SGD)", channel: "Channel", order: "Merchant order no.", regen: "Regenerate", note: "Fees are computed server-side from the merchant's current channel pricing; payment writes a real order into pending settlement.", checkout: "TwinPay Checkout", pay: "Amount due", scan: "Scan with the matching app to pay", card: "Card number", simulate: "Simulate buyer payment", paying: "Processing…", success: "Payment successful", platformNo: "Platform order no.", fee: "Total fee", net: "Merchant net", profit: "Platform profit", again: "New payment", invalid: "Enter an amount between 0.01 and 100,000", failed: "Payment failed, please retry" },
};

const newOrderNo = () => `CO${Date.now().toString().slice(-10)}`;

export function AgentCashier() {
  const { active } = useSimulation();
  const { lang } = useI18n();
  const c = copy[lang];
  const qc = useQueryClient();
  const [amount, setAmount] = useState("88.00");
  const [channel, setChannel] = useState<Channel>("PayNow QR");
  const [orderNo, setOrderNo] = useState("");
  useEffect(() => setOrderNo(newOrderNo()), []);
  const value = Number(amount);
  const valid = /^\d+(\.\d{1,2})?$/.test(amount) && value > 0 && value <= 100000;

  const pay = useMutation({
    mutationFn: async () => {
      if (active) throw new Error("请退出独立模拟商户后使用原演示收银台");
      const { data, error } = await supabase.rpc("simulate_payment", { p_merchant_code: MERCHANT.code, p_amount: value, p_channel: channel, p_currency: "SGD" });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] });
      void qc.invalidateQueries({ queryKey: ["agent-overview"] });
    },
    onError: () => toast.error(c.failed),
  });
  const reset = () => { pay.reset(); setOrderNo(newOrderNo()); };
  const o = pay.data;
  const locked = pay.isPending || !!o;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <BentoCard title={c.setup} className="lg:col-span-5">
        <div className="space-y-5">
          <div>
            <p className="mb-1.5 text-sm text-muted-foreground">{c.merchant}</p>
            <div className="rounded-xl border border-border px-4 py-3">
              <p className="font-medium text-foreground">{MERCHANT.name}</p>
              <p className="text-xs text-muted-foreground">{MERCHANT.code} · UEN {MERCHANT.uen}</p>
            </div>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm text-muted-foreground">{c.amount}</span>
            <Input inputMode="decimal" value={amount} disabled={locked} onChange={e => setAmount(e.target.value.trim())} className="tabular-nums" />
            {!valid && <span className="mt-1 block text-xs text-destructive">{c.invalid}</span>}
          </label>
          <div>
            <p className="mb-1.5 text-sm text-muted-foreground">{c.channel}</p>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map(ch => (
                <Button key={ch} type="button" size="sm" variant={ch === channel ? "default" : "outline"} disabled={locked} aria-pressed={ch === channel} className="rounded-full" onClick={() => setChannel(ch)}>{ch}</Button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm text-muted-foreground">{c.order}</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl border border-border px-4 py-2 text-sm tabular-nums">{orderNo}</code>
              <Button type="button" variant="outline" size="sm" disabled={locked} onClick={() => setOrderNo(newOrderNo())}>{c.regen}</Button>
            </div>
          </div>
          <p className="border-l-2 border-primary/40 pl-3 text-xs leading-5 text-muted-foreground">{c.note}</p>
        </div>
      </BentoCard>

      <BentoCard className="lg:col-span-7">
        <div className="mx-auto max-w-sm rounded-2xl border border-border p-6">
          <p className="text-center text-sm font-semibold text-foreground">{c.checkout}</p>
          <p className="mt-1 text-center text-xs text-muted-foreground">{MERCHANT.name}</p>
          {o ? (
            <div className="mt-6 space-y-4 text-center">
              <CheckCircle2 className="mx-auto size-12 text-success" />
              <p className="text-lg font-semibold text-foreground">{c.success}</p>
              <p className="text-3xl font-semibold tabular-nums text-foreground">{o.tx_amount.toFixed(2)} <span className="text-base text-muted-foreground">SGD</span></p>
              <dl className="space-y-2 rounded-xl bg-muted/50 p-4 text-left text-sm">
                {([[c.platformNo, o.order_no], [c.channel, o.channel_code], [c.fee, `${o.merchant_fee_amt.toFixed(2)} SGD`], [c.net, `${o.merchant_net_amt.toFixed(2)} SGD`], [c.profit, `${o.agent_profit_amt.toFixed(2)} SGD`]] as const).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="truncate font-medium tabular-nums text-foreground">{v}</dd></div>
                ))}
              </dl>
              <Button type="button" variant="outline" className="w-full rounded-full" onClick={reset}><RotateCcw className="size-4" />{c.again}</Button>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              <div className="text-center">
                <p className="text-xs text-muted-foreground">{c.pay}</p>
                <p className="text-3xl font-semibold tabular-nums text-foreground">{valid ? value.toFixed(2) : "—"} <span className="text-base text-muted-foreground">SGD</span></p>
              </div>
              {channel === "Visa / Mastercard" ? (
                <div className="space-y-2 rounded-xl border border-border p-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground"><CreditCard className="size-4" />{c.card}</div>
                  <Input readOnly value="4242 4242 4242 4242" className="tabular-nums" aria-label={c.card} />
                  <div className="grid grid-cols-2 gap-2"><Input readOnly value="12 / 30" aria-label="MM/YY" /><Input readOnly value="•••" aria-label="CVC" /></div>
                </div>
              ) : (
                <div className="grid place-items-center gap-2 rounded-xl border border-border p-6">
                  <QrCode className={cn("size-32", pay.isPending ? "animate-pulse text-muted-foreground" : "text-foreground")} strokeWidth={1.2} />
                  <p className="text-xs text-muted-foreground">{channel} · {c.scan}</p>
                </div>
              )}
              <Button type="button" className="w-full rounded-full" disabled={!!active || !valid || !orderNo || pay.isPending} onClick={() => pay.mutate()}>{pay.isPending ? c.paying : c.simulate}</Button>
            </div>
          )}
        </div>
      </BentoCard>
    </div>
  );
}
