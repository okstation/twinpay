import { useSimulation } from "@/lib/simulation-context";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Users, ShieldCheck, LockKeyhole, Plus, Settings2, Loader2, Building2, Check } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import { accountCopy } from "@/lib/account-copy";
import { useAccountAccess } from "@/lib/account-queries";
import { merchantPermissions, platformPermissions, memberSchema } from "@/lib/account-permissions";
import { getAccountMembers, saveAccountMember } from "@/lib/account.functions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MerchantInformation } from "./MerchantInformation";
import { RegistrationAccess } from "./RegistrationAccess";
import type { Database } from "@/integrations/supabase/types";
import { DEVELOPMENT_MODE, DEVELOPMENT_APPLICATIONS_KEY, type DevelopmentApplication } from "@/lib/development-mode";
import { useMerchantDashboardOptions } from "@/lib/merchant-queries";

type Member = Database["public"]["Tables"]["account_members"]["Row"];
type Draft = { email: string; displayName: string; permissions: string[]; active: boolean };

export function AccountAccessNotice({ retry }: { retry?: () => void }) {
  const { lang } = useI18n();
  const c = accountCopy[lang];
  const access = useAccountAccess();
  return <section className="py-8"><LockKeyhole className="mb-4 size-8 text-muted-foreground" /><h2 className="mb-3 text-lg font-semibold">{access.checking ? c.loading : access.signedIn ? c.denied : c.noAccount}</h2>{!access.signedIn && <RegistrationAccess />}{retry && <Button variant="outline" onClick={retry}>{c.retry}</Button>}</section>;
}

export function AccountInformation() {
  const { active } = useSimulation();
  const access = useAccountAccess();
  const { lang } = useI18n();
  const c = accountCopy[lang];
  const demo = useSuspenseQuery(useMerchantDashboardOptions());
  const applications = useQuery({ queryKey: DEVELOPMENT_APPLICATIONS_KEY, queryFn: () => [] as DevelopmentApplication[], staleTime: Infinity });
  if (active) return <MerchantInformation merchantId={demo.data.merchant.id} application={demo.data.merchant} />;
  if (DEVELOPMENT_MODE) return <div className="space-y-8">{demo.data && <MerchantInformation merchantId={demo.data.merchant.id} application={demo.data.merchant} />}{applications.data?.map(m => <MerchantInformation key={m.id} merchantId={m.id} application={m} />)}</div>;
  if (!access.data?.owners.length) return <AccountAccessNotice />;
  return <div className="space-y-8">{access.data.owners.map(m => <section key={m.id}>
    <div className="mb-4 flex items-center gap-3"><Building2 className="size-6 text-primary" /><div className="min-w-0"><h2 className="break-words text-lg font-semibold">{m.merchant_name}</h2><p className="mt-1 text-xs text-muted-foreground">{m.merchant_code} · UEN {m.uen_number}</p></div><span className="ml-auto shrink-0 text-xs text-success">{m.kyc_status}</span></div>
    <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-3.5" />{c.documentRetention}</div>
    <MerchantInformation merchantId={m.id} application={m} />
  </section>)}</div>;
}

export function AccountSettings({ platform = false }: { platform?: boolean }) {
  const { lang } = useI18n();
  const c = accountCopy[lang];
  const access = useAccountAccess();
  const [chosen, setChosen] = useState<string | null>(null);
  const merchantId = platform ? null : chosen ?? access.data?.owners[0]?.id ?? null;
  const allowed = platform ? !!access.data?.isPlatformAdmin : !!merchantId && !!access.data?.ownerMerchantIds.includes(merchantId);
  const members = useQuery({ queryKey: ["account-members", platform, merchantId], queryFn: () => getAccountMembers({ data: { merchantId } }), enabled: allowed });
  const [editing, setEditing] = useState<Member | "new" | null>(null);
  if (!allowed) return <AccountAccessNotice {...(access.isError ? { retry: () => void access.refetch() } : {})} />;
  const rows = members.data ?? [];
  const moduleLabel = (p: string) => p === "overview" && platform ? c.profit : c[p as "overview"] ?? p;
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs text-muted-foreground">{platform ? c.platformScope : c.merchantScope}</p><h2 className="mt-1 text-lg font-semibold">{c.access}</h2></div><Button disabled={members.isPending || members.isError} onClick={() => setEditing("new")}><Plus className="size-4" />{c.add}</Button></div>
    {!platform && access.data && access.data.owners.length > 1 && <Select value={merchantId ?? ""} onValueChange={setChosen}><SelectTrigger className="max-w-md" aria-label={c.choose}><SelectValue /></SelectTrigger><SelectContent>{access.data.owners.map(m => <SelectItem key={m.id} value={m.id}>{m.merchant_name}</SelectItem>)}</SelectContent></Select>}
    <div className="grid gap-4 sm:grid-cols-3">{[{ label: c.total, value: String(rows.length), icon: Users }, { label: c.active, value: String(rows.filter(m => m.active).length), icon: ShieldCheck }, { label: c.protected, value: c.restricted, icon: LockKeyhole }].map(({ label, value, icon: Icon }) => <div key={label} className="rounded-2xl border border-border bg-card p-5 shadow-soft"><Icon className="mb-4 size-5 text-muted-foreground" /><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums">{value}</p></div>)}</div>
    {platform && <div className="flex flex-wrap items-center gap-3 border-y border-border py-4 text-sm"><ShieldCheck className="size-5 text-success" /><span className="font-medium">{c.primary}</span><span className="break-all text-muted-foreground">{access.data?.email}</span><span className="ml-auto text-xs text-success">{c.platformOwner}</span></div>}
    <section className="border-y border-border"><div className="flex items-center justify-between border-b border-border py-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><Users className="size-4" />{platform ? c.platformScope : c.merchantScope}</h3><span className="text-xs text-muted-foreground">{c.secure}</span></div>
      {members.isPending ? <Loader2 className="my-8 size-5 animate-spin text-muted-foreground" /> : members.isError ? <Button className="my-6" variant="outline" onClick={() => void members.refetch()}>{c.retry}</Button> : rows.length === 0 ? <div className="py-10 text-center"><Users className="mx-auto mb-3 size-7 text-muted-foreground" /><p className="text-sm text-muted-foreground">{platform ? c.emptyPlatform : c.empty}</p><Button variant="ghost" className="mt-3" onClick={() => setEditing("new")}><Plus />{c.add}</Button></div> : <ul className="divide-y divide-border">{rows.map(m => <li key={m.id} className="flex flex-wrap items-center gap-4 py-5"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">{m.display_name.slice(0, 1)}</span><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{m.display_name}</p><p className="mt-1 break-all text-xs text-muted-foreground">{m.email}</p><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">{m.permissions.map(p => <span key={p} className="flex items-center gap-1"><Check className="size-3 text-success" />{moduleLabel(p)}</span>)}{!m.permissions.length && c.noPermissions}</div></div><div className="text-right"><p className={m.active ? "text-xs font-medium text-success" : "text-xs font-medium text-muted-foreground"}>{m.active ? c.active : c.disabled}</p><p className="mt-1 text-[11px] text-muted-foreground">{c.updated} · {new Date(m.updated_at).toLocaleDateString("en-SG")}</p></div><Button size="sm" variant="outline" onClick={() => setEditing(m)}><Settings2 className="size-4" />{c.edit}</Button></li>)}</ul>}
    </section>
    {editing && <MemberEditor key={editing === "new" ? "new" : editing.id} member={editing === "new" ? null : editing} merchantId={merchantId} platform={platform} ownerEmail={access.data?.email ?? ""} onClose={() => setEditing(null)} />}
  </div>;
}

function MemberEditor({ member, merchantId, platform, ownerEmail, onClose }: { member: Member | null; merchantId: string | null; platform: boolean; ownerEmail: string; onClose: () => void }) {
  const { lang } = useI18n();
  const c = accountCopy[lang];
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft>({ email: member?.email ?? "", displayName: member?.display_name ?? "", permissions: member?.permissions ?? [], active: member?.active ?? true });
  const [confirming, setConfirming] = useState(false);
  const permissionList = platform ? platformPermissions : merchantPermissions;
  const label = (p: string) => p === "overview" && platform ? c.profit : c[p as "overview"] ?? p;
  const valid = memberSchema.safeParse({ ...draft, email: draft.email.trim(), merchantId }).success && draft.email.trim().toLowerCase() !== ownerEmail.toLowerCase();
  const changed = !member || draft.displayName !== member.display_name || draft.active !== member.active || [...draft.permissions].sort().join() !== [...member.permissions].sort().join();
  const save = useMutation({ mutationFn: () => saveAccountMember({ data: { ...draft, email: draft.email.trim(), merchantId } }), onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["account-members"] }); await qc.invalidateQueries({ queryKey: ["account-access"] }); toast.success(c.saved); onClose(); }, onError: () => toast.error(c.failed) });
  return <Dialog open onOpenChange={o => { if (!o && !save.isPending) onClose(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{confirming ? c.confirm : member ? c.edit : c.add}</DialogTitle><DialogDescription>{confirming ? c.confirmation : c.pendingLogin}</DialogDescription></DialogHeader>
    {confirming ? <div className="space-y-4"><p className="break-all text-sm font-semibold">{draft.displayName} · {draft.email}</p><div className="border-y border-border py-3"><p className="mb-2 text-xs text-muted-foreground">{c.permissions}</p><p className="text-sm text-muted-foreground">{member ? member.permissions.map(label).join(" · ") || c.noPermissions : c.added}</p><p className="my-2 text-sm">↓</p><p className="text-sm font-medium">{draft.permissions.map(label).join(" · ") || c.noPermissions}</p></div><p className="text-sm">{member ? (member.active ? c.active : c.disabled) + " → " : ""}{draft.active ? c.active : c.disabled}</p></div> : <div className="space-y-5"><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="member-name">{c.name}</Label><Input id="member-name" maxLength={120} value={draft.displayName} onChange={e => setDraft({ ...draft, displayName: e.target.value })} /></div><div className="space-y-2"><Label htmlFor="member-email">{c.email}</Label><Input id="member-email" type="email" maxLength={254} disabled={!!member} value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} /></div></div><div><p className="mb-3 text-sm font-medium">{c.permissions}</p><div className="grid gap-3 sm:grid-cols-2">{permissionList.map(p => <Label key={p} htmlFor={`permission-${p}`} className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 font-normal"><Checkbox id={`permission-${p}`} checked={draft.permissions.includes(p)} onCheckedChange={checked => setDraft({ ...draft, permissions: checked === true ? [...draft.permissions, p] : draft.permissions.filter(v => v !== p) })} />{label(p)}</Label>)}</div></div><div className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground"><LockKeyhole className="size-4" />{c.protected} · {c.restricted}</div><Label htmlFor="member-active" className="flex items-center gap-3"><Checkbox id="member-active" checked={draft.active} onCheckedChange={v => setDraft({ ...draft, active: v === true })} />{c.enabled}</Label></div>}
    <DialogFooter><Button variant="outline" disabled={save.isPending} onClick={() => confirming ? setConfirming(false) : onClose()}>{c.cancel}</Button><Button disabled={!valid || !changed || save.isPending} onClick={() => confirming ? save.mutate() : setConfirming(true)}>{save.isPending && <Loader2 className="animate-spin" />}{confirming ? c.confirmSave : c.save}</Button></DialogFooter>
  </DialogContent></Dialog>;
}