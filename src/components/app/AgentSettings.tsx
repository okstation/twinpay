import { useState } from "react";
import { ArrowUpRight, Check, Clipboard, FileJson2, KeyRound, Loader2, Network, Plus, RefreshCw, Send, Settings2, ShieldCheck, Webhook, X } from "lucide-react";
import { toast } from "sonner";
import { BentoCard } from "./Card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { UpstreamCallbackInspector } from "./UpstreamCallbackInspector";

type Environment = "sandbox" | "live";
type LogStatus = "success" | "failed" | "retrying";
type UpstreamLog = {
  id: string;
  time: string;
  event: string;
  merchant: string;
  reference: string;
  status: LogStatus;
  code: number;
  duration: number;
  attempts: number;
  payload: Record<string, string>;
};

const copy = {
  "zh-Hans": {
    sub: "集中管理 TwinPay 对接上游三方机构的连接、进件报备与异步通知。",
    preview: "当前为后台配置演示。真实密钥只会保存在服务端；上游文档与凭证确认后才启用接口和回调。",
    sandbox: "沙箱联调", live: "生产环境", pending: "待配置", demo: "演示配置",
    credentials: "上游机构参数与凭证", credentialsSub: "TwinPay 调上游接口时使用的平台身份与签名配置。",
    partnerId: "Partner ID / Org ID", partnerPlaceholder: "待上游分配", gateway: "上游 API 网关", gatewayPlaceholder: "待上游提供 HTTPS 接口地址",
    privateKey: "API 请求签名私钥", publicKey: "上游回调验签公钥", serverOnly: "未配置 · 仅服务端安全保存", algorithm: "签名算法", save: "保存连接配置",
    confirmTitle: "确认保存上游连接配置？", confirmDesc: "本次仅保存当前页面中的演示配置，不会向上游发起请求，也不会开启生产通信。",
    confirmEnvironment: "目标环境", cancel: "取消", confirm: "确认保存", saved: "演示连接配置已保存在当前页面",
    invalidGateway: "API 网关须以 https:// 开头", missingPartner: "请填写上游分配的 Partner ID",
    callbacks: "上游回调接收配置", reserved: "预留地址 · 联调时启用", copy: "复制", copied: "已复制",
    onboardingUrl: "商户进件与 KYC 回调", paymentUrl: "交易与退款通知", settlementUrl: "清算出款结果通知",
    callbackNote: "将对应地址配置到上游机构后台。正式启用时必须验签、校验来源 IP，并保证重复通知幂等处理。",
    allowlist: "上游服务器 IP 白名单", allowlistNote: "仅允许已登记的上游出网 IPv4 地址推送通知；当前列表仅用于演示。",
    addIp: "添加 IP", ipPlaceholder: "203.0.113.10", invalidIp: "请输入有效的 IPv4 地址", duplicateIp: "该 IP 已存在", emptyIp: "尚未添加上游 IP",
    removeIpTitle: "确认移除该上游 IP？", removeIpDesc: "真实联调启用后，来自此地址的回调将被拒绝。当前操作只影响演示列表。", remove: "确认移除",
    mapping: "客户信息与进件报备", mappingSub: "商户资料由 TwinPay 审核后报送上游，审核结果再通过回调同步。",
    auto: "审核通过后自动报送", manual: "管理员审核后手动报送", autoDesc: "正式联调前不会自动发送任何商户资料。",
    twinpayField: "TwinPay 字段", upstreamField: "上游映射字段", purpose: "用途",
    company: "企业注册名称", uen: "企业注册号", email: "业务联系人", bank: "结算银行", account: "结算账号",
    logs: "上游通信日志与异常重试", sample: "示例日志", logNote: "以下记录用于演示后台排查流程，不代表真实上游通信。",
    time: "接收时间", event: "事件类型", merchant: "商户", status: "处理状态", duration: "耗时", attempts: "尝试", actions: "操作",
    success: "处理成功", failed: "处理失败", retrying: "重新处理中", retry: "重新处理", view: "查看报文", payload: "回调报文与处理结果",
    retried: "示例回调已重新处理成功", close: "关闭",
  },
  en: {
    sub: "Manage TwinPay's upstream connections, merchant onboarding and asynchronous notifications.",
    preview: "This is a configuration preview. Real secrets stay server-side; APIs and callbacks activate only after upstream documentation and credentials are confirmed.",
    sandbox: "Sandbox", live: "Live", pending: "Not configured", demo: "Demo configuration",
    credentials: "Upstream identity & credentials", credentialsSub: "Platform identity and signing configuration used when TwinPay calls the upstream.",
    partnerId: "Partner ID / Org ID", partnerPlaceholder: "Assigned by upstream", gateway: "Upstream API gateway", gatewayPlaceholder: "HTTPS endpoint supplied by upstream",
    privateKey: "API request signing key", publicKey: "Upstream callback verification key", serverOnly: "Not configured · stored securely server-side only", algorithm: "Signature", save: "Save connection",
    confirmTitle: "Save upstream connection?", confirmDesc: "This saves demo configuration on the current page only. No upstream request is sent and production communication stays off.",
    confirmEnvironment: "Environment", cancel: "Cancel", confirm: "Confirm save", saved: "Demo connection saved on this page",
    invalidGateway: "The API gateway must start with https://", missingPartner: "Enter the Partner ID assigned by the upstream",
    callbacks: "Upstream callback receivers", reserved: "Reserved URLs · enabled for integration", copy: "Copy", copied: "Copied",
    onboardingUrl: "Onboarding & KYC callback", paymentUrl: "Payment & refund notification", settlementUrl: "Settlement & payout notification",
    callbackNote: "Configure these URLs with the upstream. Production receivers must verify signatures and source IPs, and process duplicates idempotently.",
    allowlist: "Upstream server IP allowlist", allowlistNote: "Only registered upstream outbound IPv4 addresses may send notifications; this list is for demonstration.",
    addIp: "Add IP", ipPlaceholder: "203.0.113.10", invalidIp: "Enter a valid IPv4 address", duplicateIp: "This IP is already listed", emptyIp: "No upstream IPs added",
    removeIpTitle: "Remove this upstream IP?", removeIpDesc: "Once live integration is enabled, callbacks from this address will be rejected. This action only changes the demo list.", remove: "Remove",
    mapping: "Customer details & onboarding", mappingSub: "TwinPay reviews merchant details before submission; upstream decisions return by callback.",
    auto: "Submit automatically after approval", manual: "Manual submission after admin approval", autoDesc: "No merchant details are sent automatically before live integration.",
    twinpayField: "TwinPay field", upstreamField: "Upstream mapping", purpose: "Purpose",
    company: "Registered company name", uen: "Business registration number", email: "Business contact", bank: "Settlement bank", account: "Settlement account",
    logs: "Upstream communication & retries", sample: "Sample logs", logNote: "These records demonstrate the support workflow and are not real upstream traffic.",
    time: "Received", event: "Event", merchant: "Merchant", status: "Status", duration: "Duration", attempts: "Attempts", actions: "Actions",
    success: "Processed", failed: "Failed", retrying: "Retrying", retry: "Reprocess", view: "Payload", payload: "Callback payload & result",
    retried: "Sample callback reprocessed successfully", close: "Close",
  },
} as const;

const initialLogs: UpstreamLog[] = [
  { id: "evt_kyc_7f2a", time: "2026-12-01 15:42:18", event: "onboarding.approved", merchant: "SG88001", reference: "TP-KYC-20261201-001", status: "success", code: 200, duration: 86, attempts: 1, payload: { merchant_code: "SG88001", upstream_sub_mid: "UP-SG-88001", result: "APPROVED" } },
  { id: "evt_pay_91bc", time: "2026-12-01 15:36:04", event: "payment.succeeded", merchant: "SG88001", reference: "TP20261201153601", status: "success", code: 200, duration: 54, attempts: 1, payload: { order_no: "TP20261201153601", amount: "500.00", currency: "SGD", channel: "PayNow QR" } },
  { id: "evt_settle_22de", time: "2026-12-01 15:18:37", event: "settlement.completed", merchant: "SG88001", reference: "ST202612010018", status: "failed", code: 400, duration: 1240, attempts: 3, payload: { settlement_no: "ST202612010018", currency: "SGD", error: "temporary_upstream_format_error" } },
  { id: "evt_refund_03af", time: "2026-12-01 14:55:09", event: "refund.succeeded", merchant: "SG88001", reference: "RF20261201145502", status: "success", code: 200, duration: 72, attempts: 2, payload: { refund_no: "RF20261201145502", amount: "120.00", currency: "SGD" } },
];

const callbacks = [
  { key: "onboardingUrl", path: "/api/public/upstream/onboarding-notify" },
  { key: "paymentUrl", path: "/api/public/upstream/payment-notify" },
  { key: "settlementUrl", path: "/api/public/upstream/settlement-notify" },
] as const;

const mappings = [
  { local: "merchant_name", remote: "legal_entity_name", purpose: "company" },
  { local: "uen_number", remote: "registration_number", purpose: "uen" },
  { local: "contact_email", remote: "contact_email", purpose: "email" },
  { local: "settlement_bank.bank_name", remote: "settlement_bank_name", purpose: "bank" },
  { local: "settlement_bank.account_no", remote: "settlement_account_no", purpose: "account" },
] as const;

const isIPv4 = (value: string) => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(value);

export function AgentSettings() {
  const { lang } = useI18n();
  const c = copy[lang];
  const [environment, setEnvironment] = useState<Environment>("sandbox");
  const [partnerId, setPartnerId] = useState("");
  const [gateway, setGateway] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [autoSubmit, setAutoSubmit] = useState(false);
  const [ips, setIps] = useState<string[]>([]);
  const [ipInput, setIpInput] = useState("");
  const [ipToRemove, setIpToRemove] = useState<string | null>(null);
  const [logs, setLogs] = useState(initialLogs);
  const [logOpen, setLogOpen] = useState<UpstreamLog | null>(null);

  const copyText = async (value: string) => {
    await navigator.clipboard?.writeText(value);
    toast.success(c.copied);
  };
  const saveConnection = () => {
    if (!partnerId.trim()) { toast.error(c.missingPartner); return; }
    if (gateway.trim() && !gateway.trim().startsWith("https://")) { toast.error(c.invalidGateway); return; }
    setConfirmOpen(true);
  };
  const addIp = () => {
    const value = ipInput.trim();
    if (!isIPv4(value)) { toast.error(c.invalidIp); return; }
    if (ips.includes(value)) { toast.error(c.duplicateIp); return; }
    setIps(current => [...current, value]);
    setIpInput("");
  };
  const retry = (id: string) => {
    setLogs(current => current.map(log => log.id === id ? { ...log, status: "retrying" } : log));
    window.setTimeout(() => {
      setLogs(current => current.map(log => log.id === id ? { ...log, status: "success", code: 200, duration: 68, attempts: log.attempts + 1 } : log));
      setLogOpen(current => current?.id === id ? { ...current, status: "success", code: 200, duration: 68, attempts: current.attempts + 1 } : current);
      toast.success(c.retried);
    }, 800);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">{c.sub}</p>
        <div role="group" aria-label={c.credentials} className="flex rounded-full border border-border bg-card p-1 text-xs font-medium">
          {(["sandbox", "live"] as const).map(item => (
            <button key={item} type="button" aria-pressed={environment === item} onClick={() => setEnvironment(item)} className={cn("rounded-full px-4 py-2 transition-colors", environment === item ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {c[item]}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-info/20 bg-info/5 px-4 py-3 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-info" />
        <p>{c.preview}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <BentoCard title={c.credentials} action={<KeyRound className="size-4 text-muted-foreground" />}>
          <p className="mb-5 text-sm text-muted-foreground">{c.credentialsSub}</p>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="upstream-partner" className="mb-1.5 block text-xs font-medium text-muted-foreground">{c.partnerId}</label>
                <Input id="upstream-partner" value={partnerId} onChange={event => setPartnerId(event.target.value)} placeholder={c.partnerPlaceholder} autoComplete="off" />
              </div>
              <div>
                <label htmlFor="upstream-gateway" className="mb-1.5 block text-xs font-medium text-muted-foreground">{c.gateway}</label>
                <Input id="upstream-gateway" value={gateway} onChange={event => setGateway(event.target.value)} placeholder={c.gatewayPlaceholder} inputMode="url" autoComplete="off" />
              </div>
            </div>
            {[{ label: c.privateKey, icon: KeyRound }, { label: c.publicKey, icon: ShieldCheck }].map(({ label, icon: Icon }) => (
              <div key={label} className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-3 py-3">
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-0.5 truncate text-sm text-foreground">{c.serverOnly}</p></div>
                <span className="rounded-full border border-border bg-card px-2 py-1 text-[11px] text-muted-foreground">{c.pending}</span>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-xs text-muted-foreground">{c.algorithm}: HMAC-SHA256 / RSA2</span>
              <Button size="sm" onClick={saveConnection}><Settings2 className="size-4" />{c.save}</Button>
            </div>
          </div>
        </BentoCard>

        <BentoCard title={c.callbacks} action={<Webhook className="size-4 text-muted-foreground" />}>
          <div className="mb-4 flex items-center gap-2 text-xs text-muted-foreground"><Network className="size-4" />{c.reserved}</div>
          <div className="space-y-3">
            {callbacks.map(item => {
              const url = `https://twinpay.lovable.app${item.path}`;
              return (
                <div key={item.key}>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">{c[item.key]}</p>
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1 truncate rounded-lg border border-border bg-muted/40 px-3 py-2 font-mono text-xs text-secondary-foreground">{url}</div>
                    <Button type="button" variant="outline" size="icon" aria-label={`${c.copy}: ${c[item.key]}`} onClick={() => void copyText(url)}><Clipboard className="size-4" /></Button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">{c.callbackNote}</p>
        </BentoCard>
      </div>

      <UpstreamCallbackInspector />

      <BentoCard title={c.allowlist} action={<ShieldCheck className="size-4 text-muted-foreground" />}>
        <p className="mb-4 text-sm text-muted-foreground">{c.allowlistNote}</p>
        <div className="flex flex-wrap items-center gap-2">
          {ips.map(ip => (
            <span key={ip} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted py-1 pl-3 pr-1.5 font-mono text-xs">
              {ip}<button type="button" aria-label={`${c.remove}: ${ip}`} onClick={() => setIpToRemove(ip)} className="rounded-full p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-3" /></button>
            </span>
          ))}
          {!ips.length && <span className="text-sm text-muted-foreground">{c.emptyIp}</span>}
          <form className="flex gap-2" onSubmit={event => { event.preventDefault(); addIp(); }}>
            <Input aria-label={c.allowlist} placeholder={c.ipPlaceholder} className="h-9 w-44 font-mono text-xs" value={ipInput} onChange={event => setIpInput(event.target.value)} />
            <Button type="submit" size="sm" variant="outline"><Plus className="size-4" />{c.addIp}</Button>
          </form>
        </div>
      </BentoCard>

      <BentoCard title={c.mapping} action={<Send className="size-4 text-muted-foreground" />}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-sm text-muted-foreground">{c.mappingSub}</p><p className="mt-1 text-xs text-muted-foreground">{c.autoDesc}</p></div>
          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-2">
            <Switch id="auto-submit" checked={autoSubmit} onCheckedChange={setAutoSubmit} aria-label={c.auto} />
            <label htmlFor="auto-submit" className="text-sm font-medium text-foreground">{autoSubmit ? c.auto : c.manual}</label>
          </div>
        </div>
        <div className="mt-5 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[680px] text-sm">
            <thead><tr className="border-b border-border bg-muted/30 text-left text-xs text-muted-foreground"><th className="px-4 py-3 font-medium">{c.twinpayField}</th><th className="px-4 py-3 font-medium">{c.upstreamField}</th><th className="px-4 py-3 font-medium">{c.purpose}</th></tr></thead>
            <tbody>{mappings.map(row => <tr key={row.local} className="border-b border-border/60 last:border-0"><td className="px-4 py-3 font-mono text-xs text-foreground">{row.local}</td><td className="px-4 py-3 font-mono text-xs text-info">{row.remote}</td><td className="px-4 py-3 text-muted-foreground">{c[row.purpose]}</td></tr>)}</tbody>
          </table>
        </div>
      </BentoCard>

      <BentoCard title={c.logs} action={<span className="rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground">{c.sample}</span>}>
        <p className="mb-4 text-sm text-muted-foreground">{c.logNote}</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead><tr className="border-b border-border text-left text-xs text-muted-foreground">{[c.time, c.event, c.merchant, c.status, c.duration, c.attempts, c.actions].map(header => <th key={header} className="whitespace-nowrap px-3 py-2 font-medium">{header}</th>)}</tr></thead>
            <tbody>{logs.map(log => (
              <tr key={log.id} className="border-b border-border/60 last:border-0">
                <td className="whitespace-nowrap px-3 py-3 font-mono text-xs tabular-nums text-muted-foreground">{log.time}</td>
                <td className="px-3 py-3 font-mono text-xs text-foreground">{log.event}</td>
                <td className="px-3 py-3 font-mono text-xs">{log.merchant}</td>
                <td className="px-3 py-3"><span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", log.status === "success" ? "bg-success/10 text-success" : log.status === "failed" ? "bg-destructive/10 text-destructive" : "bg-info/10 text-info")}>
                  {log.status === "retrying" ? <Loader2 className="size-3 animate-spin" /> : log.status === "success" ? <Check className="size-3" /> : <X className="size-3" />}{c[log.status]} · {log.code}
                </span></td>
                <td className="px-3 py-3 text-xs tabular-nums text-muted-foreground">{log.duration} ms</td>
                <td className="px-3 py-3 text-xs tabular-nums text-muted-foreground">{log.attempts}</td>
                <td className="px-3 py-3"><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => setLogOpen(log)}><FileJson2 className="size-4" />{c.view}</Button>{log.status === "failed" && <Button variant="outline" size="sm" onClick={() => retry(log.id)}><RefreshCw className="size-4" />{c.retry}</Button>}</div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </BentoCard>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c.confirmTitle}</DialogTitle><DialogDescription>{c.confirmDesc}</DialogDescription></DialogHeader>
          <div className="rounded-xl bg-muted/50 p-4 text-sm"><div className="flex justify-between gap-4"><span className="text-muted-foreground">{c.confirmEnvironment}</span><span className="font-medium">{c[environment]}</span></div><div className="mt-2 flex justify-between gap-4"><span className="text-muted-foreground">{c.partnerId}</span><span className="break-all font-mono text-xs">{partnerId}</span></div></div>
          <DialogFooter><Button variant="outline" onClick={() => setConfirmOpen(false)}>{c.cancel}</Button><Button onClick={() => { setConfirmOpen(false); toast.success(c.saved); }}>{c.confirm}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!ipToRemove} onOpenChange={open => !open && setIpToRemove(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c.removeIpTitle}</DialogTitle><DialogDescription>{c.removeIpDesc}</DialogDescription></DialogHeader>
          <p className="rounded-lg bg-muted px-3 py-2 font-mono text-sm">{ipToRemove}</p>
          <DialogFooter><Button variant="outline" onClick={() => setIpToRemove(null)}>{c.cancel}</Button><Button variant="destructive" onClick={() => { setIps(current => current.filter(ip => ip !== ipToRemove)); setIpToRemove(null); }}>{c.remove}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!logOpen} onOpenChange={open => !open && setLogOpen(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{c.payload}</DialogTitle><DialogDescription className="font-mono text-xs">{logOpen?.id} · {logOpen?.reference}</DialogDescription></DialogHeader>
          {logOpen && <pre className="max-h-96 overflow-auto rounded-xl bg-ink p-4 font-mono text-xs leading-relaxed text-ink-foreground">{JSON.stringify({ event: logOpen.event, merchant_code: logOpen.merchant, data: logOpen.payload, response: { status: logOpen.code, duration_ms: logOpen.duration, attempts: logOpen.attempts } }, null, 2)}</pre>}
          <DialogFooter><Button variant="outline" onClick={() => setLogOpen(null)}>{c.close}</Button>{logOpen?.status === "failed" && <Button onClick={() => retry(logOpen.id)}><ArrowUpRight className="size-4" />{c.retry}</Button>}{logOpen?.status === "retrying" && <Button disabled><Loader2 className="size-4 animate-spin" />{c.retrying}</Button>}</DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
