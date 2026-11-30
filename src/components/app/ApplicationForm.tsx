import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Info, Loader2, Upload, FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type TKey } from "@/lib/i18n";
import { BANKS, MODES, validateApplication, type ApplicationErrors } from "@/lib/application";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { RegistrationAccess, useApplicationSession } from "./RegistrationAccess";
import { contactSchema, DOCUMENT_KINDS, documentCountLimit, validateDocument, type ApplicationDocument } from "@/lib/merchant-application";
import { submitMerchantDetails } from "@/lib/merchant-application.functions";
import { DEVELOPMENT_MODE, DEVELOPMENT_APPLICATIONS_KEY, type DevelopmentApplication } from "@/lib/development-mode";
import { CURRENT_MERCHANT_CODE, merchantDashboardQuery } from "@/lib/merchant-queries";

export function ApplicationForm() {
  const { t, lang } = useI18n();
  const qc = useQueryClient();
  const [mode, setMode] = useState<string | null>(null);
  const [bankName, setBankName] = useState<string | null>(null);
  const [errors, setErrors] = useState<ApplicationErrors>({});
  const { data: session } = useApplicationSession();
  const submitDetails = useServerFn(submitMerchantDetails);
  const [files, setFiles] = useState<Partial<Record<typeof DOCUMENT_KINDS[number], File[]>>>({});
  const [code, setCode] = useState("");
  const [contactError, setContactError] = useState(false);
  const started = useRef(false);

  const mut = useMutation({
    mutationFn: async ({ payload, details }: { payload: NonNullable<ReturnType<typeof validateApplication>["payload"]>; details: ReturnType<typeof contactSchema.parse> }) => {
      if (DEVELOPMENT_MODE) {
        const baseline = await qc.ensureQueryData(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
        const documents = DOCUMENT_KINDS.flatMap(kind => (files[kind] ?? []).map(file => ({ kind, name: file.name, path: URL.createObjectURL(file), size: file.size, mime: file.type, uploaded_at: new Date().toISOString() })));
        contactSchema.parse({ ...details, documents });
        const code = `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        const application: DevelopmentApplication = { ...baseline.merchant, id: crypto.randomUUID(), merchant_code: code, merchant_name: payload.p_name, uen_number: payload.p_uen, contact_phone: payload.p_phone, business_type: payload.p_business_type, kyc_status: "PENDING", application_owner_id: null, contact_name: details.contact_name, contact_email: details.contact_email, registered_address: details.registered_address, business_website: details.business_website, application_documents: documents, settlement_bank: payload.p_bank, created_at: new Date().toISOString() };
        qc.setQueryData<DevelopmentApplication[]>(DEVELOPMENT_APPLICATIONS_KEY, rows => [...(rows ?? []), application]);
        return code;
      }
      if (!session || !payload.p_business_type || (payload.p_bank && !payload.p_bank.bank_name)) throw new Error("Sign in required");
      const documents: ApplicationDocument[] = [];
      try {
        for (const kind of DOCUMENT_KINDS) {
          for (const file of files[kind] ?? []) {
          const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
          const path = `${session.user.id}/${crypto.randomUUID()}/${kind}.${ext}`;
          const { error } = await supabase.storage.from("merchant-kyc").upload(path, file, { contentType: file.type, upsert: false });
          if (error) throw error;
          const parsed = contactSchema.shape.documents.element.parse({ kind, name: file.name, size: file.size, mime: file.type, path, uploaded_at: new Date().toISOString() });
          documents.push(parsed);
          }
        }
        const result = await submitDetails({ data: { ...payload, p_business_type: payload.p_business_type as "POS" | "ONLINE" | "HYBRID", p_bank: payload.p_bank ? { ...payload.p_bank, bank_name: payload.p_bank.bank_name ?? "" } : null, details: { ...details, documents } } });
        window.__lovableEvents?.track?.("project.registration_submitted", { result: "success", document_count: documents.length });
        return result;
      } catch (error) {
        window.__lovableEvents?.track?.("project.registration_submitted", { result: "failed", document_count: documents.length });
        throw error;
      }
    },
    onSuccess: (code) => {
      if (!DEVELOPMENT_MODE) window.__lovableEvents?.track?.("project.registration_completed", { method: "email" });
      void qc.invalidateQueries({ queryKey: ["agent-overview"] });
      setCode(code); setFiles({});
      void qc.invalidateQueries({ queryKey: ["private-applications"] });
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
    const details = contactSchema.safeParse({ contact_name: String(f.get("contact_name") ?? ""), contact_email: String(f.get("contact_email") ?? "").trim(), registered_address: String(f.get("registered_address") ?? ""), business_website: String(f.get("business_website") ?? "").trim(), documents: [] });
    setContactError(!details.success);
    if (!r.payload || !details.success || (!DEVELOPMENT_MODE && !session)) return;
    mut.mutate({ payload: r.payload, details: details.data }, { onSuccess: () => { form.reset(); setMode(null); setBankName(null); } });
  };

  const pill = (active: boolean, bad?: boolean) => cn("rounded-full px-3 py-1.5 text-xs font-medium", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground", bad && !active && "ring-1 ring-destructive");
  const aria = (id: string, bad?: unknown) => ({ id, name: id, "aria-invalid": !!bad, "aria-describedby": `${id}-msg` });
  const selectFiles = (kind: typeof DOCUMENT_KINDS[number], selected: File[]) => {
    if ((!DEVELOPMENT_MODE && !session) || mut.isPending || !selected.length) return;
    if (selected.some(file => !validateDocument(file))) { toast.error(t("fileInvalid")); return; }
    const limit = documentCountLimit(kind);
    const next = limit === 1 ? selected : [...(files[kind] ?? []), ...selected];
    if (next.length > limit) { toast.error(t("fileCountExceeded")); return; }
    setFiles(v => ({ ...v, [kind]: next }));
  };

  return (
    <BentoCard title={t("newApplication")} className="md:col-span-12">
      <div onChangeCapture={() => {
        if (started.current) return;
        started.current = true;
        if (!DEVELOPMENT_MODE) window.__lovableEvents?.track?.("project.registration_started", { method: "email" });
      }}>
      {!DEVELOPMENT_MODE && !session && <RegistrationAccess />}
      {DEVELOPMENT_MODE && <p className="text-sm text-muted-foreground">{lang === "en" ? "Development demo · submissions stay in this browser session; files are not uploaded." : "开发演示 · 提交资料仅在当前页面会话保留，文件不会上传。"}</p>}
      {!DEVELOPMENT_MODE && session?.user.email && <p className="break-all text-sm text-muted-foreground">{t("contactEmail")} · {session.user.email}</p>}
      {code && <div role="status" className="my-4 border-l-2 border-success pl-3"><p className="text-sm font-medium text-success">{DEVELOPMENT_MODE ? (lang === "en" ? "Demo application saved" : "演示申请已保存") : t("applicationSubmitted")} · {code}</p><Link to="/" search={{ view: "agent", page: "merchants", demo: true }} className="mt-2 inline-block text-xs text-muted-foreground">{t("backToDashboard")}</Link></div>}
      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-6">
      <fieldset disabled={(!DEVELOPMENT_MODE && !session) || mut.isPending} className="space-y-6 disabled:opacity-60">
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
              {MODES.map((md) => <Button type="button" variant="ghost" key={md} onClick={() => setMode(md)} aria-pressed={mode === md} className={pill(mode === md, !!errors.mode)}>{t(`mode${md}`)}</Button>)}
            </div>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field id="contact_name" label={t("contactName")}><Input id="contact_name" name="contact_name" maxLength={120} /></Field>
          <Field id="contact_email" label={t("contactEmail")}><Input id="contact_email" name="contact_email" type="email" maxLength={254} /></Field>
          <Field id="registered_address" label={t("registeredAddress")}><Input id="registered_address" name="registered_address" maxLength={500} /></Field>
          <Field id="business_website" label={t("businessWebsite")} optional><Input id="business_website" name="business_website" type="url" placeholder="https://" maxLength={300} /></Field>
        </div>
        {contactError && <p role="alert" className="text-xs text-destructive">{t("contactInvalid")}</p>}
        <fieldset className="rounded-xl border border-dashed border-border p-4">
          <legend className="px-1 text-sm font-medium text-foreground">{t("bankSection")} <span className="text-xs font-normal text-muted-foreground">({t("optional")})</span></legend>
          <p className="mb-4 flex items-start gap-1.5 text-xs text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" />{t("bankLater")}</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label={t("bankName")} err={errors.bankName} optional>
              <div role="group" aria-label={t("bankName")} className="flex flex-wrap gap-1.5">
                {BANKS.map((b) => <Button type="button" variant="ghost" key={b} onClick={() => setBankName(bankName === b ? null : b)} aria-pressed={bankName === b} className={pill(bankName === b, !!errors.bankName)}>{b}</Button>)}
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

        <section><h3 className="mb-3 text-sm font-medium">{t("applicationDocuments")} <span className="text-xs text-muted-foreground">({t("optional")})</span></h3><div className="grid gap-3">
          {DOCUMENT_KINDS.map(kind => <div key={kind} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border p-3"
            onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); selectFiles(kind, Array.from(e.dataTransfer.files)); }}>
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">{t(`doc${kind}`)} <span className="text-xs font-normal text-muted-foreground">{files[kind]?.length ?? 0} / {documentCountLimit(kind)}</span></p><p className="mt-1 text-xs text-muted-foreground">{t("fileFormats")}</p>
              {files[kind]?.map((file, index) => <p key={`${index}-${file.name}`} className="mt-1 break-all text-xs text-muted-foreground">{file.name} · {(file.size / 1024).toFixed(1)} KB</p>)}
            </div>
            <input id={`file-${kind}`} aria-label={t(`doc${kind}`)} className="sr-only" type="file" multiple={documentCountLimit(kind) > 1} accept="application/pdf,image/jpeg,image/png" onChange={e => { selectFiles(kind, Array.from(e.target.files ?? [])); e.target.value = ""; }} />
            <Button type="button" size="sm" variant="outline" disabled={documentCountLimit(kind) > 1 && (files[kind]?.length ?? 0) >= documentCountLimit(kind)} onClick={() => document.getElementById(`file-${kind}`)?.click()}>{files[kind]?.length ? <FileText /> : <Upload />}{t("chooseFile")}</Button>
          </div>)}
        </div></section>
        <Button type="submit" disabled={mut.isPending || (!DEVELOPMENT_MODE && !session)} className="w-full md:w-auto">{mut.isPending && <Loader2 className="animate-spin" />}{t("submit")}</Button>
      </fieldset>
      </form>
      </div>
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
