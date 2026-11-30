import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Info, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type TKey } from "@/lib/i18n";
import { BANKS, MODES, validateApplication, type ApplicationErrors } from "@/lib/application";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";

export function ApplicationForm() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [mode, setMode] = useState<string | null>(null);
  const [bankName, setBankName] = useState<string | null>(null);
  const [errors, setErrors] = useState<ApplicationErrors>({});

  const mut = useMutation({
    mutationFn: async (payload: NonNullable<ReturnType<typeof validateApplication>["payload"]>) => {
      const { data, error } = await supabase.rpc("submit_merchant_application", payload);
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
    const f = new FormData(form);
    const r = validateApplication({
      name: String(f.get("name") ?? ""), uen: String(f.get("uen") ?? ""), phone: String(f.get("phone") ?? ""), mode,
      bankName, accName: String(f.get("accName") ?? ""), accNo: String(f.get("accNo") ?? ""),
    });
    setErrors(r.errors);
    if (!r.payload) return;
    mut.mutate(r.payload, { onSuccess: () => { form.reset(); setMode(null); setBankName(null); } });
  };

  const pill = (active: boolean, bad?: boolean) => cn("rounded-full px-3 py-1.5 text-xs font-medium", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground", bad && !active && "ring-1 ring-destructive");
  const aria = (id: string, bad?: unknown) => ({ id, name: id, "aria-invalid": !!bad, "aria-describedby": `${id}-msg` });

  return (
    <BentoCard title={t("newApplication")} className="md:col-span-12">
      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field id="name" label={t("companyName")} err={errors.name}>
            <Input {...aria("name", errors.name)} maxLength={200} placeholder="Lion City Bakery Pte. Ltd." />
          </Field>
          <Field id="uen" label={t("uen")} err={errors.uen} hint={t("hintUen")}>
            <Input {...aria("uen", errors.uen)} maxLength={10} placeholder="202419882K" className="uppercase" />
          </Field>
          <Field id="phone" label={t("phone")} err={errors.phone} hint={t("hintPhone")}>
            <div className="flex"><span className="grid place-items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm text-muted-foreground">+65</span>
              <Input {...aria("phone", errors.phone)} inputMode="numeric" maxLength={9} placeholder="9123 4567" className="rounded-l-none" /></div>
          </Field>
          <Field label={t("bizMode")} err={errors.mode} hint={t("hintMode")}>
            <div role="group" aria-label={t("bizMode")} className="flex flex-wrap gap-1.5">
              {MODES.map((md) => <button type="button" key={md} onClick={() => setMode(md)} aria-pressed={mode === md} className={pill(mode === md, !!errors.mode)}>{t(`mode${md}`)}</button>)}
            </div>
          </Field>
        </div>

        <fieldset className="rounded-xl border border-dashed border-border p-4">
          <legend className="px-1 text-sm font-medium text-foreground">{t("bankSection")} <span className="text-xs font-normal text-muted-foreground">({t("optional")})</span></legend>
          <p className="mb-4 flex items-start gap-1.5 text-xs text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" />{t("bankLater")}</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label={t("bankName")} err={errors.bankName} optional>
              <div role="group" aria-label={t("bankName")} className="flex flex-wrap gap-1.5">
                {BANKS.map((b) => <button type="button" key={b} onClick={() => setBankName(bankName === b ? null : b)} aria-pressed={bankName === b} className={pill(bankName === b, !!errors.bankName)}>{b}</button>)}
              </div>
            </Field>
            <Field id="accName" label={t("accountName")} err={errors.accName} hint={t("hintAccName")} optional>
              <Input {...aria("accName", errors.accName)} maxLength={140} placeholder="LION CITY BAKERY PTE LTD" />
            </Field>
            <Field id="accNo" label={t("accountNo")} err={errors.accNo} hint={t("hintAccNo")} optional>
              <Input {...aria("accNo", errors.accNo)} maxLength={24} inputMode="numeric" placeholder="003-948271-5" />
            </Field>
          </div>
        </fieldset>

        <Button type="submit" disabled={mut.isPending} className="w-full md:w-auto">{mut.isPending && <Loader2 className="animate-spin" />}{t("submit")}</Button>
      </form>
    </BentoCard>
  );
}

function Field({ id, label, hint, err, children, optional }: { id?: string; label: string; hint?: string; err?: TKey | undefined; children: ReactNode; optional?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}{!optional && <span className="ml-0.5 text-destructive">*</span>}</Label>
      {children}
      {err ? <p id={id ? `${id}-msg` : undefined} className="text-[11px] text-destructive">{t(err)}</p> : hint ? <p id={id ? `${id}-msg` : undefined} className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  
  );
}
