import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck, Landmark, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { merchantDashboardQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BentoCard } from "./Card";

type Bank = { bank_name?: string; account_name?: string; account_no?: string; swift?: string; payout_method?: string };
const BANKS = ["DBS Bank Singapore", "OCBC Bank", "UOB"];

export function ProfilePage() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const m = data.merchant;
  const [editPhone, setEditPhone] = useState(false);
  const [phone, setPhone] = useState(m.contact_phone.replace(/^\+65\s?/, ""));
  const refresh = () => void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] });

  const savePhone = useMutation({
    mutationFn: async () => {
      const digits = phone.replace(/\D/g, "");
      const { error } = await supabase.rpc("update_merchant_phone", { p_merchant_code: CURRENT_MERCHANT_CODE, p_phone: `+65 ${digits.slice(0, 4)} ${digits.slice(4)}` });
      if (error) throw error;
    },
    onSuccess: () => { refresh(); setEditPhone(false); toast.success(t("phoneSaved")); },
    onError: () => toast.error(t("invalidInput")),
  });

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt><dd className="text-right font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
      <BentoCard title={t("kycInfo")} className="md:col-span-12">
        <div className="mb-3 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-gradient-ink text-sm font-bold text-ink-foreground">MS</span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-foreground">{m.merchant_name}</p>
            <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success"><BadgeCheck className="size-3" />{m.kyc_status}</span>
          </div>
        </div>
        <dl className="divide-y divide-border">
          {row(t("merchantNo"), m.merchant_code)}
          {row(t("uen"), m.uen_number)}
          {row(t("subMid"), m.upstream_sub_mid)}
          {row(t("bizMode"), m.business_type)}
          {row(t("phone"), editPhone ? (
            <form onSubmit={(e) => { e.preventDefault(); savePhone.mutate(); }} className="flex items-center gap-2">
              <span className="text-muted-foreground">+65</span>
              <Input aria-label={t("phone")} value={phone} onChange={(e) => setPhone(e.target.value)} className="h-8 w-32" />
              <Button size="sm" type="submit" disabled={savePhone.isPending}>{savePhone.isPending && <Loader2 className="animate-spin" />}{t("save")}</Button>
              <Button size="sm" variant="ghost" type="button" onClick={() => setEditPhone(false)}>{t("cancel")}</Button>
            </form>
          ) : (
            <span className="inline-flex items-center gap-2">{m.contact_phone}
              <button onClick={() => setEditPhone(true)} aria-label={`${t("edit")} ${t("phone")}`} className="text-muted-foreground hover:text-foreground"><Pencil className="size-3.5" /></button>
            </span>
          ))}
        </dl>
      </BentoCard>

      <BentoCard title={t("myRates")} className="md:col-span-12">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {data.fees.map((f) => (
            <div key={f.id} className="rounded-xl border border-border p-4">
              <p className="text-sm font-medium text-foreground">{f.channel_code}</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{(f.merchant_fee_rate * 100).toFixed(2)}%</p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">{t("serviceFee")} +{(f.service_fee_rate * 100).toFixed(2)}% · {t("fixedServiceFee")} {f.fixed_fee.toFixed(2)} ({t("txCurrencyUnit")})</p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">{t("fxSpreadLabel")} {(f.fx_markup_rate * 100).toFixed(2)}%</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">{t("gstNote")}</p>
      </BentoCard>

    </div>
  );
}

export function BankPage() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const bank = (data.merchant.settlement_bank ?? {}) as Bank;
  const [bankOpen, setBankOpen] = useState(false);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] });
  const row = (label: string, value?: string) => (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2.5 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="text-right font-medium tabular-nums text-foreground">{value || "—"}</dd></div>
  );
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
      <BentoCard title={t("bankAccounts")} className="md:col-span-6"
        action={<Button size="sm" variant="outline" onClick={() => setBankOpen(true)}><Pencil />{t("editBank")}</Button>}>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-ink p-5 text-ink-foreground">
          <div className="flex items-center justify-between"><Landmark className="size-5 opacity-80" /><span className="text-xs tracking-wider opacity-60">{bank.swift}</span></div>
          <p className="mt-6 text-lg font-semibold tracking-wider tabular-nums">{bank.account_no}</p>
          <p className="mt-1 text-xs opacity-70">{bank.account_name}</p>
          <p className="mt-4 text-sm font-medium">{bank.bank_name}</p>
          <p className="text-[11px] opacity-60">{bank.payout_method}</p>
        </div>
      </BentoCard>

      <BentoCard title={t("accountDetails")} className="md:col-span-6">
        <dl className="divide-y divide-border">
          {row(t("bankName"), bank.bank_name)}
          {row(t("accountName"), bank.account_name)}
          {row(t("accountNo"), bank.account_no)}
          {row("SWIFT", bank.swift)}
          {row(t("payoutMethod"), bank.payout_method)}
        </dl>
      </BentoCard>
      <BankDialog open={bankOpen} onOpenChange={setBankOpen} bank={bank} onSaved={refresh} />
    </div>
  );
}

function BankDialog({ open, onOpenChange, bank, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; bank: Bank; onSaved: () => void }) {
  const { t } = useI18n();
  const [bankName, setBankName] = useState(bank.bank_name ?? BANKS[0] ?? "");
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const { error } = await supabase.rpc("update_settlement_bank", {
        p_merchant_code: CURRENT_MERCHANT_CODE, p_bank_name: bankName,
        p_account_name: String(f.get("accName") ?? ""), p_account_no: String(f.get("accNo") ?? "").trim(),
        p_swift: String(f.get("swift") ?? "").trim().toUpperCase(),
      });
      if (error) throw error;
    },
    onSuccess: () => { onSaved(); onOpenChange(false); toast.success(t("bankSaved")); },
    onError: () => toast.error(t("invalidInput")),
  });
  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("editBank")}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("bankName")}</Label>
            <div role="group" className="flex flex-wrap gap-1.5">
              {BANKS.map((b) => (
                <button type="button" key={b} onClick={() => setBankName(b)} aria-pressed={bankName === b}
                  className={bankName === b ? "rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground" : "rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground"}>{b}</button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="b-accName">{t("accountName")}</Label><Input id="b-accName" name="accName" required defaultValue={bank.account_name} /></div>
          <div className="space-y-1.5"><Label htmlFor="b-accNo">{t("accountNo")}</Label><Input id="b-accNo" name="accNo" required pattern="[0-9\-]{6,24}" defaultValue={bank.account_no} /></div>
          <div className="space-y-1.5"><Label htmlFor="b-swift">SWIFT</Label><Input id="b-swift" name="swift" defaultValue={bank.swift} placeholder="DBSSSGSG" /></div>
          <Button type="submit" className="w-full" disabled={save.isPending}>{save.isPending && <Loader2 className="animate-spin" />}{t("save")}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
