import { useEffect, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Loader2, SlidersHorizontal, Zap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { agentOverviewQuery } from "@/lib/merchant-queries";
import { paymentFees, profitProjection } from "@/lib/split";
import { useI18n } from "@/lib/i18n";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { FeeChangeLog } from "./FeeChangeLog";

const CHANNELS = ["PayNow QR", "Alipay+", "Visa / Mastercard"];
type Pricing = { upstream: number; merchant: number; fx: number; service: number; fixed: number };
const ZERO: Pricing = { upstream: 0, merchant: 0, fx: 0, service: 0, fixed: 0 };
const DEFAULTS: Record<string, Pricing> = {
  "PayNow QR": { ...ZERO, upstream: 0.6, merchant: 0.9, fx: 0.3 },
  "Alipay+": { ...ZERO, upstream: 2.2, merchant: 2.5, fx: 0.3 },
  "Visa / Mastercard": { ...ZERO, upstream: 2.4, merchant: 2.8, fx: 0.3 },
};

const kycStyle = (s: string) =>
  s === "ACTIVE" ? "bg-success/10 text-success" : s === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning";

function useInvalidate() {
  const qc = useQueryClient();
  return () => { void qc.invalidateQueries({ queryKey: ["agent-overview"] }); void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] }); void qc.invalidateQueries({ queryKey: ["fee-change-logs"] }); };
}

export function AgentMerchants() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(agentOverviewQuery());
  const invalidate = useInvalidate();
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const approve = useMutation({
    mutationFn: async (id: string) => {
      const { data: sub, error } = await supabase.rpc("approve_merchant", { p_merchant_id: id });
      if (error) throw error;
      return sub;
    },
    onSuccess: (sub) => { invalidate(); toast.success(t("approved"), { description: sub }); },
    onError: () => toast.error("Approval failed"),
  });

  return (
    <div className="space-y-4">
    <BentoCard>
      <ul className="divide-y divide-border">
        {data.merchants.map((m) => (
          <li key={m.id} className="grid grid-cols-1 items-center gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto_auto]">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">{m.merchant_name}</p>
              <p className="truncate text-xs tabular-nums text-muted-foreground">
                {m.merchant_code} · UEN {m.uen_number ?? "—"} · {m.contact_phone} · {m.business_type}{m.upstream_sub_mid ? ` · ${m.upstream_sub_mid}` : ""}
              </p>
            </div>
            <span className={cn("w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", kycStyle(m.kyc_status))}>{m.kyc_status}</span>
            <div className="flex gap-2">
              {m.kyc_status === "PENDING" || m.kyc_status === "UPSTREAM_REVIEW" ? (
                <Button size="sm" onClick={() => approve.mutate(m.id)} disabled={approve.isPending}>
                  {approve.isPending && approve.variables === m.id ? <Loader2 className="animate-spin" /> : <Zap />}{t("approve")}
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setEditing({ id: m.id, name: m.merchant_name })}>
                  <SlidersHorizontal />{t("configureFees")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <FeeDrawer merchant={editing} onClose={() => setEditing(null)} />
    </BentoCard>
    <FeeChangeLog merchants={data.merchants} />
    </div>
  );
}

function RateField({ id, label, value, onChange, unit = "%" }: { id: string; label: string; value: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[11px] text-muted-foreground">{label}</label>
      <div className="flex items-center rounded-lg border border-input bg-card px-2">
        <input id={id} type="number" step="0.01" min="0" value={value} onChange={(e) => onChange(Number(e.target.value))}
          className="min-w-0 w-full bg-transparent py-1.5 text-sm font-semibold tabular-nums outline-hidden" />
        <span className="shrink-0 text-xs text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

function FeeDrawer({ merchant, onClose }: { merchant: { id: string; name: string } | null; onClose: () => void }) {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(agentOverviewQuery());
  const invalidate = useInvalidate();
  const [rates, setRates] = useState<Record<string, Pricing>>({});
  const [channel, setChannel] = useState("Alipay+");
  const [volume, setVolume] = useState(100000);
  const [count, setCount] = useState(1000);
  const [amount, setAmount] = useState(500);

  useEffect(() => {
    if (!merchant) return;
    const next: Record<string, Pricing> = {};
    for (const c of CHANNELS) {
      const f = data.fees.find((x) => x.merchant_id === merchant.id && x.channel_code === c);
      next[c] = f ? { upstream: f.upstream_cost_rate * 100, merchant: f.merchant_fee_rate * 100, fx: f.fx_markup_rate * 100, service: f.service_fee_rate * 100, fixed: f.fixed_fee } : (DEFAULTS[c] ?? ZERO);
    }
    setRates(next);
  }, [merchant, data.fees]);

  const cur = rates[channel] ?? DEFAULTS[channel] ?? ZERO;
  const set = (key: keyof Pricing, value: number) => setRates((r) => ({ ...r, [channel]: { ...(r[channel] ?? cur), [key]: value } }));
  const p = profitProjection(cur.upstream / 100, cur.merchant / 100, cur.fx / 100, volume, cur.service / 100, cur.fixed, count);
  let preview: ReturnType<typeof paymentFees> | null = null;
  try { preview = paymentFees(amount, cur.upstream / 100, cur.merchant / 100, cur.service / 100, cur.fixed); } catch { /* Invalid input is displayed below. */ }
  const valid = CHANNELS.every((c) => {
    const r = rates[c];
    return r && Object.values(r).every((v) => Number.isFinite(v) && v >= 0) && r.upstream <= 10 && r.merchant <= 10 && r.fx <= 5 && r.merchant >= r.upstream && r.merchant + r.service < 100;
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!merchant) return;
      if (!valid) throw new Error("Invalid fees");
      for (const c of CHANNELS) {
        const r = rates[c]; if (!r) continue;
        const { error } = await supabase.rpc("update_fee_config_with_service", { p_merchant_id: merchant.id, p_channel: c, p_upstream: r.upstream / 100, p_merchant: r.merchant / 100, p_fx: r.fx / 100, p_service: r.service / 100, p_fixed: r.fixed });
        if (error) throw error;
      }
    },
    onSuccess: () => { invalidate(); toast.success(t("saved")); onClose(); },
    onError: () => toast.error(t("invalidFees")),
  });

  return (
    <Sheet open={!!merchant} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t("configureFees")}</SheetTitle>
          <SheetDescription>{merchant?.name}</SheetDescription>
        </SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          <div role="group" aria-label="Channel" className="flex flex-wrap gap-1.5">
            {CHANNELS.map((c) => (
              <Button key={c} size="sm" variant={channel === c ? "default" : "secondary"} onClick={() => setChannel(c)} aria-pressed={channel === c}>{c}</Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <RateField id="r-up" label={t("upstreamCost")} value={cur.upstream} onChange={(v) => set("upstream", v)} />
            <RateField id="r-service" label={t("serviceRate")} value={cur.service} onChange={(v) => set("service", v)} />
            <RateField id="r-mr" label={t("merchantRate")} value={cur.merchant} onChange={(v) => set("merchant", v)} />
            <RateField id="r-fixed" label={t("fixedServiceFee")} value={cur.fixed} unit={t("txCurrencyUnit")} onChange={(v) => set("fixed", v)} />
            <RateField id="r-fx" label={t("fxMarkup")} value={cur.fx} onChange={(v) => set("fx", v)} />
          </div>
          <div className="space-y-3 border-t border-border pt-4">
            <RateField id="r-amount" label={`${t("paymentPreview")} (SGD)`} value={amount} unit="SGD" onChange={setAmount} />
            {preview ? <dl className="space-y-2 text-xs tabular-nums">
              {([["upstreamFee", preview.upstreamFee], ["serviceFee", preview.serviceFee], ["totalMerchantFee", preview.merchantFee], ["netToMerchant", preview.merchantNet], ["agentEarn", preview.agentProfit]] as const).map(([key, value]) => (
                <div key={key} className="flex justify-between gap-3"><dt className="text-muted-foreground">{t(key)}</dt><dd className="font-semibold text-foreground">{value.toFixed(2)} SGD</dd></div>
              ))}
            </dl> : <p role="alert" className="text-xs text-destructive">{t("invalidFees")}</p>}
          </div>
          <div className="rounded-2xl bg-gradient-ink p-5 text-ink-foreground">
            <p className="text-xs text-ink-foreground/60">{t("profitCalc")} · {channel}</p>
            <p className="mt-2 text-sm leading-relaxed">
              {t("spreadIs")} <b className="tabular-nums">{p.spreadPct.toFixed(2)}%</b>
            </p>
            <label className="mt-3 block text-xs text-ink-foreground/60" htmlFor="vol">{t("monthlyVol")} (SGD)</label>
            <input id="vol" type="number" step="10000" min="0" value={volume} onChange={(e) => setVolume(Number(e.target.value))}
              className="mt-1 w-full rounded-lg bg-ink-foreground/10 px-3 py-1.5 text-sm font-semibold tabular-nums outline-hidden" />
            <label className="mt-3 block text-xs text-ink-foreground/60" htmlFor="monthly-count">{t("monthlyCount")}</label>
            <input id="monthly-count" type="number" step="1" min="0" value={count} onChange={(e) => setCount(Math.max(0, Math.floor(Number(e.target.value))))}
              className="mt-1 w-full rounded-lg bg-ink-foreground/10 px-3 py-1.5 text-sm font-semibold tabular-nums outline-hidden" />
            <p className="mt-4 text-xs text-ink-foreground/60">{t("brings")}</p>
            <div className="mt-1 grid grid-cols-2 gap-3 tabular-nums">
              <div className="min-w-0"><p className="break-all text-2xl font-bold">{p.feeProfit.toLocaleString("en-US")}</p><p className="text-[11px] text-ink-foreground/60">SGD {t("feeIncome")}</p></div>
              <div className="min-w-0"><p className="break-all text-2xl font-bold">{p.fxProfit.toLocaleString("en-US")}</p><p className="text-[11px] text-ink-foreground/60">SGD {t("fxIncome")}</p></div>
            </div>
          </div>
          {!valid && <p role="alert" className="text-xs text-destructive">{t("invalidFees")}</p>}
          <Button className="w-full" size="lg" onClick={() => save.mutate()} disabled={save.isPending || !valid}>
            {save.isPending && <Loader2 className="animate-spin" />}{t("save")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
