import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { getFeeChangeLogs } from "@/lib/merchant-data.functions";
import { getPrivateMerchantHistory } from "@/lib/merchant-application.functions";
import { merchantHistory } from "@/lib/merchant-application";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
type Rates = { upstream?: number; merchant?: number; fx?: number; service?: number; fixed?: number; settlement_days?: number };
const FIELDS = [
  { k: "upstream", label: "upstreamCost", pct: true }, { k: "merchant", label: "merchantRate", pct: true },
  { k: "service", label: "serviceRate", pct: true }, { k: "fixed", label: "fixedServiceFee", pct: false },
  { k: "fx", label: "fxMarkup", pct: true }, { k: "settlement_days", label: "settlementCycle", pct: false },
] as const;
const fmt = (v: number | undefined, pct: boolean, k: string) => v == null ? "—" : k === "settlement_days" ? `T+${v}` : pct ? `${(v * 100).toFixed(2)}%` : v.toFixed(2);
export function FeeChangeLog({ merchantId, isPrivate = false }: { merchantId: string; isPrivate?: boolean }) {
  const { t } = useI18n();
  const query = useQuery({ queryKey: isPrivate ? ["private-fee-history", merchantId] : ["fee-change-logs", merchantId],
    queryFn: () => isPrivate ? getPrivateMerchantHistory({ data: { merchantId } }) : getFeeChangeLogs({ data: { merchantId } }) });
  if (query.isPending) return <Loader2 className="my-4 size-5 animate-spin text-muted-foreground" />;
  if (query.isError) return <div className="py-4 text-sm text-destructive">{t("loadFailed")} <Button size="sm" variant="outline" onClick={() => void query.refetch()}>{t("retry")}</Button></div>;
  const rows = merchantHistory(query.data, merchantId);
  return <div className="border-b border-border pb-4">
    <h3 className="mb-4 text-sm font-semibold">{t("feeChangeLog")}</h3>
    {rows.length === 0 ? <p className="text-xs text-muted-foreground">{t("feeChangeEmpty")}</p> : <ol className="space-y-5 border-l border-border pl-4">
      {rows.map(r => { const old = r.old_rates as Rates | null; const next = r.new_rates as Rates; return <li key={r.id} className="relative">
        <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
        <time className="text-xs font-medium tabular-nums">{new Date(r.effective_at).toLocaleString("en-SG", { hour12: false })}</time>
        <p className="mt-1 break-words text-xs text-muted-foreground">{t("operator")}: {r.operator} · {r.channel_code}</p>
        {!old && <p className="mt-1 text-xs text-success">{t("newConfig")}</p>}
        <dl className="mt-2 space-y-2">{FIELDS.filter(({ k }) => !old || old[k] !== next[k]).map(({ k, label, pct }) => <div key={k} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs"><dt className="text-muted-foreground">{t(label)}</dt><dd className="font-medium tabular-nums">{old && <><span className="font-normal text-muted-foreground line-through">{fmt(old[k], pct, k)}</span> → </>}{fmt(next[k], pct, k)}</dd></div>)}</dl>
      </li>; })}
    </ol>}
  </div>;
}
