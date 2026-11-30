import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { merchantDashboardQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { BentoCard } from "./Card";
import { Money } from "./Money";
import { FxDrawer } from "./FxDrawer";
import { SplitDrawer } from "./SplitDrawer";
import { TxTable, type Order } from "./shared";

const route = getRouteApi("/");

export function MerchantDashboard() {
  const { t } = useI18n();
  const navigate = route.useNavigate();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const [fxOpen, setFxOpen] = useState(false);
  const [selected, setSelected] = useState<Order | null>(null);

  const sgd = data.ledgers.find((l) => l.currency === "SGD");
  const markup = Math.max(0, ...data.fees.map((f) => f.fx_markup_rate));
  const bank = (data.merchant.settlement_bank ?? {}) as { bank_name?: string; account_no?: string };
  const today = new Date().toDateString();
  const todays = data.orders.filter((o) => new Date(o.created_at ?? "").toDateString() === today);

  const info = [
    { k: t("merchantNo"), v: data.merchant.merchant_code },
    { k: "ACRA UEN", v: data.merchant.uen_number ?? "—" },
    { k: t("defaultBank"), v: `${(bank.bank_name ?? "").replace(" Singapore", "")} ···${(bank.account_no ?? "").slice(-5)}` },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-ink p-6 text-ink-foreground shadow-dock">
        <p className="text-sm text-ink-foreground/70">{t("availableSgd")} · SGD</p>
        <Money value={sgd?.available_balance ?? 0} currency="SGD" inverse className="mt-3 block" />
        <button onClick={() => setFxOpen(true)} className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink-foreground px-4 py-2 text-sm font-semibold text-ink transition-transform hover:scale-[1.02]">
          {t("startFx")} <ArrowUpRight className="size-4" />
        </button>
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-gradient-brand opacity-30 blur-3xl" />
      </section>
      <BentoCard>
        <span className="inline-flex rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">{t("pendingShort")}</span>
        <div className="mt-4"><Money value={sgd?.pending_balance ?? 0} currency="SGD" /></div>
      </BentoCard>
      <BentoCard>
        <span className="inline-flex rounded-full bg-info/10 px-2 py-0.5 text-[11px] font-semibold text-info">{t("frozenShort")}</span>
        <div className="mt-4"><Money value={sgd?.frozen_balance ?? 0} currency="SGD" /></div>
      </BentoCard>

      <section className="grid grid-cols-2 gap-4 rounded-2xl border border-border/80 bg-card p-5 shadow-soft md:col-span-3 md:grid-cols-[repeat(3,minmax(0,1fr))_auto_auto]">
        {info.map((i) => (
          <div key={i.k} className="min-w-0">
            <p className="text-[11px] text-muted-foreground">{i.k}</p>
            <p className="truncate text-sm font-semibold tabular-nums text-foreground">{i.v}</p>
          </div>
        ))}
        <div className="border-border md:border-l md:pl-6">
          <p className="text-[11px] text-muted-foreground">{t("todayCount")}</p>
          <p className="text-sm font-semibold tabular-nums text-foreground">{todays.length}</p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">{t("todayAmount")}</p>
          <Money value={todays.reduce((s, o) => s + o.tx_amount, 0)} currency="SGD" size="sm" />
        </div>
        <p className="col-span-2 flex items-center gap-1.5 text-[11px] text-muted-foreground md:col-span-5">
          <ShieldCheck className="size-3.5" />{t("custodyNote")} {data.merchant.upstream_sub_mid}
        </p>
      </section>

      <BentoCard title={t("todayLatest")} className="md:col-span-3"
        action={<button onClick={() => navigate({ search: { page: "transactions" } })} className="text-xs font-medium text-accent-foreground">{t("viewAll")} →</button>}>
        <TxTable rows={data.orders.slice(0, 8)} onSelect={setSelected} />
      </BentoCard>

      <FxDrawer open={fxOpen} onOpenChange={setFxOpen} available={sgd?.available_balance ?? 0} markup={markup} bank={bank} />
      <SplitDrawer order={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
