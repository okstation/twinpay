import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Loader2, Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { BentoCard } from "./Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAccountAccess } from "@/lib/account-queries";
import { useI18n } from "@/lib/i18n";
import { defaultMappingRules, mappingRulesSchema, onboardingCopy, type MappingRule } from "@/lib/onboarding";
import { getOnboardingRules, saveOnboardingRules } from "@/lib/onboarding.functions";

export const DEMO_ONBOARDING_RULES_KEY = ["demo-onboarding-rules"] as const;

export function OnboardingRuleEditor() {
  const { lang } = useI18n();
  const c = onboardingCopy[lang];
  const account = useAccountAccess();
  const isAdmin = account.signedIn && account.data?.isPlatformAdmin === true;
  const qc = useQueryClient();
  const save = useServerFn(saveOnboardingRules);
  const config = useQuery({ queryKey: ["onboarding-rules", account.data?.email], queryFn: () => getOnboardingRules(), enabled: isAdmin });
  const demo = useQuery({ queryKey: DEMO_ONBOARDING_RULES_KEY, queryFn: () => defaultMappingRules, staleTime: Infinity });
  const [rules, setRules] = useState<MappingRule[]>(defaultMappingRules);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setRules(isAdmin ? config.data?.rules ?? defaultMappingRules : demo.data ?? defaultMappingRules); }, [isAdmin, config.data, demo.data]);
  const valid = mappingRulesSchema.safeParse(rules).success;
  const dirty = JSON.stringify(rules) !== JSON.stringify(isAdmin ? config.data?.rules : demo.data);
  async function persist() {
    if (busy || !valid) return;
    if (!isAdmin) { qc.setQueryData(DEMO_ONBOARDING_RULES_KEY, rules); setConfirm(false); toast.success(c.unsaved); return; }
    if (!config.data) return;
    setBusy(true);
    try {
      await save({ data: { rules, version: config.data.version } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["onboarding-rules"] }), qc.invalidateQueries({ queryKey: ["onboarding-applications"] })]);
      setConfirm(false); toast.success(c.rulesSaved);
    } catch { toast.error(c.failure); } finally { setBusy(false); }
  }
  return <BentoCard title={c.mapping} action={<Settings2 className="size-4 text-info" />}>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><p className="max-w-2xl text-sm leading-6 text-muted-foreground">{c.remapped}</p><span className="text-xs font-medium text-info">{isAdmin ? `${c.version} ${config.data?.version ?? "—"}` : c.demo}</span></div>
    {!isAdmin && <p className="mb-4 text-xs text-muted-foreground">{c.unsaved}</p>}
    {config.isError && <Button variant="outline" onClick={() => void config.refetch()}>{c.refresh}</Button>}
    <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="pb-3 font-medium">{c.source}</th><th className="w-8" /><th className="pb-3 font-medium">{c.target}</th><th className="w-24 pb-3 text-center font-medium">{c.required}</th></tr></thead><tbody>{rules.map((rule, index) => <tr key={rule.source} className="border-b border-border/60 last:border-0"><td className="py-3 pr-4 font-mono text-xs">{rule.source}</td><td><ArrowRight className="size-3 text-muted-foreground" /></td><td className="py-3 pr-4"><Input aria-label={`${c.target}: ${rule.source}`} className="h-9 font-mono text-xs" value={rule.target} maxLength={64} disabled={busy || (isAdmin && !config.data)} onChange={event => setRules(previous => previous.map((item, i) => i === index ? { ...item, target: event.target.value } : item))} /></td><td className="text-center"><Switch aria-label={`${c.required}: ${rule.source}`} checked={rule.required} disabled={busy || (isAdmin && !config.data)} onCheckedChange={required => setRules(previous => previous.map((item, i) => i === index ? { ...item, required } : item))} /></td></tr>)}</tbody></table></div>
    {!valid && <p role="alert" className="mt-3 text-sm text-destructive">{c.rulesInvalid}</p>}
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"><p className="max-w-2xl text-xs leading-5 text-muted-foreground">{c.upstreamNote}</p><Button size="sm" disabled={busy || !valid || !dirty || (isAdmin && !config.data)} onClick={() => setConfirm(true)}><Save className="size-4" />{c.saveRules}</Button></div>
    <Dialog open={confirm} onOpenChange={open => !busy && setConfirm(open)}><DialogContent><DialogHeader><DialogTitle>{c.confirmRules}</DialogTitle><DialogDescription>{isAdmin ? c.rulesNote : c.unsaved}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={busy} onClick={() => setConfirm(false)}>{c.cancel}</Button><Button disabled={busy} onClick={() => void persist()}>{busy && <Loader2 className="size-4 animate-spin" />}{c.confirm}</Button></DialogFooter></DialogContent></Dialog>
  </BentoCard>;
}