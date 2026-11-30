import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";

const MODES = ["POS", "ONLINE", "HYBRID"] as const;
const BANKS = ["DBS Bank Singapore", "OCBC Bank", "UOB"];

export function ApplicationForm() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [mode, setMode] = useState<(typeof MODES)[number]>("HYBRID");
  const [bankName, setBankName] = useState(BANKS[0] ?? "");
  const mut = useMutation({
    mutationFn: async (f: FormData) => {
      const { data, error } = await supabase.rpc("submit_merchant_application", {
        p_name: String(f.get("name") ?? ""),
        p_uen: String(f.get("uen") ?? "").trim().toUpperCase(),
        p_phone: "+65 " + String(f.get("phone") ?? "").replace(/\D/g, "").replace(/^(\d{4})(\d{4})$/, "$1 $2"),
        p_business_type: mode,
        p_bank: { bank_name: bankName, account_name: String(f.get("accName") ?? ""), account_no: String(f.get("accNo") ?? ""), payout_method: "FAST" },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (code) => {
      void qc.invalidateQueries({ queryKey: ["agent-overview"] });
      toast.success(t("submitted"), { description: code });
    },
    onError: () => toast.error(t("submitFailed")),
  });
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    mut.mutate(new FormData(form), { onSuccess: () => form.reset() });
  };
  const pill = (active: boolean) => cn("rounded-full px-3 py-1.5 text-xs font-medium", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground");

  return (
    <BentoCard title={t("newApplication")} className="md:col-span-12">
      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="name">{t("companyName")}</Label><Input id="name" name="name" required placeholder="Lion City Bakery Pte. Ltd." /></div>
        <div className="space-y-1.5"><Label htmlFor="uen">{t("uen")}</Label><Input id="uen" name="uen" required pattern="[0-9A-Za-z]{9,10}" placeholder="202419882K" /></div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">{t("phone")}</Label>
          <div className="flex"><span className="grid place-items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">+65</span>
            <Input id="phone" name="phone" required pattern="[0-9 ]{8,9}" placeholder="9123 4567" className="rounded-l-none" /></div>
        </div>
        <div className="space-y-1.5">
          <Label>{t("bizMode")}</Label>
          <div role="group" className="flex gap-1.5">
            {MODES.map((md) => <button type="button" key={md} onClick={() => setMode(md)} aria-pressed={mode === md} className={pill(mode === md)}>{t(`mode${md}`)}</button>)}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>{t("bankName")}</Label>
          <div role="group" className="flex flex-wrap gap-1.5">
            {BANKS.map((b) => <button type="button" key={b} onClick={() => setBankName(b)} aria-pressed={bankName === b} className={pill(bankName === b)}>{b}</button>)}
          </div>
        </div>
        <div className="space-y-1.5"><Label htmlFor="accName">{t("accountName")}</Label><Input id="accName" name="accName" required /></div>
        <div className="space-y-1.5"><Label htmlFor="accNo">{t("accountNo")}</Label><Input id="accNo" name="accNo" required /></div>
        <div className="flex items-end"><Button type="submit" disabled={mut.isPending} className="w-full md:w-auto">{mut.isPending && <Loader2 className="animate-spin" />}{t("submit")}</Button></div>
      </form>
    </BentoCard>
  );
}
