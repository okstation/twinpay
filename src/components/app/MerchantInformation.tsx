import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, Contact, FileText, Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { getDemoMerchantInformation } from "@/lib/merchant-data.functions";
import { documentSchema } from "@/lib/merchant-application";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";
type Merchant = Database["public"]["Tables"]["merchants"]["Row"];
export function MerchantInformation({ merchantId, application }: { merchantId: string; application?: Merchant }) {
  const { t } = useI18n();
  const [opening, setOpening] = useState<string | null>(null);
  const query = useQuery({ queryKey: ["demo-merchant-info", merchantId], queryFn: () => getDemoMerchantInformation({ data: { merchantId } }), enabled: !application });
  const merchant = application ?? query.data;
  if (!merchant) return <div className="py-6">{query.isError ? <Button variant="outline" onClick={() => void query.refetch()}>{t("retry")}</Button> : <Loader2 className="size-5 animate-spin text-muted-foreground" />}</div>;
  const bank = merchant.settlement_bank && typeof merchant.settlement_bank === "object" && !Array.isArray(merchant.settlement_bank) ? merchant.settlement_bank : {};
  const documents = application && Array.isArray(application.application_documents) ? application.application_documents.flatMap(d => { const parsed = documentSchema.safeParse(d); return parsed.success ? [parsed.data] : []; }) : [];
  const open = async (path: string, download: boolean, name: string) => {
    if (path.startsWith("blob:")) {
      const link = document.createElement("a"); link.href = path;
      if (download) link.download = name; else { link.target = "_blank"; link.rel = "noopener noreferrer"; }
      link.click(); return;
    }
    setOpening(path);
    try {
      const { data, error } = await supabase.storage.from("merchant-kyc").download(path);
      if (error) throw error;
      const url = URL.createObjectURL(data);
      const link = document.createElement("a"); link.href = url;
      if (download) link.download = name; else { link.target = "_blank"; link.rel = "noopener noreferrer"; }
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch { toast.error(t("loadFailed")); } finally { setOpening(null); }
  };
  const item = (label: string, value: unknown) => <div key={label} className="space-y-1"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm text-foreground">{typeof value === "string" && value ? value : "—"}</dd></div>;
  return <div id={`merchant-info-${merchantId}`} className="grid gap-4 lg:grid-cols-3">
    <section className="min-w-0 rounded-2xl bg-card p-6 shadow-soft"><h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><Building2 className="size-4 text-muted-foreground" />{t("companyProfile")}</h3><dl className="grid gap-3">
      {item(t("companyName"), merchant.merchant_name)}{item(t("uen"), merchant.uen_number)}{item(t("bizMode"), t(`mode${merchant.business_type === "POS" ? "POS" : merchant.business_type === "ONLINE" ? "ONLINE" : "HYBRID"}`))}{item(t("subMid"), merchant.upstream_sub_mid)}{item(t("registeredAddress"), application?.registered_address)}{item(t("bankName"), bank["bank_name"])}{item(t("accountName"), bank["account_name"])}{item(t("accountNo"), bank["account_no"])}
    </dl></section>
    <section className="min-w-0 rounded-2xl bg-card p-6 shadow-soft"><h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><Contact className="size-4 text-muted-foreground" />{t("contactDetails")}</h3><dl className="grid gap-3">
      {item(t("contactName"), application?.contact_name)}{item(t("phone"), merchant.contact_phone)}{item(t("contactEmail"), application?.contact_email)}{item(t("businessWebsite"), application?.business_website ?? ("website_or_pos_sn" in merchant ? merchant.website_or_pos_sn : null))}{item(t("submittedAt"), merchant.created_at ? new Date(merchant.created_at).toLocaleString("en-SG", { hour12: false }) : null)}
    </dl></section>
    <section className="min-w-0 rounded-2xl bg-card p-6 shadow-soft"><h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><FileText className="size-4 text-muted-foreground" />{t("applicationDocuments")}</h3>
      {documents.length === 0 ? <p className="text-sm text-muted-foreground">{t("noApplicationDocuments")}</p> : <ul className="divide-y divide-border">{documents.map(d => <li key={d.path} className="py-3 first:pt-0">
        <p className="text-xs font-medium">{t(`doc${d.kind}`)}</p><p className="mt-1 break-all text-sm">{d.name}</p><p className="mt-1 text-[11px] text-muted-foreground">{(d.size / 1024).toFixed(1)} KB · {new Date(d.uploaded_at).toLocaleString("en-SG", { hour12: false })}</p>
        <div className="mt-2 flex items-center justify-between gap-2"><span className="text-xs text-warning">{t("pendingVerification")}</span><div className="flex gap-1">
          <Button size="icon" variant="ghost" aria-label={t("previewDocument")} title={t("previewDocument")} disabled={!!opening} onClick={() => void open(d.path, false, d.name)}>{opening === d.path ? <Loader2 className="animate-spin" /> : <ExternalLink />}</Button>
          <Button size="icon" variant="ghost" aria-label={t("downloadDocument")} title={t("downloadDocument")} disabled={!!opening} onClick={() => void open(d.path, true, d.name)}><Download /></Button>
        </div></div></li>)}</ul>}
    </section>
  </div>;
}
