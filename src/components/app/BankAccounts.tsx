import { useSimulation } from "@/lib/simulation-context";
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Check, Landmark, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { bankAccounts, selectedBank, type BankAccount } from "@/lib/bank-accounts";
import { CURRENT_MERCHANT_CODE, useMerchantDashboardOptions } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const BANKS = ["DBS Bank Singapore", "OCBC Bank", "UOB"];
type Editor = { mode: "add" } | { mode: "edit"; bank: BankAccount };

export function BankPage() {
  const { active } = useSimulation();
  const { t } = useI18n();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(useMerchantDashboardOptions());
  const accounts = bankAccounts(data.merchant.settlement_bank);
  const [selectedId, setSelectedId] = useState("");
  const bank = selectedBank(accounts, selectedId);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<BankAccount | null>(null);
  const refresh = async () => { await qc.invalidateQueries({ queryKey: ["merchant-dashboard"] }); };
  const remove = useMutation({
    mutationFn: async (account: BankAccount) => {
      if (active) throw new Error("模拟商户不可修改原演示数据");
      const { error } = await supabase.rpc("manage_settlement_bank_account", { p_merchant_code: CURRENT_MERCHANT_CODE, p_action: "delete", p_account_id: account.id });
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); setDeleting(null); toast.success(t("bankDeleted")); },
    onError: () => toast.error(t("loadFailed")),
  });
  const details = bank ? [[t("bankName"), bank.bank_name], [t("accountName"), bank.account_name], [t("accountNo"), bank.account_no], ["SWIFT", bank.swift], [t("payoutMethod"), bank.payout_method]] : [];

  return (
    <section className="overflow-hidden rounded-2xl bg-card shadow-soft">
      <header className="flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3"><Landmark className="size-5 text-muted-foreground" /><h2 className="font-semibold text-foreground">{t("bankAccountList")}</h2><span className="text-sm tabular-nums text-muted-foreground">{accounts.length}</span></div>
        <Button disabled={!!active} onClick={() => setEditor({ mode: "add" })}><Plus />{t("addBankAccount")}</Button>
      </header>
      {bank ? <div className="grid min-h-[380px] grid-cols-[minmax(300px,0.85fr)_minmax(420px,1.15fr)]">
        <div className="p-5">
          <div className="flex flex-col gap-3">
            {accounts.map((account, index) => <Button key={account.id} variant="ghost" aria-label={`${account.bank_name} ${account.account_no}`} aria-pressed={bank.id === account.id} onClick={() => setSelectedId(account.id)} className={`h-auto w-full justify-start whitespace-normal rounded-2xl p-4 text-left ${bank.id === account.id ? "bg-card shadow-soft hover:bg-muted/30" : "bg-muted/30 hover:bg-muted/60"}`}>
              <span className="mr-2 grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-foreground"><Landmark /></span>
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-foreground">{account.bank_name}</span>{index === 0 && <span className="shrink-0 text-[11px] font-medium text-success">{t("bankDefault")}</span>}</span>
                <span className="text-lg font-semibold tabular-nums text-foreground">{account.account_no}</span>
                <span className="break-words text-xs text-muted-foreground">{account.account_name}</span>
              </span>
              <span className="ml-2 w-4 shrink-0">{bank.id === account.id && <Check className="text-primary" />}</span>
            </Button>)}
          </div>
        </div>
        <div className="min-w-0 px-7 py-6">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h3 className="font-semibold text-foreground">{t("accountDetails")}</h3>
            <div className="flex items-center gap-2"><Button disabled={!!active} variant="outline" size="sm" onClick={() => setEditor({ mode: "edit", bank })}><Pencil />{t("edit")}</Button><Button disabled={!!active} variant="ghost" size="icon" aria-label={t("deleteBankAccount")} title={t("deleteBankAccount")} onClick={() => setDeleting(bank)} className="text-destructive hover:text-destructive"><Trash2 /></Button></div>
          </div>
          <dl className="divide-y divide-border">{details.map(([label, value]) => <div key={label} className="grid grid-cols-[120px_minmax(0,1fr)] gap-5 py-4 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="break-words font-medium tabular-nums text-foreground">{value || "—"}</dd></div>)}</dl>
        </div>
      </div> : <div className="flex min-h-[380px] flex-col items-center justify-center gap-4"><Landmark className="size-10 text-muted-foreground" /><p className="text-sm text-muted-foreground">{t("bankEmpty")}</p><Button variant="outline" onClick={() => setEditor({ mode: "add" })}><Plus />{t("addBankAccount")}</Button></div>}

      {editor && <BankEditor key={editor.mode === "edit" ? editor.bank.id : "add"} editor={editor} onClose={() => setEditor(null)} onSaved={async id => { setSelectedId(id); await refresh(); setEditor(null); }} />}
      <Dialog open={!!deleting} onOpenChange={open => { if (!open && !remove.isPending) setDeleting(null); }}>
        <DialogContent><DialogHeader><DialogTitle>{t("deleteBankAccount")}</DialogTitle><DialogDescription>{t("bankDeleteNote")}</DialogDescription></DialogHeader>
          <div className="border-y border-border py-4"><p className="font-semibold text-foreground">{deleting?.bank_name}</p><p className="mt-2 tabular-nums text-foreground">{deleting?.account_no}</p><p className="mt-1 text-sm text-muted-foreground">{deleting?.account_name}</p></div>
          {deleting?.id === accounts[0]?.id && <p className="text-sm text-warning">{t("bankDeleteDefaultNote")}</p>}
          <div className="flex justify-end gap-2"><Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>{t("cancel")}</Button><Button variant="destructive" disabled={remove.isPending || !deleting} onClick={() => { if (deleting) remove.mutate(deleting); }}>{remove.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}{t("confirmBankDeletion")}</Button></div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function BankEditor({ editor, onClose, onSaved }: { editor: Editor; onClose: () => void; onSaved: (id: string) => Promise<void> }) {
  const { t } = useI18n();
  const { active } = useSimulation();
  const bank = editor.mode === "edit" ? editor.bank : undefined;
  const [bankName, setBankName] = useState(bank?.bank_name ?? BANKS[0] ?? "");
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      if (active) throw new Error("模拟商户不可修改原演示数据");
      const accountNo = String(form.get("accountNo") ?? "").trim();
      const { data, error } = await supabase.rpc("manage_settlement_bank_account", {
        p_merchant_code: CURRENT_MERCHANT_CODE, p_action: editor.mode, p_account_id: bank?.id ?? "",
        p_bank_name: bankName, p_account_name: String(form.get("accountName") ?? "").trim(),
        p_account_no: accountNo, p_swift: String(form.get("swift") ?? "").trim().toUpperCase(),
      });
      if (error) throw error;
      return bankAccounts(data).find(a => a.bank_name === bankName && a.account_no === accountNo)?.id ?? "";
    },
    onSuccess: async id => { await onSaved(id); toast.success(t("bankSaved")); },
    onError: (error: Error) => toast.error(t(error.message.includes("duplicate bank account") ? "bankDuplicate" : "invalidInput")),
  });
  const submit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); };
  return <Dialog open onOpenChange={open => { if (!open && !save.isPending) onClose(); }}><DialogContent className="max-w-xl" aria-describedby={undefined}>
    <DialogHeader><DialogTitle>{t(editor.mode === "add" ? "addBankAccount" : "editBank")}</DialogTitle></DialogHeader>
    <form onSubmit={submit} className="space-y-5">
      <div className="space-y-2"><Label>{t("bankName")}</Label><div role="group" aria-label={t("bankName")} className="flex gap-2">{BANKS.map(name => <Button key={name} type="button" size="sm" variant={bankName === name ? "default" : "outline"} aria-pressed={bankName === name} onClick={() => setBankName(name)}>{name}</Button>)}</div></div>
      <div className="space-y-2"><Label htmlFor="bank-account-name">{t("accountName")}</Label><Input id="bank-account-name" name="accountName" minLength={2} required defaultValue={bank?.account_name ?? ""} /></div>
      <div className="grid grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="bank-account-no">{t("accountNo")}</Label><Input id="bank-account-no" name="accountNo" required pattern="[0-9\-]{6,24}" defaultValue={bank?.account_no ?? ""} className="tabular-nums" /></div><div className="space-y-2"><Label htmlFor="bank-swift">SWIFT</Label><Input id="bank-swift" name="swift" pattern="([A-Za-z0-9]{8}|[A-Za-z0-9]{11})?" defaultValue={bank?.swift ?? ""} className="uppercase" /></div></div>
      <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="outline" type="button" disabled={save.isPending} onClick={onClose}>{t("cancel")}</Button><Button type="submit" disabled={save.isPending}>{save.isPending && <Loader2 className="animate-spin" />}{t("save")}</Button></div>
    </form>
  </DialogContent></Dialog>;
}