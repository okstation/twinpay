import { useState } from "react";
import { Button } from "@/components/ui/button";
import { resolveReportCurrency } from "@/lib/global-regions";
import { useSimulation } from "@/lib/simulation-context";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CHANNELS, colorOf, dayKey } from "./channel-colors";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { useAgentOverviewOptions } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { BentoCard } from "./Card";
import { ChartDetailBar, useChartFocus } from "./ChartDetail";
import { Money } from "./Money";

const L = {
  "zh-Hans": {
    todayGmv: "今日交易流水", monthGmv: "本月交易流水", orders: "累计成功笔数", avg: "平均客单价", profit: "平台总利润",
    feeProfit: "交易分润", fxProfit: "汇差收益", merchants: "商户概况", active: "在营商户", pending: "进件审核中", trading: "近 30 天有交易",
    trend: "近 14 天流水与平台分润", chTrend: "各支付通道交易量对比 · 近 14 天", basis: "仅统计已付款订单，已发起退款的订单不计入", gmv: "流水", earn: "分润", channels: "支付通道贡献", share: "流水占比", top: "商户贡献排行", count: "笔", none: "暂无数据",
  },
  en: {
    todayGmv: "Today's volume", monthGmv: "Month-to-date volume", orders: "Successful payments", avg: "Average ticket", profit: "Platform profit",
    feeProfit: "Fee spread", fxProfit: "FX spread", merchants: "Merchants", active: "Active", pending: "In review", trading: "Traded in 30 days",
    trend: "Volume vs platform profit · 14 days", chTrend: "Volume by payment channel · 14 days", basis: "Paid orders only; orders with a refund request are excluded", gmv: "Volume", earn: "Profit", channels: "Channel contribution", share: "Share", top: "Top merchants", count: "payments", none: "No data yet",
  },
};

export function AgentBoard() {
  const { lang } = useI18n();
  const c = L[lang];
  const { data } = useSuspenseQuery({ ...useAgentOverviewOptions(), refetchInterval: 15000 });
  const { active } = useSimulation();
  const currencies = [...new Set(data.orders.map(o => o.tx_currency))];
  const [chosenCurrency, setChosenCurrency] = useState<string | null>(null);
  const currency = active ? resolveReportCurrency(currencies, chosenCurrency) : "SGD";
  const refunded = new Set(data.refundedOrderIds);
  const orders = data.orders.filter((o) => o.tx_currency === currency && !refunded.has(o.id));
  const now = new Date();
  const today = dayKey(now);
  const monthPrefix = today.slice(0, 7);
  const sum = (xs: typeof orders, f: (o: (typeof orders)[number]) => number) => xs.reduce((s, o) => s + f(o), 0);
  const byDay = (o: (typeof orders)[number]) => (o.created_at ? dayKey(new Date(o.created_at)) : "");
  const todayGmv = sum(orders.filter((o) => byDay(o) === today), (o) => o.tx_amount);
  const monthGmv = sum(orders.filter((o) => byDay(o).startsWith(monthPrefix)), (o) => o.tx_amount);
  const totalGmv = sum(orders, (o) => o.tx_amount);
  const feeProfit = sum(orders, (o) => o.agent_profit_amt);
  const fxProfit = data.withdrawals.reduce((s, w) => s + (w.base_fx_rate ? w.fx_profit_amt / w.base_fx_rate : 0), 0);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now); d.setDate(d.getDate() - (13 - i));
    const k = dayKey(d);
    const xs = orders.filter((o) => byDay(o) === k);
    return { k, label: k.slice(5), gmv: sum(xs, (o) => o.tx_amount), earn: sum(xs, (o) => o.agent_profit_amt) };
  });

  const channelCodes = [...new Set([...(active ? [] : CHANNELS.map((x) => x.ch)), ...orders.map((o) => o.channel_code)])];
  const channelDays = days.map((d) => {
    const row: Record<string, number | string> = { label: d.label };
    for (const ch of channelCodes) row[ch] = sum(orders.filter((o) => byDay(o) === d.k && o.channel_code === ch), (o) => o.tx_amount);
    return row;
  });
  const channels = channelCodes.map((ch) => {
    const xs = orders.filter((o) => o.channel_code === ch);
    return { ch, gmv: sum(xs, (o) => o.tx_amount), earn: sum(xs, (o) => o.agent_profit_amt), n: xs.length };
  }).sort((a, b) => b.gmv - a.gmv);

  const since = now.getTime() - 30 * 86400000;
  const tradingIds = new Set(orders.filter((o) => o.created_at && new Date(o.created_at).getTime() >= since).map((o) => o.merchant_id));
  const top = data.merchants.map((m) => {
    const xs = orders.filter((o) => o.merchant_id === m.id);
    return { name: m.merchant_name, code: m.merchant_code, gmv: sum(xs, (o) => o.tx_amount), earn: sum(xs, (o) => o.agent_profit_amt), n: xs.length };
  }).filter((m) => m.n > 0).sort((a, b) => b.gmv - a.gmv).slice(0, 5);

  const kpis = [
    { k: c.todayGmv, v: todayGmv },
    { k: c.monthGmv, v: monthGmv },
    { k: c.avg, v: orders.length ? totalGmv / orders.length : 0 },
  ];

  const [trendIdx, trendFocus] = useChartFocus();
  const [chIdx, chFocus] = useChartFocus();
  const hint = c.gmv === "Volume" ? "Hover the chart to see daily details" : "将鼠标移到曲线上查看当日明细";
  const trendDay = trendIdx != null ? days[trendIdx] : undefined;
  const chDay = chIdx != null ? channelDays[chIdx] : undefined;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      {active && currencies.length > 1 && <div className="flex flex-wrap gap-2 md:col-span-4" aria-label="看板币种">{currencies.map(c => <Button key={c} size="sm" variant={c === currency ? "default" : "outline"} aria-pressed={c === currency} onClick={() => setChosenCurrency(c)}>{c}</Button>)}</div>}
      {kpis.map((s) => <BentoCard key={s.k} title={s.k}><Money value={s.v} currency={currency} size="md" /></BentoCard>)}
      <BentoCard title={c.orders}><p className="text-xl font-bold tabular-nums text-foreground">{orders.length.toLocaleString("en-US")} <span className="text-sm font-medium text-muted-foreground">{c.count}</span></p></BentoCard>

      <section className="rounded-2xl bg-card p-6 shadow-soft md:col-span-2">
        <p className="text-sm text-muted-foreground">{c.profit}</p>
        <div className="mt-2"><Money value={feeProfit + fxProfit} currency={currency} size="lg" /></div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div><p className="text-muted-foreground">{c.feeProfit}</p><Money value={feeProfit} currency={currency} size="sm" /></div>
          <div><p className="text-muted-foreground">{c.fxProfit}</p><Money value={fxProfit} currency={currency} size="sm" /></div>
        </div>
      </section>
      <BentoCard title={c.merchants} className="md:col-span-2">
        <div className="grid grid-cols-3 gap-3 tabular-nums">
          {[[c.active, data.merchants.filter((m) => m.kyc_status === "ACTIVE").length], [c.pending, data.merchants.filter((m) => m.kyc_status === "PENDING" || m.kyc_status === "UPSTREAM_REVIEW").length], [c.trading, tradingIds.size]].map(([k, v]) => (
            <div key={String(k)} className="min-w-0"><p className="text-2xl font-bold text-foreground">{v}</p><p className="truncate text-xs text-muted-foreground">{k}</p></div>
          ))}
        </div>
      </BentoCard>

      <BentoCard title={c.trend} className="md:col-span-4" action={<div className="flex gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-primary" />{c.gmv}</span><span className="flex items-center gap-1"><span className="size-2 rounded-full bg-success" />{c.earn}</span></div>}>
        <ChartDetailBar hint={hint} label={trendDay?.label} items={trendDay ? [{ name: c.gmv, color: "var(--primary)", value: Number(trendDay.gmv), unit: currency }, { name: c.earn, color: "var(--success)", value: Number(trendDay.earn), unit: currency }] : []} />
        <div className="h-56 w-full" role="img" aria-label={c.trend}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={days} {...trendFocus} margin={{ top: 15, right: 10, left: 10, bottom: 0 }}>
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--subtle-foreground)", fontSize: 10 }} minTickGap={32} />
              <YAxis yAxisId="volume" axisLine={false} tickLine={false} width={52} tick={{ fill: "var(--subtle-foreground)", fontSize: 10 }} />
              <YAxis yAxisId="profit" orientation="right" axisLine={false} tickLine={false} width={42} tick={{ fill: "var(--success)", fontSize: 10 }} />
              <Tooltip content={() => null} cursor={{ stroke: "var(--border)" }} />
              <Line yAxisId="volume" name={`${c.gmv} (${currency})`} type="monotone" dataKey="gmv" stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line yAxisId="profit" name={`${c.earn} (${currency})`} type="monotone" dataKey="earn" stroke="var(--success)" strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </BentoCard>

      <BentoCard title={c.chTrend} className="md:col-span-4" action={<div className="flex flex-wrap justify-end gap-3 text-xs text-muted-foreground">{channelCodes.map((ch) => <span key={ch} className="flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: colorOf(ch) }} />{ch}</span>)}</div>}>
        <p className="-mt-1 mb-2 text-xs text-subtle-foreground">{c.basis}</p>
        <ChartDetailBar hint={hint} label={chDay?.["label"] as string | undefined} items={chDay ? channelCodes.map((ch) => ({ name: ch, color: colorOf(ch), value: Number((chDay as Record<string, unknown>)[ch] ?? 0), unit: currency })) : []} />
        <div className="h-64 w-full" role="img" aria-label={c.chTrend}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={channelDays} {...chFocus} margin={{ top: 15, right: 10, left: 10, bottom: 0 }}>
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--subtle-foreground)", fontSize: 10 }} minTickGap={32} />
              <YAxis axisLine={false} tickLine={false} width={52} tick={{ fill: "var(--subtle-foreground)", fontSize: 10 }} />
              <Tooltip content={() => null} cursor={{ stroke: "var(--border)" }} />
              {channelCodes.map((ch) => <Line key={ch} name={ch} type="monotone" dataKey={ch} stroke={colorOf(ch)} strokeWidth={2} dot={false} activeDot={{ r: 4 }} animationDuration={600} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </BentoCard>

      <BentoCard title={c.channels} className="md:col-span-2">
        {channels.length ? <ul className="space-y-3">
          {channels.map((x) => (
            <li key={x.ch} className="space-y-1">
              <div className="flex justify-between gap-2 text-sm"><span className="truncate font-medium text-foreground">{x.ch}</span><span className="shrink-0 tabular-nums text-muted-foreground">{x.gmv.toFixed(2)} · <span className="text-success">+{x.earn.toFixed(2)}</span></span></div>
              <div className="h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full" style={{ background: colorOf(x.ch), width: `${totalGmv ? (x.gmv / totalGmv) * 100 : 0}%` }} /></div>
            </li>
          ))}
        </ul> : <p className="text-sm text-muted-foreground">{c.none}</p>}
      </BentoCard>
      <BentoCard title={c.top} className="md:col-span-2">
        {top.length ? <ol className="divide-y divide-border">
          {top.map((m, i) => (
            <li key={m.code} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm">
              <span className="grid size-6 place-items-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span>
              <div className="min-w-0"><p className="truncate font-medium text-foreground">{m.name}</p><p className="text-xs tabular-nums text-muted-foreground">{m.code} · {m.n} {c.count}</p></div>
              <div className="text-right tabular-nums"><p className="font-semibold text-foreground">{m.gmv.toFixed(2)}</p><p className="text-xs text-success">+{m.earn.toFixed(2)}</p></div>
            </li>
          ))}
        </ol> : <p className="text-sm text-muted-foreground">{c.none}</p>}
      </BentoCard>
    </div>
  );
}
