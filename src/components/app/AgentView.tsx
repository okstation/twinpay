import { useSuspenseQuery } from "@tanstack/react-query";
import { agentOverviewQuery } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { BentoCard, Placeholder } from "./Card";
import { Money } from "./Money";

export function AgentView() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(agentOverviewQuery());
  const sgd = data.orders.filter((o) => o.tx_currency === "SGD");
  const volume = sgd.reduce((s, o) => s + o.tx_amount, 0);
  const profit = sgd.reduce((s, o) => s + o.agent_profit_amt, 0);
  const active = data.merchants.filter((m) => m.kyc_status === "ACTIVE").length;
  const queue = data.merchants.filter((m) => m.kyc_status === "PENDING" || m.kyc_status === "UPSTREAM_REVIEW").length;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
      <BentoCard title={t("profit")} className="md:col-span-3">
        <Money value={profit} currency="SGD" />
      </BentoCard>
      <BentoCard title={t("totalVolume")} className="md:col-span-3">
        <Money value={volume} currency="SGD" />
      </BentoCard>
      <BentoCard title={t("activeMerchants")} className="md:col-span-2">
        <p className="text-3xl font-bold tabular-nums text-foreground">{active}</p>
      </BentoCard>
      <BentoCard title={t("pendingKyc")} className="md:col-span-2">
        <p className="text-3xl font-bold tabular-nums text-foreground">{queue}</p>
      </BentoCard>
      <BentoCard title={t("fees")} className="md:col-span-2"><Placeholder label={t("comingSoon")} /></BentoCard>
      <BentoCard title={t("merchants")} className="md:col-span-6">
        <ul className="divide-y divide-border">
          {data.merchants.map((m) => (
            <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{m.merchant_name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">{m.merchant_code} · {m.business_type}</p>
              </div>
              <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success">{m.kyc_status}</span>
            </li>
          ))}
        </ul>
      </BentoCard>
    </div>
  );
}
