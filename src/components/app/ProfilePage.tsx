import { useSimulation } from "@/lib/simulation-context";
import { useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BadgeCheck, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMerchantDashboardOptions, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { BentoCard } from "./Card";


export function ProfilePage() {
  const { active } = useSimulation();
  const { t } = useI18n();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(useMerchantDashboardOptions());
  const m = data.merchant;
  const [editPhone, setEditPhone] = useState(false);
  const [phone, setPhone] = useState(m.contact_phone.replace(/^\+65\s?/, ""));
  const refresh = () => void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] });

  const savePhone = useMutation({
    mutationFn: async () => {
      if (active) throw new Error("模拟商户不可修改原演示数据");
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
              <button disabled={!!active} onClick={() => setEditPhone(true)} aria-label={`${t("edit")} ${t("phone")}`} className="text-muted-foreground hover:text-foreground"><Pencil className="size-3.5" /></button>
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
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">{t("serviceFee")} +{(f.service_fee_rate * 100).toFixed(2)}% · {t("fixedServiceFee")} {f.fixed_fee.toFixed(2)} ({t("txCurrencyUnit")}) · {t("settlementCycle")} T+{f.settlement_days}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">{t("gstNote")}</p>
      </BentoCard>

    </div>
  );
}

export { BankPage } from "./BankAccounts";
