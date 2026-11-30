import { useMemo, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, CreditCard, Download, Globe, Plus, ShieldCheck } from "lucide-react";
import { merchantDashboardQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";
import { Money } from "./Money";
import { FxDrawer } from "./FxDrawer";
import { SplitDrawer } from "./SplitDrawer";
import { StatusBadge, downloadStatementCsv, type Order } from "./shared";

const route = getRouteApi("/");
const CHANNEL_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-5)"];

export function MerchantDashboard() {
  const { t } = useI18n();
  const navigate = route.useNavigate();
  const { data } = useSuspenseQuery(merchantDashboardQuery(CURRENT_MERCHANT_CODE));
  const [cur, setCur] = useState("SGD");
  const [fxOpen, setFxOpen] = useState(false);
  const [selected, setSelected] = useState<Order | null>(null);

  const ledger = data.ledgers.find((l) => l.currency === cur) ?? data.ledgers[0];
  const sgd = data.ledgers.find((l) => l.currency === "SGD");
  const markup = Math.max(0, ...data.fees.map((f) => f.fx_markup_rate));
  const bank = (data.merchant.settlement_bank ?? {}) as { bank_name?: string; account_no?: string };

  const trend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i));
      return { key: d.toDateString(), label: `${d.getMonth() + 1}/${d.getDate()}`, pos: 0, online: 0 };
    });
    for (const o of data.orders) {
      const day = days.find((d) => d.key === new Date(o.created_at ?? "").toDateString());
      if (day) day[o.terminal_type === "POS" ? "pos" : "online"] += o.tx_amount;
    }
    return days;
  }, [data.orders]);

  const mix = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of data.orders) m.set(o.channel_code, (m.get(o.channel_code) ?? 0) + o.tx_amount);
    const total = [...m.values()].reduce((a, b) => a + b, 0) || 1;
    return [...m.entries()].map(([name, value]) => ({ name, value, pct: (value / total) * 100 }));
  }, [data.orders]);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
      {/* Row 1 */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-ink p-6 text-ink-foreground shadow-dock md:col-span-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-ink-foreground/70">{t("availableTrigger")}</p>
          <div role="group" aria-label="Account currency" className="flex rounded-full bg-ink-foreground/10 p-0.5">
            {data.ledgers.map((l) => (
              <button key={l.currency} onClick={() => setCur(l.currency)} aria-pressed={cur === l.currency}
                className={cn("rounded-full px-3 py-0.5 text-xs font-semibold", cur === l.currency ? "bg-ink-foreground text-ink" : "text-ink-foreground/70")}>{l.currency}</button>
            ))}
          </div>
        </div>
        {ledger && <Money value={ledger.available_balance} currency={ledger.currency} inverse className="mt-3 block [&>span:first-child]:text-4xl" />}
        <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-foreground/60">
          <ShieldCheck className="size-3.5" />{t("custodyNote")} {data.merchant.upstream_sub_mid}
        </p>
        <button onClick={() => setFxOpen(true)} className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink-foreground px-5 py-2.5 text-sm font-semibold text-ink transition-transform hover:scale-[1.02]">
          {t("startFx")} <ArrowUpRight className="size-4" />
        </button>
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-gradient-brand opacity-30 blur-3xl" />
      </section>
      <div className="grid grid-cols-2 gap-4 md:col-span-6">
        <BentoCard className="p-5">
          <span className="inline-flex rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">{t("pendingT0")}</span>
          <div className="mt-4"><Money value={sgd?.pending_balance ?? 0} currency="SGD" size="md" /></div>
        </BentoCard>
        <BentoCard className="p-5">
          <span className="inline-flex rounded-full bg-info/10 px-2 py-0.5 text-[11px] font-semibold text-info">{t("frozenProc")}</span>
          <div className="mt-4"><Money value={sgd?.frozen_balance ?? 0} currency="SGD" size="md" /></div>
        </BentoCard>
        <div className="col-span-2 grid grid-cols-3 gap-3">
          {[
            { label: t("qWithdraw"), icon: ArrowUpRight, onClick: () => setFxOpen(true) },
            { label: t("qExport"), icon: Download, onClick: () => downloadStatementCsv(data.orders) },
            { label: t("qOutlet"), icon: Plus, onClick: () => navigate({ search: { page: "kyc" } }) },
          ].map((a) => (
            <button key={a.label} onClick={a.onClick} className="flex flex-col items-start gap-3 rounded-2xl border border-border/80 bg-card p-4 text-left shadow-soft transition hover:-translate-y-0.5">
              <span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-foreground"><a.icon className="size-4" /></span>
              <span className="text-xs font-medium text-foreground">{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Row 2 */}
      <BentoCard title={t("trend7")} className="md:col-span-8"
        action={<div className="flex gap-3 text-[11px] text-muted-foreground"><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-chart-1" />{t("posLabel")}</span><span className="flex items-center gap-1"><i className="size-2 rounded-full bg-chart-2" />{t("onlineLabel")}</span></div>}>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ left: -16, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="gPos" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient>
                <linearGradient id="gOn" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted-foreground)" />
              <YAxis tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted-foreground)" />
              <Tooltip formatter={(v: number) => `${v.toFixed(2)} SGD`} contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", fontSize: 12 }} />
              <Area type="monotone" dataKey="pos" name={t("posLabel")} stroke="var(--chart-1)" strokeWidth={2} fill="url(#gPos)" />
              <Area type="monotone" dataKey="online" name={t("onlineLabel")} stroke="var(--chart-2)" strokeWidth={2} fill="url(#gOn)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </BentoCard>
      <BentoCard title={t("channelMix")} className="md:col-span-4">
        <div className="relative h-40">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={mix} dataKey="value" nameKey="name" innerRadius={50} outerRadius={70} paddingAngle={3} stroke="none">
                {mix.map((m, i) => <Cell key={m.name} fill={CHANNEL_COLORS[i % CHANNEL_COLORS.length]} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="mt-3 space-y-2">
          {mix.map((m, i) => (
            <li key={m.name} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-foreground"><i className="size-2 rounded-full" style={{ background: CHANNEL_COLORS[i % CHANNEL_COLORS.length] }} />{m.name}</span>
              <span className="tabular-nums text-muted-foreground">{m.pct.toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </BentoCard>

      {/* Row 3 */}
      <BentoCard title={t("latest5")} className="md:col-span-12"
        action={<button onClick={() => navigate({ search: { page: "transactions" } })} className="text-xs font-medium text-accent-foreground">{t("viewAll")} →</button>}>
        <ul className="divide-y divide-border">
          {data.orders.slice(0, 5).map((o) => (
            <li key={o.id}>
              <button onClick={() => setSelected(o)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-4 py-3 text-left hover:bg-muted/50">
                <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
                  {o.terminal_type === "POS" ? <CreditCard className="size-4" /> : <Globe className="size-4" />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{o.channel_code}</span>
                  <span className="block truncate text-xs tabular-nums text-muted-foreground">{o.outlet_name} · {o.terminal_id} · {o.order_no}</span>
                </span>
                <StatusBadge status={o.settlement_status} />
                <Money value={o.tx_amount} currency={o.tx_currency} size="sm" />
              </button>
            </li>
          ))}
        </ul>
      </BentoCard>

      <FxDrawer open={fxOpen} onOpenChange={setFxOpen} available={sgd?.available_balance ?? 0} markup={markup} bank={bank} />
      <SplitDrawer order={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
