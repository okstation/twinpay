import { useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, ChevronLeft, ChevronRight, FileCheck2, FileJson2, Loader2, RefreshCw, ShieldCheck, Workflow } from "lucide-react";
import { toast } from "sonner";
import { BentoCard } from "./Card";
import { MerchantInformation } from "./MerchantInformation";
import { DEMO_ONBOARDING_RULES_KEY } from "./OnboardingRuleEditor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAccountAccess } from "@/lib/account-queries";
import { useI18n } from "@/lib/i18n";
import { canActivateOnboarding, defaultMappingRules, mapOnboarding, onboardingCopy, onboardingStates, type OnboardingState } from "@/lib/onboarding";
import { getOnboardingApplications, reviewOnboarding } from "@/lib/onboarding.functions";
import type { Database } from "@/integrations/supabase/types";

type Merchant = Database["public"]["Tables"]["merchants"]["Row"];
type Flow = Database["public"]["Tables"]["merchant_onboarding_workflows"]["Row"];
type Item = Flow & { merchant: Merchant };
const route = getRouteApi("/");
const stateOf = (state: string): OnboardingState => state === "ACTIVE" || state === "REJECTED" || state === "REVIEW" ? state : "NEEDS_INFO";
const stateClass = (state: string) => state === "ACTIVE" ? "bg-success/10 text-success" : state === "REJECTED" ? "bg-destructive/10 text-destructive" : state === "REVIEW" ? "bg-info/10 text-info" : "bg-warning/10 text-warning";

function demoMerchant(name: string): Merchant {
  return { id: "00000000-0000-4000-8000-000000000001", merchant_code: "DEMO-INTAKE-001", merchant_name: name, contact_phone: "+6561234567", business_type: "HYBRID", kyc_status: "PENDING", upstream_sub_mid: null, br_number: null, website_or_pos_sn: null, settlement_bank: { bank_name: "DBS Bank Singapore", account_name: "Marina Trade Demo", account_no: "0000000000" }, reject_reason: null, created_at: new Date().toISOString(), uen_number: "202318920W", outlets_and_terminals: null, application_owner_id: null, contact_name: "Demo Contact", contact_email: "demo@example.com", registered_address: "Singapore · synthetic application", business_website: null, application_documents: [], registration_region: "SG" };
}

export function AgentOnboarding() {
  const { lang } = useI18n();
  const c = onboardingCopy[lang];
  const account = useAccountAccess();
  const isAdmin = account.signedIn && account.data?.isPlatformAdmin === true;
  const navigate = route.useNavigate();
  const qc = useQueryClient();
  const review = useServerFn(reviewOnboarding);
  const [page, setPage] = useState(0);
  const [state, setState] = useState<"ALL" | OnboardingState>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [demo, setDemo] = useState<Merchant | null>(null);
  const [demoDecision, setDemoDecision] = useState<OnboardingState | null>(null);
  const [demoNote, setDemoNote] = useState("");
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const rules = useQuery({ queryKey: DEMO_ONBOARDING_RULES_KEY, queryFn: () => defaultMappingRules, staleTime: Infinity });
  const applications = useQuery({ queryKey: ["onboarding-applications", account.data?.email, page, state], queryFn: () => getOnboardingApplications({ data: { page, state } }), enabled: isAdmin, refetchInterval: isAdmin ? 30000 : false });
  const demoMapping = demo ? mapOnboarding(demo, rules.data ?? defaultMappingRules) : null;
  const demoItems: Item[] = demo && demoMapping ? [{ merchant: demo, merchant_id: demo.id, state: demoDecision ?? demoMapping.state, mapped_payload: JSON.parse(JSON.stringify(demoMapping.payload)), missing_fields: demoMapping.missing, rule_version: 1, mapped_at: demo.created_at ?? "", submitted_at: demo.created_at ?? "", reviewed_at: demoDecision ? new Date().toISOString() : null, reviewed_by: null, review_note: demoNote }] : [];
  const realItems: Item[] = (applications.data?.rows ?? []).flatMap(item => item.merchant ? [{ ...item, merchant: item.merchant }] : []);
  const items = isAdmin ? realItems : demoItems.filter(item => state === "ALL" || state === item.state);
  const selected = items.find(item => item.merchant_id === selectedId);
  const total = isAdmin ? applications.data?.total ?? 0 : items.length;
  const eligible = selected && canActivateOnboarding(stateOf(selected.state), selected.missing_fields, isAdmin || !!demo);

  function openReview(value: "approve" | "reject") { setDecision(value); setCode(""); setNote(""); setChecked(false); }
  async function confirmReview() {
    if (!selected || !decision || busy || !checked || code !== selected.merchant.merchant_code || (decision === "reject" && note.trim().length < 2) || (decision === "approve" && !eligible)) return;
    if (!isAdmin) {
      setDemoDecision(decision === "approve" ? "ACTIVE" : "REJECTED"); setDemoNote(note); setDecision(null);
      toast.success(decision === "approve" ? c.demoApproved : c.demoRejected); return;
    }
    setBusy(true);
    try {
      await review({ data: { merchantId: selected.merchant_id, merchantCode: code, decision, note, ruleVersion: selected.rule_version, reviewed: true } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["onboarding-applications"] }), qc.invalidateQueries({ queryKey: ["private-applications"] }), qc.invalidateQueries({ queryKey: ["agent-overview"] }), qc.invalidateQueries({ queryKey: ["account-access"] }), qc.invalidateQueries({ queryKey: ["merchant-dashboard"] })]);
      setDecision(null); toast.success(decision === "approve" ? c.activated : c.rejected);
    } catch { toast.error(c.failure); } finally { setBusy(false); }
  }

  return <div className="space-y-5">
    <ol className="grid grid-cols-2 gap-4 border-b border-border pb-6 lg:grid-cols-4">{[{ label: c.received, icon: FileCheck2 }, { label: c.mapped, icon: Workflow }, { label: c.review, icon: ShieldCheck }, { label: c.activation, icon: Check }].map((step, index) => <li key={step.label} className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-info/10 text-info"><step.icon className="size-4" /></span><div><span className="text-[11px] text-muted-foreground">0{index + 1}</span><p className="text-sm font-medium">{step.label}</p></div></li>)}</ol>
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="max-w-2xl"><p className="text-sm text-muted-foreground">{c.remapped}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{c.upstreamNote}</p></div><Button variant="outline" size="sm" onClick={() => void navigate({ search: { view: "agent", page: "settings", demo: true } })}><Workflow className="size-4" />{c.ruleSettings}<ArrowRight className="size-3" /></Button></div>
    {!isAdmin && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"><p className="max-w-2xl text-sm text-muted-foreground">{c.signIn}</p><Button size="sm" variant="outline" onClick={() => { const merchant = demoMerchant(c.demoName); setDemo(merchant); setDemoDecision(null); setDemoNote(""); setSelectedId(merchant.id); }}><FileJson2 className="size-4" />{c.demoLoad}</Button></div>}
    <BentoCard title={isAdmin ? c.private : c.demo} action={<Button variant="ghost" size="icon" aria-label={c.refresh} title={c.refresh} disabled={applications.isFetching} onClick={() => { if (isAdmin) void applications.refetch(); }}><RefreshCw className={applications.isFetching ? "size-4 animate-spin" : "size-4"} /></Button>}>
      <div className="mb-5 flex flex-wrap gap-2">{(["ALL", ...onboardingStates] as const).map(filter => <Button key={filter} size="sm" variant={state === filter ? "default" : "outline"} aria-pressed={state === filter} onClick={() => { setState(filter); setPage(0); setSelectedId(null); }}>{filter === "ALL" ? c.all : c[filter]}</Button>)}</div>
      {isAdmin && applications.isPending ? <div className="flex min-h-32 items-center justify-center"><Loader2 className="size-5 animate-spin text-info" /></div> : applications.isError && isAdmin ? <p role="alert" className="py-8 text-sm text-destructive">{c.failure}</p> : !items.length ? <p className="py-10 text-center text-sm text-muted-foreground">{c.noRows}</p> : <ul className="divide-y divide-border">{items.map(item => <li key={item.merchant_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-4"><div className="min-w-0"><p className="break-words text-sm font-semibold">{item.merchant.merchant_name}</p><p className="mt-1 text-xs tabular-nums text-muted-foreground">{item.merchant.merchant_code} · {new Date(item.submitted_at).toLocaleString("en-SG", { hour12: false })}</p><span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${stateClass(item.state)}`}>{c[stateOf(item.state)]}</span></div><Button variant={selectedId === item.merchant_id ? "default" : "outline"} size="sm" onClick={() => setSelectedId(item.merchant_id)}><FileCheck2 className="size-4" />{c.details}</Button></li>)}</ul>}
      <div className="mt-4 flex items-center justify-between border-t border-border pt-4"><span className="text-xs tabular-nums text-muted-foreground">{total} {c.count}</span><div className="flex gap-2"><Button variant="outline" size="icon" title={c.previous} aria-label={c.previous} disabled={page === 0 || applications.isFetching} onClick={() => { setPage(previous => previous - 1); setSelectedId(null); }}><ChevronLeft className="size-4" /></Button><Button variant="outline" size="icon" title={c.next} aria-label={c.next} disabled={!isAdmin || (page + 1) * 25 >= total || applications.isFetching} onClick={() => { setPage(previous => previous + 1); setSelectedId(null); }}><ChevronRight className="size-4" /></Button></div></div>
    </BentoCard>
    {selected && <div className="space-y-5 border-t border-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{selected.merchant.merchant_name}</h2><p className="mt-1 font-mono text-xs text-muted-foreground">{selected.merchant.merchant_code}</p></div><Button size="sm" variant="ghost" onClick={() => setSelectedId(null)}><ChevronLeft className="size-4" />{c.back}</Button></div>
      <MerchantInformation merchantId={selected.merchant_id} application={selected.merchant} />
      <BentoCard title={c.mapping} action={<span className="text-xs text-muted-foreground">{c.version} {selected.rule_version}</span>}>
        {selected.missing_fields.length > 0 ? <p className="mb-4 break-words text-sm text-warning">{c.missing}: {selected.missing_fields.join(" · ")}</p> : <p className="mb-4 text-sm text-success">{c.ready}</p>}
        <details><summary className="cursor-pointer text-sm text-muted-foreground">{c.mappedPayload}</summary><pre className="mt-3 max-h-80 overflow-auto rounded-lg border border-border bg-muted/30 p-4 font-mono text-xs leading-6">{JSON.stringify(selected.mapped_payload, null, 2)}</pre></details>
        {selected.reviewed_at && <p className="mt-4 text-xs text-muted-foreground">{c.reviewedAt}: {new Date(selected.reviewed_at).toLocaleString("en-SG", { hour12: false })} · {selected.review_note || "—"}</p>}
        {["NEEDS_INFO", "REVIEW"].includes(selected.state) && <div className="mt-5 flex flex-wrap gap-3 border-t border-border pt-4"><Button disabled={!eligible || busy} onClick={() => openReview("approve")}><ShieldCheck className="size-4" />{c.approve}</Button><Button variant="outline" disabled={busy} onClick={() => openReview("reject")}>{c.reject}</Button></div>}
      </BentoCard>
    </div>}
    <Dialog open={!!decision} onOpenChange={open => !open && !busy && setDecision(null)}><DialogContent><DialogHeader><DialogTitle>{decision === "approve" ? c.confirmApprove : c.confirmReject}</DialogTitle><DialogDescription>{selected?.merchant.merchant_name} · {selected?.merchant.merchant_code}<span className="mt-2 block">{c.upstreamNote}</span></DialogDescription></DialogHeader><div className="space-y-4"><div><label htmlFor="onboarding-confirm-code" className="mb-1.5 block text-sm">{c.confirmCode}</label><Input id="onboarding-confirm-code" value={code} disabled={busy} onChange={event => setCode(event.target.value)} /></div><div><label htmlFor="onboarding-review-note" className="mb-1.5 block text-sm">{c.note}</label><Textarea id="onboarding-review-note" value={note} disabled={busy} maxLength={1000} onChange={event => setNote(event.target.value)} /></div><label className="flex items-start gap-2 text-sm leading-6"><input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" checked={checked} disabled={busy} onChange={event => setChecked(event.target.checked)} />{c.confirmReview}</label></div><DialogFooter><Button variant="outline" disabled={busy} onClick={() => setDecision(null)}>{c.cancel}</Button><Button disabled={busy || !checked || code !== selected?.merchant.merchant_code || (decision === "reject" && note.trim().length < 2)} onClick={() => void confirmReview()}>{busy && <Loader2 className="size-4 animate-spin" />}{c.confirm}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}