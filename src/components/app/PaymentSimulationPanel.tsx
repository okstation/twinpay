import { useState } from "react";
import { CheckCircle2, Eye, Loader2, RotateCcw, Zap } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getRouteApi } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { createPaymentSimulation, getPaymentSimulation } from "@/lib/payment-simulations.functions";
import { useSimulation } from "@/lib/simulation-context";
import type { SimulationAccess, SavedSimulation } from "@/lib/simulation-access";
import { FloatingPanel } from "./FloatingPanel";
import { SimulationChannelPricing } from "./SimulationChannelPricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { GLOBAL_REGIONS, GLOBAL_COUNTRIES, GLOBAL_CURRENCIES, CHANNEL_GROUPS, getCountry, eligibleChannels, presetCounts, presetPricing, simulationFees, sampleChannelPricing, currencyDecimals, type GlobalCurrency } from "@/lib/global-regions";
import { activeSimulationDraft, previewSimulation, singaporeDate, simulationDraftErrorMessage, simulationDraftSchema, type SimulationDraft, type SimulationPreviewOrder } from "@/lib/simulation-batch";

const money = (amount: number, currency = "SGD") => amount.toLocaleString("en-SG", { minimumFractionDigits: currencyDecimals(currency), maximumFractionDigits: currencyDecimals(currency) });
const time = (value: string) => new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Singapore", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
const selectClass = "h-9 w-full min-w-0 rounded-md border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring";

const freshDraft = (): SimulationDraft => ({
  merchantName: "", merchantCode: `TP${Date.now().toString().slice(-10)}`, uen: "", contactName: "", phone: "+65 ", email: "", bankName: "DBS", accountName: "", accountNo: "", swift: "DBSSSGSG", currency: "SGD", country: "SG", paymentMode: "ALL", amountMode: "fixed", amountMin: 500, amountMax: 500,
  count: Object.keys(presetCounts("SG", "SGD", "ALL")).length, from: singaporeDate(new Date(Date.now() - 13 * 86400000)), to: singaporeDate(new Date()), channels: Object.keys(presetCounts("SG", "SGD", "ALL")),
  channelCounts: presetCounts("SG", "SGD", "ALL"), refundCount: 0, refundPercent: 100, refundReason: "订单取消",
  channelPricing: presetPricing("SG", "SGD", "ALL"),
});

export function PaymentSimulationPanel({ open, onOpenChange, merchant }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  merchant: { merchant_name: string; merchant_code: string; uen_number: string | null; contact_phone: string };
}) {
  const [draft, setDraft] = useState<SimulationDraft>(freshDraft);
  const [disabledGroups, setDisabledGroups] = useState<(typeof CHANNEL_GROUPS[number])[]>([]);
  const activeDraft = activeSimulationDraft(draft, disabledGroups);
  const { remember, simulations } = useSimulation();
  const [target, setTarget] = useState<SavedSimulation | null>(null);
  const [loadingMerchant, setLoadingMerchant] = useState(false);
  const readSimulation = useServerFn(getPaymentSimulation);
  const qc = useQueryClient();
  const navigate = getRouteApi("/").useNavigate();
  const create = useServerFn(createPaymentSimulation);
  const [batch, setBatch] = useState<{ access: SimulationAccess; seed: number; previewAt: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const generate = useMutation({ mutationFn: async () => {
    if (!batch) throw new Error("请先预览收款");
    const parsed = simulationDraftSchema.safeParse(activeDraft);
    if (!parsed.success) throw new Error(simulationDraftErrorMessage(parsed.error));
    return create({ data: { ...batch, draft: parsed.data, ...(target ? { target: { id: target.id, token: target.token } } : {}) } });
  }, onSuccess: data => {
    if (!batch) return;
    const access = target ?? batch.access;
    qc.setQueryData(["merchant-dashboard", access.id], data);
    qc.setQueryData(["merchant-refunds", access.id], data.refunds);
    void qc.invalidateQueries({ queryKey: ["agent-overview", access.id] });
    remember({ ...access, name: data.merchant.merchant_name, code: data.merchant.merchant_code });
    setConfirming(false);
  }, onError: cause => { setError(cause instanceof Error ? cause.message : "生成未完成，请重试"); setConfirming(false); } });
  const [rows, setRows] = useState<SimulationPreviewOrder[]>([]);
  const [error, setError] = useState("");
  const [invalidFields, setInvalidFields] = useState<Set<string>>(new Set());
  const change = <K extends keyof SimulationDraft>(key: K, value: SimulationDraft[K]) => {
    setDraft(previous => ({ ...previous, [key]: value })); setRows([]); setError(""); setInvalidFields(new Set()); setBatch(null); generate.reset();
  };
  const resetDraft = () => { setDraft(freshDraft()); setDisabledGroups([]); setTarget(null); setRows([]); setBatch(null); setError(""); setInvalidFields(new Set()); generate.reset(); };
  const toggleGroup = (group: typeof CHANNEL_GROUPS[number], enabled: boolean) => {
    setDisabledGroups(previous => enabled ? previous.filter(item => item !== group) : [...previous, group]);
    setRows([]); setBatch(null); setError(""); setInvalidFields(new Set()); generate.reset();
  };
  const selectMerchant = async (id: string) => {
    if (id === "new") { resetDraft(); return; }
    const saved = simulations.find(item => item.id === id);
    if (!saved) return;
    setLoadingMerchant(true); setError("");
    try {
      const data = await readSimulation({ data: { id: saved.id, token: saved.token } });
      const m = data.merchant;
      const bank = m.settlement_bank;
      const bankValue = (key: string) => bank && typeof bank === "object" && !Array.isArray(bank) && typeof bank[key] === "string" ? String(bank[key]) : "";
      setDraft({ ...freshDraft(), merchantName: m.merchant_name, merchantCode: m.merchant_code, uen: m.uen_number ?? "", contactName: m.contact_name ?? "", phone: m.contact_phone, email: m.contact_email ?? "", bankName: bankValue("bank_name"), accountName: bankValue("account_name"), accountNo: bankValue("account_no"), swift: bankValue("swift") });
      const latest = data.orders[0] as (typeof data.orders[number] & { country_code?: string }) | undefined;
      const savedCountry = getCountry(latest?.country_code ?? "SG");
      if (savedCountry) { const counts = presetCounts(savedCountry.code, savedCountry.currency, "ALL"); setDraft(previous => ({ ...previous, country: savedCountry.code, currency: savedCountry.currency, channelPricing: presetPricing(savedCountry.code, savedCountry.currency, "ALL"), channelCounts: counts, channels: Object.keys(counts), count: Object.keys(counts).length })); }
      setDisabledGroups([]); setTarget(saved); setRows([]); setBatch(null); setInvalidFields(new Set()); generate.reset();
    } catch { setError("无法读取该商户，请重新选择"); }
    finally { setLoadingMerchant(false); }
  };
  const market = getCountry(draft.country ?? "SG");
  const available = eligibleChannels(draft.country ?? "SG", draft.currency, draft.paymentMode ?? "ALL");
  const setMarket = (code: string, currency: GlobalCurrency, mode: "ALL" | "ONLINE" | "POS") => {
    const counts = presetCounts(code, currency, mode);
    setDraft(previous => ({ ...previous, country: code, currency, paymentMode: mode, channelPricing: Object.fromEntries(Object.entries(presetPricing(code, currency, mode)).map(([key, value]) => [key, previous.country === code && previous.currency === currency ? previous.channelPricing?.[key] ?? value : value])), channelCounts: counts, channels: Object.keys(counts), count: Object.values(counts).reduce((sum, n) => sum + n, 0) }));
    setRows([]); setBatch(null); setError(""); setInvalidFields(new Set()); generate.reset();
  };
  const changeChannelCount = (channel: string, value: number) => {
    const counts = { ...draft.channelCounts, [channel]: value };
    const count = Object.values(counts).reduce((sum, value) => sum + value, 0);
    setDraft(previous => ({ ...previous, channelCounts: counts, count, channels: Object.keys(counts).filter(key => (counts[key] ?? 0) > 0) }));
    setRows([]); setBatch(null); setError(""); setInvalidFields(new Set()); generate.reset();
  };
  const textField = (key: "merchantName" | "merchantCode" | "uen" | "contactName" | "phone" | "email" | "bankName" | "accountName" | "accountNo" | "swift", label: string) => (
    <div className="min-w-0 space-y-2"><Label htmlFor={`simulation-${key}`}>{label}</Label><Input id={`simulation-${key}`} value={draft[key]} disabled={loadingMerchant || (!!target && draft[key].trim().length > 0)} aria-invalid={invalidFields.has(key)} className={invalidFields.has(key) ? "border-destructive focus-visible:ring-destructive" : ""} type={key === "email" ? "email" : "text"} autoComplete="off" onChange={event => change(key, event.target.value)} /></div>
  );
  const incompleteProfile = !!target && (["merchantName", "merchantCode", "uen", "contactName", "phone", "email", "bankName", "accountName", "accountNo"] as const).some(key => !draft[key].trim());
  const estimate = rows.reduce((result, row) => {
    const channel = available.find(item => item.key === row.channel);
    if (!channel) return result;
    const pricing = draft.channelPricing?.[row.channel] ?? sampleChannelPricing(channel, row.currency);
    const amounts = simulationFees(row.amount, row.refundAmount, pricing);
    return { fees: result.fees + amounts.fee, net: result.net + amounts.net };
  }, { fees: 0, net: 0 });
  const preview = () => {
    if (activeDraft.count === 0) { setInvalidFields(new Set(["count"])); setError("请至少开启一个渠道分组并填写收款笔数"); return; }
    const parsed = simulationDraftSchema.safeParse(activeDraft);
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map(issue => String(issue.path[0] ?? "")).filter(Boolean));
      setInvalidFields(fields); setError(simulationDraftErrorMessage(parsed.error));
      const first = parsed.error.issues[0]?.path[0];
      if (typeof first === "string") requestAnimationFrame(() => document.getElementById(`simulation-${first}`)?.focus());
      return;
    }
    setInvalidFields(new Set());
    try {
      const now = new Date(); const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
      const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
      setRows(previewSimulation(parsed.data, seed, now)); setBatch({ seed, previewAt: now.toISOString(), access: { id: crypto.randomUUID(), token } }); setError("");
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "暂时无法预览"); }
  };
  return <FloatingPanel open={open} onOpenChange={onOpenChange} title="模拟收款录入" subtitle="TwinPay · 模拟数据" className="md:w-[min(48rem,calc(100vw-3rem))]">
    {generate.isSuccess ? <div className="space-y-5 py-3">
      <CheckCircle2 className="size-10 text-success" /><h2 className="text-lg font-semibold">商户收款与退款已生成</h2>
      <dl className="grid grid-cols-2 gap-4 text-sm"><div><dt className="text-muted-foreground">商户</dt><dd className="mt-1 break-words font-medium">{generate.data.merchant.merchant_name}</dd></div><div><dt className="text-muted-foreground">收款笔数</dt><dd className="mt-1 tabular-nums">{activeDraft.count} 笔 · 累计 {generate.data.orders.length} 笔</dd></div><div><dt className="text-muted-foreground">累计收款总额</dt><dd className="mt-1 tabular-nums">{money(generate.data.orders.filter(order => order.tx_currency === draft.currency).reduce((sum, order) => sum + order.tx_amount, 0), draft.currency)} {draft.currency}</dd></div><div><dt className="text-muted-foreground">待结算净额</dt><dd className="mt-1 tabular-nums text-success">{money(generate.data.ledgers.find(ledger => ledger.currency === draft.currency)?.pending_balance ?? 0, draft.currency)} {draft.currency}</dd></div><div><dt className="text-muted-foreground">本次退款</dt><dd className="mt-1 tabular-nums">{draft.refundCount} 笔</dd></div></dl>
      <div className="flex flex-wrap gap-3"><Button className="rounded-full" onClick={() => { onOpenChange(false); void navigate({ search: { demo: true, page: "transactions" } }); }}>查看商户收款</Button><Button variant="outline" className="rounded-full" onClick={resetDraft}>再建一个商户</Button></div>
    </div> : <form className="space-y-6" onSubmit={event => { event.preventDefault(); preview(); }}>
      {loadingMerchant && <p role="status" className="text-sm text-muted-foreground">正在读取商户资料…</p>}
      <fieldset disabled={loadingMerchant || generate.isPending} className="min-w-0 space-y-6">
      <div className="space-y-2"><Label htmlFor="simulation-merchant-select">录入商户</Label><select id="simulation-merchant-select" className={selectClass} value={target?.id ?? "new"} disabled={loadingMerchant || generate.isPending} onChange={event => void selectMerchant(event.target.value)}><option value="new">创建新商户</option>{simulations.map(item => <option key={item.id} value={item.id}>{item.name} · 追加收款与退款</option>)}</select></div>
      <p className="text-xs text-muted-foreground">独立模拟商户 · 不影响 {merchant.merchant_name} 的现有资料或余额</p>
      {incompleteProfile && <p role="status" className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-foreground">该商户有部分必填资料缺失，请补全已开放的输入框后再预览；已有资料保持锁定。</p>}
      <section className="space-y-4" aria-labelledby="simulation-merchant-heading">
        <h2 id="simulation-merchant-heading" className="border-b border-border pb-2 text-sm font-semibold">商户基础信息</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("merchantName", "公司名称")}{textField("merchantCode", "商户编号")}
          {textField("uen", "UEN / 注册编号")}{textField("contactName", "联系人")}
          {textField("phone", "联系手机")}{textField("email", "联系邮箱")}
        </div>
      </section>
      <section className="space-y-4" aria-labelledby="simulation-bank-heading">
        <h2 id="simulation-bank-heading" className="border-b border-border pb-2 text-sm font-semibold">商户结算账户</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {textField("bankName", "结算银行")}{textField("accountName", "账户名称")}
          {textField("accountNo", "结算账号")}{textField("swift", "SWIFT（可选）")}
        </div>
      </section>
      <section className="space-y-4" aria-labelledby="simulation-payment-heading">
        <h2 id="simulation-payment-heading" className="border-b border-border pb-2 text-sm font-semibold">收款参数</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="simulation-region">收款地区</Label><select id="simulation-region" className={selectClass} value={market?.region ?? "SEA"} onChange={event => { const first = GLOBAL_COUNTRIES.find(c => c.region === event.target.value); if (first) setMarket(first.code, first.currency, draft.paymentMode ?? "ALL"); }}>{GLOBAL_REGIONS.map(region => <option key={region.id} value={region.id}>{region.name}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="simulation-country">收款国家</Label><select id="simulation-country" className={selectClass} value={draft.country ?? "SG"} onChange={event => { const c = getCountry(event.target.value); if (c) setMarket(c.code, c.currency, draft.paymentMode ?? "ALL"); }}>{GLOBAL_COUNTRIES.filter(c => c.region === market?.region).map(c => <option key={c.code} value={c.code}>{c.name} · {c.currency}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="simulation-currency">收款币种</Label><select id="simulation-currency" className={selectClass} value={draft.currency} onChange={event => { const currency = GLOBAL_CURRENCIES.find(c => c === event.target.value); if (currency) setMarket(draft.country ?? "SG", currency, draft.paymentMode ?? "ALL"); }}>{GLOBAL_CURRENCIES.map(currency => <option key={currency}>{currency}</option>)}</select></div>
          <div className="space-y-2"><Label htmlFor="simulation-mode">收款方式</Label><select id="simulation-mode" className={selectClass} value={draft.paymentMode ?? "ALL"} onChange={event => { const m = event.target.value; if (m === "ALL" || m === "ONLINE" || m === "POS") setMarket(draft.country ?? "SG",draft.currency,m); }}><option value="ALL">线上 + POS</option><option value="ONLINE">线上</option><option value="POS">线下 POS</option></select></div>
          <div className="space-y-2"><Label htmlFor="simulation-count">收款总笔数</Label><Input id="simulation-count" readOnly value={Number.isNaN(activeDraft.count) ? "" : activeDraft.count} /></div>
          <div className="space-y-2"><Label htmlFor="simulation-from">开始日期（新加坡时间）</Label><Input id="simulation-from" type="date" value={draft.from} max={singaporeDate(new Date())} onChange={event => change("from", event.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="simulation-to">结束日期（新加坡时间）</Label><Input id="simulation-to" type="date" value={draft.to} max={singaporeDate(new Date())} min={draft.from} onChange={event => change("to", event.target.value)} /></div>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="金额模式"><Button type="button" size="sm" variant={draft.amountMode === "fixed" ? "default" : "outline"} className="rounded-full" aria-pressed={draft.amountMode === "fixed"} onClick={() => change("amountMode", "fixed")}>固定金额</Button><Button type="button" size="sm" variant={draft.amountMode === "range" ? "default" : "outline"} className="rounded-full" aria-pressed={draft.amountMode === "range"} onClick={() => change("amountMode", "range")}>金额区间</Button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="simulation-amount-min">{draft.amountMode === "fixed" ? "每笔收款金额" : "最低收款金额"}（{draft.currency}）</Label><Input id="simulation-amount-min" inputMode="decimal" value={Number.isNaN(draft.amountMin) ? "" : draft.amountMin} onChange={event => change("amountMin", event.target.value === "" ? NaN : Number(event.target.value))} /></div>
          {draft.amountMode === "range" && <div className="space-y-2"><Label htmlFor="simulation-amount-max">最高收款金额（{draft.currency}）</Label><Input id="simulation-amount-max" inputMode="decimal" value={Number.isNaN(draft.amountMax) ? "" : draft.amountMax} onChange={event => change("amountMax", event.target.value === "" ? NaN : Number(event.target.value))} /></div>}
        </div>
        <fieldset className="space-y-5"><legend className="mb-3 text-sm font-medium">各支付渠道笔数</legend>
          {CHANNEL_GROUPS.map(group => { const items = available.filter(row => row.group === group); const enabled = !disabledGroups.includes(group); return items.length > 0 && <div key={group} className="space-y-3"><div className="flex min-h-9 items-center justify-between gap-3 border-b border-border pb-2"><Label htmlFor={`group-${group}`} className="text-sm font-medium">{group}</Label><div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">{enabled ? "已开启" : "已关闭"}</span><Switch id={`group-${group}`} aria-label={`${group}收款开关`} checked={enabled} onCheckedChange={value => toggleGroup(group, value)} /></div></div>{enabled && <div className="grid gap-3 sm:grid-cols-2">{items.map(row => { const pricing = draft.channelPricing?.[row.key] ?? sampleChannelPricing(row, draft.currency); return <div key={row.key} className="min-w-0 space-y-2 rounded-lg border border-border p-3"><div className="flex items-center justify-between gap-2"><Label htmlFor={`channel-${row.key}`}>{row.name}</Label><span className="text-xs text-muted-foreground">{row.mode === "POS" ? "POS" : "线上"}</span></div><Input id={`channel-${row.key}`} aria-label={`${row.name} ${row.mode} 笔数`} inputMode="numeric" value={Number.isNaN(draft.channelCounts?.[row.key]) ? "" : (draft.channelCounts?.[row.key] ?? 0)} onChange={event => changeChannelCount(row.key, event.target.value === "" ? NaN : Number(event.target.value))} /><SimulationChannelPricing channel={row} currency={draft.currency} pricing={pricing} onChange={value => change("channelPricing", { ...draft.channelPricing, [row.key]: value })} /><p className="text-xs tabular-nums text-muted-foreground">{((pricing.merchant + pricing.service) * 100).toFixed(2)}% + {pricing.fixed} {draft.currency}{row.underlying ? ` · 按 ${row.underlying} 卡路径` : ""}</p></div>; })}</div>}</div>; })}
          <p className="text-xs text-muted-foreground">global-v2 · 仿真参考费率，非机构报价 · 单笔费按收款币种计价；本地钱包及转账限本币。</p>
        </fieldset>
      </section>
      <section className="space-y-4" aria-labelledby="simulation-refund-heading">
        <h2 id="simulation-refund-heading" className="border-b border-border pb-2 text-sm font-semibold">退款预录入</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="simulation-refund-count">退款笔数</Label><Input id="simulation-refund-count" inputMode="numeric" value={Number.isNaN(draft.refundCount) ? "" : draft.refundCount} onChange={event => change("refundCount", event.target.value === "" ? NaN : Number(event.target.value))} /></div>
          <div className="space-y-2"><Label htmlFor="simulation-refund-percent">每笔退款比例（%）</Label><Input id="simulation-refund-percent" inputMode="decimal" value={Number.isNaN(draft.refundPercent) ? "" : draft.refundPercent} onChange={event => change("refundPercent", event.target.value === "" ? NaN : Number(event.target.value))} /></div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="simulation-refund-reason">退款原因</Label><Input id="simulation-refund-reason" value={draft.refundReason} onChange={event => change("refundReason", event.target.value)} /></div>
        </div>

      </section>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {rows.length > 0 && <section className="space-y-3" aria-labelledby="simulation-preview-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="simulation-preview-heading" className="text-sm font-semibold">收款预览 · {rows.length} 笔</h2><p className="text-base font-semibold tabular-nums text-primary">{money(rows.reduce((sum, row) => sum + row.amount, 0), draft.currency)} <span className="text-xs font-normal">{draft.currency}</span></p></div>
        <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[390px] text-left text-xs"><thead className="bg-muted text-muted-foreground"><tr><th className="px-3 py-2 font-medium">收款时间</th><th className="px-3 py-2 font-medium">收款渠道 / 方式</th><th className="px-3 py-2 text-right font-medium">收款金额</th><th className="px-3 py-2 text-right font-medium">退款金额</th></tr></thead><tbody>{(rows.length <= 10 ? rows : [...rows.slice(0, 5), ...rows.slice(-5)]).map(row => <tr key={row.sequence} className="border-t border-border"><td className="whitespace-nowrap px-3 py-2 tabular-nums">{time(row.createdAt)}</td><td className="px-3 py-2">{row.channel}</td><td className="px-3 py-2 text-right tabular-nums">{money(row.amount, row.currency)} {row.currency}</td><td className="px-3 py-2 text-right tabular-nums">{row.refundAmount > 0 ? money(row.refundAmount, row.currency) : "—"}</td></tr>)}</tbody></table></div>
        <dl className="grid grid-cols-2 gap-4 text-sm tabular-nums"><div><dt className="text-xs text-muted-foreground">预估总手续费</dt><dd className="mt-1">{estimate.fees.toFixed(4)} {draft.currency}</dd></div><div><dt className="text-xs text-muted-foreground">扣退款后待结算净额</dt><dd className="mt-1 text-success">{estimate.net.toFixed(4)} {draft.currency}</dd></div></dl>
        <p className="text-xs text-muted-foreground">预览 {Math.min(10, rows.length)} / {rows.length} 笔 · 尚未生成收款记录</p>
      </section>}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button type="submit" variant="outline" className="rounded-full">{rows.length ? <RotateCcw className="size-4" /> : <Eye className="size-4" />}{rows.length ? "重新预览" : "预览收款"}</Button>
        <Button type="button" className="rounded-full" disabled={!batch || !rows.length || generate.isPending || loadingMerchant} onClick={() => setConfirming(true)}><Zap className="size-4" />生成收款与退款</Button>
      </div>
      </fieldset>
    </form>}
    <Dialog open={confirming} onOpenChange={value => { if (!generate.isPending) setConfirming(value); }}><DialogContent><DialogHeader><DialogTitle>确认生成模拟收款</DialogTitle><DialogDescription>独立模拟数据，不触发真实收款、上游报送或银行出款。</DialogDescription></DialogHeader><div className="space-y-3 text-sm"><p className="break-words font-medium">{draft.merchantName} · {draft.merchantCode}</p><p className="tabular-nums">{draft.from} — {draft.to} · {rows.length} 笔收款 · {draft.refundCount} 笔退款</p><p className="font-semibold tabular-nums text-primary">{money(rows.reduce((sum, row) => sum + row.amount, 0), draft.currency)} {draft.currency}</p><p className="text-xs text-muted-foreground">手续费采用国家与收款方式对应的仿真费率，非真实机构报价；退款按原手续费比例退回，扣减该商户待结算净额。</p></div><DialogFooter><Button variant="outline" disabled={generate.isPending} onClick={() => setConfirming(false)}>取消</Button><Button disabled={generate.isPending} onClick={() => generate.mutate()}>{generate.isPending && <Loader2 className="size-4 animate-spin" />}确认生成</Button></DialogFooter></DialogContent></Dialog>
  </FloatingPanel>;
}