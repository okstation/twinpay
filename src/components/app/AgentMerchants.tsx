import { useSimulation } from "@/lib/simulation-context";
import { useEffect, useMemo, useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronDown, History, Loader2, SlidersHorizontal, Zap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAgentOverviewOptions, useMerchantDashboardOptions } from "@/lib/merchant-queries";
import { paymentFees, profitProjection } from "@/lib/split";
import { useI18n } from "@/lib/i18n";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FloatingPanel } from "./FloatingPanel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { FeeChangeLog } from "./FeeChangeLog";
import { MerchantInformation } from "./MerchantInformation";
import { RegistrationAccess, useApplicationSession } from "./RegistrationAccess";
import { getRegisteredMerchants } from "@/lib/merchant-application.functions";
import { DEVELOPMENT_MODE, DEVELOPMENT_APPLICATIONS_KEY, type DevelopmentApplication } from "@/lib/development-mode";
import type { Database } from "@/integrations/supabase/types";
import { useAccountAccess } from "@/lib/account-queries";
import { onboardingCopy } from "@/lib/onboarding";
type EditingMerchant = { id: string; name: string; code: string; isPrivate: boolean };
type Fee = Database["public"]["Tables"]["merchant_fee_configs"]["Row"];

const CHANNELS = ["PayNow QR", "Alipay+", "WeChat Pay", "云闪付", "Visa / Mastercard"];
type Pricing = { upstream: number; merchant: number; fx: number; service: number; fixed: number; settlement: number };
const ZERO: Pricing = { upstream: 0, merchant: 0, fx: 0, service: 0, fixed: 0, settlement: 2 };
const DEFAULTS: Record<string, Pricing> = {
  "PayNow QR": { upstream: 0.6, merchant: 0.9, fx: 0.2, service: 0.3, fixed: 1, settlement: 2 },
  "Alipay+": { upstream: 2.2, merchant: 2.5, fx: 0.2, service: 0.3, fixed: 1, settlement: 2 },
  "WeChat Pay": { upstream: 2.2, merchant: 2.5, fx: 0.2, service: 0.3, fixed: 1, settlement: 2 },
  "云闪付": { upstream: 1.8, merchant: 2.2, fx: 0.2, service: 0.3, fixed: 1, settlement: 2 },
  "Visa / Mastercard": { upstream: 2.4, merchant: 2.8, fx: 0.2, service: 0.3, fixed: 1, settlement: 2 },
};

const pct = (rate: number) => Math.round(rate * 1_000_000) / 10_000;

const kycStyle = (s: string) =>
  s === "ACTIVE" ? "bg-success/10 text-success" : s === "REJECTED" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning";

function useInvalidate() {
  const qc = useQueryClient();
  return () => { void qc.invalidateQueries({ queryKey: ["agent-overview"] }); void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] }); void qc.invalidateQueries({ queryKey: ["fee-change-logs"] }); void qc.invalidateQueries({ queryKey: ["private-applications"] }); void qc.invalidateQueries({ queryKey: ["private-fee-history"] }); };
}

export function AgentMerchants() {
  const { active } = useSimulation();
  const simulationMerchant = useSuspenseQuery(useMerchantDashboardOptions());
  const { t, lang } = useI18n();
  const navigate = getRouteApi("/").useNavigate();
  const account = useAccountAccess();
  const { data } = useSuspenseQuery(useAgentOverviewOptions());
  const invalidate = useInvalidate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<EditingMerchant | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const { data: session } = useApplicationSession();
  const privateQuery = useQuery({ queryKey: ["private-applications", session?.user.id], queryFn: () => getRegisteredMerchants(), enabled: !!session && account.data?.isPlatformAdmin === true });
  const demoApplications = useQuery({ queryKey: DEVELOPMENT_APPLICATIONS_KEY, queryFn: () => [] as DevelopmentApplication[], staleTime: Infinity });
  const privateData = session && account.data?.isPlatformAdmin ? privateQuery.data : undefined;
  const merchants = active ? data.merchants : [...(demoApplications.data ?? []), ...(privateData?.merchants ?? []), ...data.merchants];
  const fees = useMemo(() => [...data.fees, ...(privateData?.fees ?? []).filter(f => !data.fees.some(existing => existing.id === f.id))], [data.fees, privateData?.fees]);
  const approve = useMutation({
    mutationFn: async (id: string) => {
      if (active) throw new Error("模拟商户不需真实审核");
      if (DEVELOPMENT_MODE && demoApplications.data?.some(row => row.id === id)) {
        qc.setQueryData<DevelopmentApplication[]>(DEVELOPMENT_APPLICATIONS_KEY, rows => rows?.map(row => row.id === id ? { ...row, kyc_status: "APPROVED" } : row) ?? []);
        return "DEMO";
      }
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
          {merchants.map(m => {
            const application = active ? simulationMerchant.data.merchant : demoApplications.data?.find(row => row.id === m.id) ?? privateData?.merchants.find(row => row.id === m.id);
            const isPrivate = !!application;
            const allowed = DEVELOPMENT_MODE || !isPrivate || !!privateData?.canReview;
            return <li key={m.id}>
              <div className="grid grid-cols-1 items-center gap-3 py-4 md:grid-cols-[minmax(0,1fr)_auto_auto]">
                <Button variant="ghost" className="h-auto min-w-0 justify-start gap-3 whitespace-normal px-0 py-2 text-left" onClick={() => setExpanded(expanded === m.id ? null : m.id)} aria-expanded={expanded === m.id} aria-controls={`merchant-info-${m.id}`}>
                  <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", expanded === m.id && "rotate-180")} />
                    <span className="min-w-0"><span className="block break-words font-medium text-foreground">{m.merchant_name}</span><span className="mt-1 block break-words text-xs font-normal tabular-nums text-muted-foreground">{m.merchant_code} · UEN {m.uen_number ?? "—"} · {m.contact_phone} · {m.business_type}</span></span>
                </Button>
                <span className={cn("w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", kycStyle(m.kyc_status))}>{m.kyc_status}</span>
                <div className="flex gap-2">
                  {(m.kyc_status === "PENDING" || m.kyc_status === "UPSTREAM_REVIEW") && <Button size="sm" onClick={() => { if (application?.application_owner_id) void navigate({ search: { view: "agent", page: "onboarding", demo: true } }); else approve.mutate(m.id); }} disabled={approve.isPending || !allowed} title={!allowed ? t("reviewRequired") : undefined}>{approve.isPending && approve.variables === m.id ? <Loader2 className="animate-spin" /> : <Zap />}{application?.application_owner_id ? onboardingCopy[lang].details : t("approve")}</Button>}
                  <Button size="sm" variant="outline" onClick={() => setEditing({ id: m.id, name: m.merchant_name, code: m.merchant_code, isPrivate })}><SlidersHorizontal />{t("configureFees")}</Button>
                </div>
              </div>
              {expanded === m.id && <MerchantInformation merchantId={m.id} {...(application ? { application } : {})} />}
            </li>;
          })}
        </ul>
        <FeeDrawer merchant={editing} fees={fees} canEdit={!active && (!editing?.isPrivate || !!privateData?.canReview)} onClose={() => setEditing(null)} />
      </BentoCard>
      {!DEVELOPMENT_MODE && !session && <RegistrationAccess />}
      {session && privateQuery.isError && <Button variant="outline" onClick={() => void privateQuery.refetch()}>{t("loadFailed")} · {t("retry")}</Button>}
    </div>
  );
}

/** Canonical text for a numeric field: trims float noise, blank for invalid values. */
const display = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 1_000_000) / 1_000_000) : "");

/** Keeps digits plus at most one decimal point; everything else is typed by hand, no spinner arrows. */
function sanitizeDecimal(raw: string, integerOnly = false) {
  let out = "";
  let seenDot = false;
  for (const ch of raw) {
    if (ch >= "0" && ch <= "9") out += ch;
    else if (ch === "." && !integerOnly && !seenDot) { out += "."; seenDot = true; }
  }
  return out;
}

function DecimalInput({ id, value, onChange, integerOnly = false, className }: {
  id: string; value: number; onChange: (v: number) => void; integerOnly?: boolean; className?: string;
}) {
  const [draft, setDraft] = useState(display(value));
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!typing) setDraft(display(value));
  }, [value, typing]);

  const handle = (raw: string) => {
    const clean = sanitizeDecimal(raw, integerOnly);
    setDraft(clean);
    onChange(clean === "" ? Number.NaN : Number(clean));
  };

  return (
    <input id={id} type="text" inputMode={integerOnly ? "numeric" : "decimal"} autoComplete="off" spellCheck={false}
      value={draft} onChange={(e) => handle(e.target.value)}
      onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} className={className} />
  );
}

function RateField({ id, label, value, onChange, unit = "%", prefix, integerOnly = false }: { id: string; label: string; value: number; onChange: (v: number) => void; unit?: string; prefix?: string; integerOnly?: boolean }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-[11px] text-muted-foreground">{label}</label>
      <div className="flex items-center rounded-lg border border-input bg-card px-2">
        {prefix && <span className="shrink-0 pr-1 text-sm font-semibold text-muted-foreground">{prefix}</span>}
        <DecimalInput id={id} value={value} onChange={onChange} integerOnly={integerOnly}
          className="min-w-0 w-full bg-transparent py-1.5 text-sm font-semibold tabular-nums outline-hidden" />
        <span className="shrink-0 text-xs text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

function FeeDrawer({ merchant, fees, canEdit, onClose }: { merchant: EditingMerchant | null; fees: Fee[]; canEdit: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { active } = useSimulation();
  const invalidate = useInvalidate();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rates, setRates] = useState<Record<string, Pricing>>({});
  const [channel, setChannel] = useState("Alipay+");
  const [volume, setVolume] = useState(100000);
  const [count, setCount] = useState(1000);
  const [amount, setAmount] = useState(500);
  const [original, setOriginal] = useState<Record<string, Pricing>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const code = merchant?.code ?? "";

  useEffect(() => {
    if (!merchant) return;
    const next: Record<string, Pricing> = {};
    for (const c of CHANNELS) {
      const f = fees.find((x) => x.merchant_id === merchant.id && x.channel_code === c);
      next[c] = f ? { upstream: pct(f.upstream_cost_rate), merchant: pct(f.merchant_fee_rate), fx: pct(f.fx_markup_rate), service: pct(f.service_fee_rate), fixed: f.fixed_fee, settlement: f.settlement_days } : (DEFAULTS[c] ?? ZERO);
    }
    setRates(next); setOriginal(next); setTyped(""); setConfirmOpen(false); setHistoryOpen(false);
  }, [merchant, fees]);

  const cur = rates[channel] ?? DEFAULTS[channel] ?? ZERO;
  const set = (key: keyof Pricing, value: number) => setRates((r) => ({ ...r, [channel]: { ...(r[channel] ?? cur), [key]: value } }));
  const p = profitProjection(cur.upstream / 100, cur.merchant / 100, cur.fx / 100, volume, cur.service / 100, cur.fixed, count);
  let preview: ReturnType<typeof paymentFees> | null = null;
  try { preview = paymentFees(amount, cur.upstream / 100, cur.merchant / 100, cur.service / 100, cur.fixed); } catch { /* Invalid input is displayed below. */ }
  const valid = CHANNELS.every((c) => {
    const r = rates[c];
    return r && Object.values(r).every((v) => Number.isFinite(v) && v >= 0) && r.upstream <= 10 && r.merchant <= 10 && r.fx <= 5 && r.merchant >= r.upstream && r.merchant + r.service < 100 && Number.isInteger(r.settlement) && r.settlement <= 30;
  });

  const FIELDS: [keyof Pricing, string][] = [["upstream", t("upstreamCost")], ["merchant", t("merchantRate")], ["service", t("serviceRate")], ["fixed", t("fixedServiceFee")], ["fx", t("fxMarkup")], ["settlement", t("settlementCycle")]];
  const changes = CHANNELS.flatMap((c) => FIELDS.filter(([k]) => (original[c]?.[k] ?? 0) !== (rates[c]?.[k] ?? 0)).map(([k, label]) => ({ c, k, label, from: original[c]?.[k] ?? 0, to: rates[c]?.[k] ?? 0 })));
  const fmt = (k: keyof Pricing, v: number) => (k === "settlement" ? `T+${v}` : k === "fixed" ? v.toFixed(2) : `${v.toFixed(2)}%`);
  const show = (v: number, f: (n: number) => string) => (Number.isFinite(v) ? f(v) : "—");
  const bigMove = changes.some((x) => x.k !== "fixed" && x.k !== "settlement" && Math.abs(x.to - x.from) >= 0.5);

  const save = useMutation({
    mutationFn: async () => {
      if (!merchant) return;
      if (!valid || !canEdit) throw new Error("Invalid fees");
      for (const c of CHANNELS) {
        const r = rates[c]; if (!r) continue;
        const { error } = await supabase.rpc("update_fee_config_with_service", { p_merchant_id: merchant.id, p_channel: c, p_upstream: r.upstream / 100, p_merchant: r.merchant / 100, p_fx: r.fx / 100, p_service: r.service / 100, p_fixed: r.fixed, p_settlement_days: r.settlement });
        if (error) throw error;
      }
    },
    onSuccess: () => { invalidate(); toast.success(t("saved")); setConfirmOpen(false); onClose(); },
    onError: () => toast.error(t("invalidFees")),
  });

  return (
    <FloatingPanel
      open={!!merchant}
      onOpenChange={(o) => !o && onClose()}
      title={t("configureFees")}
      subtitle={merchant ? `${merchant.name} · ${code}` : undefined}
    >
        <div className="space-y-4">
          <Button size="sm" variant="ghost" className="mt-2 w-fit" onClick={() => setHistoryOpen(v => !v)} aria-expanded={historyOpen} aria-controls="merchant-fee-history"><History />{t("feeHistory")}<ChevronDown className={cn(historyOpen && "rotate-180")} /></Button>
          {historyOpen && merchant && !active && <div id="merchant-fee-history"><FeeChangeLog merchantId={merchant.id} isPrivate={merchant.isPrivate} /></div>}
          <fieldset disabled={!canEdit} className="space-y-4 disabled:opacity-60">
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
            <RateField id="r-settle" label={t("settlementCycle")} value={cur.settlement} prefix="T+" unit={t("days")} integerOnly onChange={(v) => set("settlement", v)} />
          </div>
          <div className="space-y-3 border-t border-border pt-4">
            <RateField id="r-amount" label={`${t("paymentPreview")} (SGD)`} value={amount} unit="SGD" onChange={setAmount} />
            {preview ? <dl className="space-y-2 text-xs tabular-nums">
              <p className="pt-1 text-[11px] font-medium text-muted-foreground">{t("merchantCharge")}</p>
              {([[`${t("merchantRate")} ${cur.merchant.toFixed(2)}%`, preview.merchantFee - preview.serviceFee], [`${t("serviceRate")} ${cur.service.toFixed(2)}%`, Math.max(0, preview.serviceFee - cur.fixed)], [t("fixedServiceFee"), cur.fixed]] as const).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="text-foreground">{value.toFixed(2)} SGD</dd></div>
              ))}
              <div className="flex justify-between gap-3 border-t border-border pt-2"><dt className="font-medium text-foreground">{t("totalMerchantFee")}</dt><dd className="font-semibold text-foreground">{preview.merchantFee.toFixed(2)} SGD</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("netToMerchant")}</dt><dd className="font-semibold text-foreground">{preview.merchantNet.toFixed(2)} SGD</dd></div>
              <p className="pt-2 text-[11px] font-medium text-muted-foreground">{t("platformSide")}</p>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{t("upstreamCost")} {cur.upstream.toFixed(2)}% · {t("paidToUpstream")}</dt><dd className="text-foreground">−{preview.upstreamFee.toFixed(2)} SGD</dd></div>
              <div className="flex justify-between gap-3"><dt className="font-medium text-foreground">{t("agentEarn")}</dt><dd className="font-semibold text-success">+{preview.agentProfit.toFixed(2)} SGD</dd></div>
            </dl> : <p role="alert" className="text-xs text-destructive">{t("invalidFees")}</p>}
          </div>
          <div className="rounded-2xl bg-muted/50 p-5 text-foreground">
            <p className="text-xs text-muted-foreground">{t("profitCalc")} · {channel}</p>
            <p className="mt-2 text-sm leading-relaxed">
              {t("spreadIs")} <b className="tabular-nums">{show(p.spreadPct, (n) => `${n.toFixed(2)}%`)}</b>
            </p>
            <label className="mt-3 block text-xs text-muted-foreground" htmlFor="vol">{t("monthlyVol")} (SGD)</label>
            <DecimalInput id="vol" value={volume} onChange={setVolume}
              className="mt-1 w-full rounded-lg bg-card px-3 py-1.5 text-sm font-semibold tabular-nums outline-hidden focus:ring-1 focus:ring-ring" />
            <label className="mt-3 block text-xs text-muted-foreground" htmlFor="monthly-count">{t("monthlyCount")}</label>
            <DecimalInput id="monthly-count" value={count} integerOnly onChange={(v) => setCount(Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0)}
              className="mt-1 w-full rounded-lg bg-card px-3 py-1.5 text-sm font-semibold tabular-nums outline-hidden focus:ring-1 focus:ring-ring" />
            <p className="mt-4 text-xs text-muted-foreground">{t("brings")}</p>
            <div className="mt-1 grid grid-cols-2 gap-3 tabular-nums">
              <div className="min-w-0"><p className="break-all text-2xl font-semibold">{show(p.feeProfit, (n) => n.toLocaleString("en-US"))}</p><p className="text-[11px] text-muted-foreground">SGD {t("feeIncome")}</p></div>
              <div className="min-w-0"><p className="break-all text-2xl font-semibold">{show(p.fxProfit, (n) => n.toLocaleString("en-US"))}</p><p className="text-[11px] text-muted-foreground">SGD {t("fxIncome")}</p></div>
            </div>
          </div>
          {!valid && <p role="alert" className="text-xs text-destructive">{t("invalidFees")}</p>}
          <Button className="w-full" size="lg" onClick={() => { setTyped(""); setConfirmOpen(true); }} disabled={save.isPending || !canEdit || !valid || changes.length === 0}>
            {changes.length === 0 ? t("noFeeChanges") : `${t("save")} · ${changes.length}`}
          </Button>
          </fieldset>
          {!canEdit && <p className="text-xs text-muted-foreground">{t("reviewRequired")}</p>}
          <Dialog open={confirmOpen} onOpenChange={(o) => !save.isPending && setConfirmOpen(o)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("feeConfirmTitle")}</DialogTitle>
                <DialogDescription>{merchant?.name} · {code}</DialogDescription>
              </DialogHeader>
              <ul className="max-h-60 space-y-1.5 overflow-y-auto text-sm tabular-nums">
                {changes.map((x) => (
                  <li key={`${x.c}-${x.k}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-lg bg-muted/60 px-3 py-2">
                    <span className="min-w-0 truncate text-muted-foreground">{x.c} · {x.label}</span>
                    <span><span className="text-muted-foreground line-through">{fmt(x.k, x.from)}</span> → <b className={x.to > x.from ? "text-success" : "text-destructive"}>{fmt(x.k, x.to)}</b></span>
                  </li>
                ))}
              </ul>
              {bigMove && <p role="alert" className="rounded-lg bg-warning/10 px-3 py-2 text-xs text-warning">{t("feeBigMove")}</p>}
              <label htmlFor="fee-confirm" className="text-xs text-muted-foreground">{t("typeToConfirm")} <b className="font-mono text-foreground">{code}</b></label>
              <Input id="fee-confirm" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className="font-mono" />
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={save.isPending}>{t("cancel")}</Button>
                <Button onClick={() => save.mutate()} disabled={save.isPending || !canEdit || typed.trim() !== code || !code}>
                  {save.isPending && <Loader2 className="animate-spin" />}{t("confirmSaveFees")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
    </FloatingPanel>
  );
}
