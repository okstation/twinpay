import { useEffect, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Loader2, SlidersHorizontal, Zap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { agentOverviewQuery } from "@/lib/merchant-queries";
import { profitProjection } from "@/lib/split";
import { useI18n } from "@/lib/i18n";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";

const CHANNELS = ["PayNow QR", "Alipay+", "Visa / Mastercard"];
const DEFAULTS: Record<string, [number, number, number]> = { "PayNow QR": [0.6, 0.9, 0.3], "Alipay+": [2.2, 2.5, 0.3], "Visa / Mastercard": [2.4, 2.8, 0.3] };

const kycStyle = (s: string) =>
  s === "ACTIVE" ? "bg-success/10 text-success" : s === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning";

function useInvalidate() {
  const qc = useQueryClient();
  return () => { void qc.invalidateQueries({ queryKey: ["agent-overview"] }); void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] }); };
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
  );
}

function RateField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[11px] text-muted-foreground">{label}</label>
      <div className="flex items-center rounded-lg border border-input bg-card px-2">
        <input id={id} type="number" step="0.01" min="0" value={value} onChange={(e) => onChange(Number(e.target.value))}
          className="w-full bg-transparent py-1.5 text-sm font-semibold tabular-nums outline-hidden" />
        <span className="text-xs text-muted-foreground">%</span>
      </div>
    </div>
  );
}

function FeeDrawer({ merchant, onClose }: { merchant: { id: string; name: string } | null; onClose: () => void }) {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(agentOverviewQuery());
  const invalidate = useInvalidate();
  const [rates, setRates] = useState<Record<string, [number, number, number]>>({});
  const [channel, setChannel] = useState("Alipay+");
  const [volume, setVolume] = useState(100000);

  useEffect(() => {
    if (!merchant) return;
    const next: Record<string, [number, number, number]> = {};
    for (const c of CHANNELS) {
      const f = data.fees.find((x) => x.merchant_id === merchant.id && x.channel_code === c);
      next[c] = f ? [+(f.upstream_cost_rate * 100).toFixed(2), +(f.merchant_fee_rate * 100).toFixed(2), +(f.fx_markup_rate * 100).toFixed(2)] : (DEFAULTS[c] ?? [0, 0, 0]);
    }
    setRates(next);
  }, [merchant, data.fees]);

  const cur = rates[channel] ?? DEFAULTS[channel] ?? [0, 0, 0];
  const set = (i: 0 | 1 | 2, v: number) => setRates((r) => { const row = [...(r[channel] ?? cur)] as [number, number, number]; row[i] = v; return { ...r, [channel]: row }; });
  const p = profitProjection(cur[0] / 100, cur[1] / 100, cur[2] / 100, volume);

  const save = useMutation({
    mutationFn: async () => {
      if (!merchant) return;
      for (const c of CHANNELS) {
        const r = rates[c]; if (!r) continue;
        const { error } = await supabase.rpc("update_fee_config", { p_merchant_id: merchant.id, p_channel: c, p_upstream: r[0] / 100, p_merchant: r[1] / 100, p_fx: r[2] / 100 });
        if (error) throw error;
      }
    },
    onSuccess: () => { invalidate(); toast.success(t("saved")); onClose(); },
    onError: () => toast.error(t("saveFailed")),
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
              <button key={c} onClick={() => setChannel(c)} aria-pressed={channel === c}
                className={cn("rounded-full px-3 py-1 text-xs font-semibold", channel === c ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{c}</button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <RateField id="r-up" label={t("upstreamCost")} value={cur[0]} onChange={(v) => set(0, v)} />
            <RateField id="r-mr" label={t("merchantRate")} value={cur[1]} onChange={(v) => set(1, v)} />
            <RateField id="r-fx" label={t("fxMarkup")} value={cur[2]} onChange={(v) => set(2, v)} />
          </div>
          <div className="rounded-2xl bg-gradient-ink p-5 text-ink-foreground">
            <p className="text-xs text-ink-foreground/60">{t("profitCalc")} · {channel}</p>
            <p className="mt-2 text-sm leading-relaxed">
              {t("spreadIs")} <b className="tabular-nums">{p.spreadPct.toFixed(2)}%</b>
            </p>
            <label className="mt-3 block text-xs text-ink-foreground/60" htmlFor="vol">{t("monthlyVol")} (SGD)</label>
            <input id="vol" type="number" step="10000" min="0" value={volume} onChange={(e) => setVolume(Number(e.target.value))}
              className="mt-1 w-full rounded-lg bg-ink-foreground/10 px-3 py-1.5 text-sm font-semibold tabular-nums outline-hidden" />
            <p className="mt-4 text-xs text-ink-foreground/60">{t("brings")}</p>
            <div className="mt-1 grid grid-cols-2 gap-3 tabular-nums">
              <div><p className="text-2xl font-bold">{p.feeProfit.toLocaleString("en-US")}</p><p className="text-[11px] text-ink-foreground/60">SGD {t("feeIncome")}</p></div>
              <div><p className="text-2xl font-bold">{p.fxProfit.toLocaleString("en-US")}</p><p className="text-[11px] text-ink-foreground/60">SGD {t("fxIncome")}</p></div>
            </div>
          </div>
          <Button className="w-full" size="lg" onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}{t("save")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
