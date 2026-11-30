import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { feeChangeLogsQuery } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";

type Rates = { upstream: number; merchant: number; fx: number; service: number; fixed: number; settlement_days?: number };
const FIELDS = [
  { k: "upstream", label: "upstreamCost", pct: true },
  { k: "merchant", label: "merchantRate", pct: true },
  { k: "service", label: "serviceRate", pct: true },
  { k: "fixed", label: "fixedServiceFee", pct: false },
  { k: "fx", label: "fxMarkup", pct: true },
  { k: "settlement_days", label: "settlementCycle", pct: false },
] as const;

const fmt = (v: number | undefined, pct: boolean, k?: string) => v == null ? "—" : k === "settlement_days" ? `T+${v}` : pct ? `${(v * 100).toFixed(2)}%` : v.toFixed(2);

export function FeeChangeLog({ merchants }: { merchants: { id: string; merchant_name: string; merchant_code: string }[] }) {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(feeChangeLogsQuery());
  const [merchant, setMerchant] = useState("");
  const names = new Map(merchants.map((m) => [m.id, `${m.merchant_name} · ${m.merchant_code}`]));
  const rows = merchant ? data.filter((r) => r.merchant_id === merchant) : data;

  return (
    <BentoCard>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-foreground"><History className="size-4 shrink-0" />{t("feeChangeLog")}</h2>
        <select aria-label={t("merchantCol")} value={merchant} onChange={(e) => setMerchant(e.target.value)}
          className="max-w-56 rounded-lg border border-input bg-card px-2 py-1.5 text-xs">
          <option value="">{t("allMerchants")}</option>
          {merchants.map((m) => <option key={m.id} value={m.id}>{m.merchant_name}</option>)}
        </select>
      </div>
      {rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">{t("feeChangeEmpty")}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-4 font-medium">{t("effectiveAt")}</th>
                <th className="py-2 pr-4 font-medium">{t("operator")}</th>
                <th className="py-2 pr-4 font-medium">{t("merchantCol")}</th>
                <th className="py-2 pr-4 font-medium">{t("channel")}</th>
                <th className="py-2 pr-4 font-medium">{t("beforeAfter")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const o = r.old_rates as Rates | null; const n = r.new_rates as Rates;
                return (
                  <tr key={r.id} className="border-b border-border/60 align-top">
                    <td className="whitespace-nowrap py-2.5 pr-4 text-foreground">{new Date(r.effective_at).toLocaleString("en-SG", { hour12: false })}</td>
                    <td className="py-2.5 pr-4 text-foreground">{r.operator}</td>
                    <td className="max-w-48 truncate py-2.5 pr-4 text-muted-foreground">{names.get(r.merchant_id ?? "") ?? "—"}</td>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-foreground">{r.channel_code}</td>
                    <td className="py-2.5">
                      {!o && <span className="mb-1 inline-block rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">{t("newConfig")}</span>}
                      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        {FIELDS.map(({ k, label, pct }) => {
                          const changed = !o || o[k] !== n[k];
                          return (
                            <li key={k} className={cn(!changed && "text-muted-foreground/70")}>
                              <span className="text-muted-foreground">{t(label)} </span>
                              {o && changed && <><span className="text-muted-foreground line-through">{fmt(o[k], pct, k)}</span> → </>}
                              <span className={cn(changed ? "font-semibold text-foreground" : "")}>{fmt(n[k], pct, k)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </BentoCard>
  );
}
