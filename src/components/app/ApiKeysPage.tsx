import { useState } from "react";
import { Check, Copy, Eye, EyeOff, FileText, KeyRound, Loader2, Plus, RefreshCw, Send, ShieldCheck, Webhook, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";

type Env = "live" | "sandbox";

const L = {
  "zh-Hans": {
    sub: "为商户自建销售系统 / 网上商城对接平台收单接口提供凭证、回调与安全配置。",
    live: "生产环境", sandbox: "沙箱联调", docs: "API 文档",
    apiTab: "API 凭证", webhookTab: "Webhook 回调", cred: "API 凭证", appId: "App ID（商户应用标识）", secret: "API Secret Key（通信签名密钥）", gateway: "API 网关地址", sign: "签名算法",
    regen: "重新生成", regenTitle: "确认重新生成密钥？", regenDesc: "旧密钥将立即失效，商户销售系统需同步更新配置，否则在线收款请求会被拒绝。", cancel: "取消", confirm: "确认重新生成", typeReset: "请输入 RESET 以确认：", ipDelTitle: "确认移除该 IP？", ipDelDesc: "移除后，来自该服务器的收款与退款请求将被拒绝。", ipDel: "确认移除", hookTitle: "确认修改回调地址？", hookDesc: "保存后，支付与退款通知将推送到新地址，请确认服务器已就绪。", hookOk: "确认保存", noChange: "回调地址没有变化", liveWarn: "当前为生产环境，操作会立即影响线上收款。", regenDone: "新密钥已生成，请更新销售系统配置",
    hooks: "Webhook 回调配置", payUrl: "支付结果通知地址", refundUrl: "退款结果通知地址", whsec: "Webhook 验签密钥", save: "保存", saved: "回调地址已保存", ping: "发送测试", needHttps: "地址须以 https:// 开头", pingOk: "测试通知已发出，商户服务器返回 200 OK",
    ip: "服务器 IP 白名单", ipHint: "仅白名单内的出网 IPv4 地址可调用收款与退款接口。", addIp: "添加", badIp: "请输入有效的 IPv4 地址", dupIp: "该 IP 已存在",
    logs: "最近推送日志", time: "时间", event: "事件", endpoint: "通知地址", status: "响应", dur: "耗时", retry: "重试", view: "查看报文", payload: "推送报文",
    copied: "已复制", sandboxNote: "沙箱环境下不会产生真实资金扣款，仅用于技术联调。",
    docItems: ["统一下单接口 POST /v1/orders", "订单查询接口 GET /v1/orders/{id}", "申请退款接口 POST /v1/refunds", "签名规范（HMAC-SHA256）", "Webhook 验签与重试机制"],
  },
  en: {
    sub: "Credentials, callbacks and security settings for connecting your POS or online store to our acquiring API.",
    live: "Live", sandbox: "Sandbox", docs: "API docs",
    apiTab: "API credentials", webhookTab: "Webhooks", cred: "API credentials", appId: "App ID", secret: "API secret key", gateway: "API gateway", sign: "Signature",
    regen: "Regenerate", regenTitle: "Regenerate secret key?", regenDesc: "The old key stops working immediately. Update your sales system or live payment requests will be rejected.", cancel: "Cancel", confirm: "Regenerate", typeReset: "Type RESET to confirm:", ipDelTitle: "Remove this IP?", ipDelDesc: "Payment and refund requests from this server will be rejected.", ipDel: "Remove", hookTitle: "Change webhook URLs?", hookDesc: "Notifications will go to the new URLs. Make sure your server is ready.", hookOk: "Save", noChange: "Webhook URLs unchanged", liveWarn: "Live environment — this affects real payments immediately.", regenDone: "New key generated — update your sales system",
    hooks: "Webhooks", payUrl: "Payment notify URL", refundUrl: "Refund notify URL", whsec: "Webhook signing secret", save: "Save", saved: "Webhook URLs saved", ping: "Send test", needHttps: "URL must start with https://", pingOk: "Test sent — merchant server replied 200 OK",
    ip: "Server IP allowlist", ipHint: "Only allowlisted outbound IPv4 addresses can call payment and refund APIs.", addIp: "Add", badIp: "Enter a valid IPv4 address", dupIp: "IP already added",
    logs: "Recent deliveries", time: "Time", event: "Event", endpoint: "Endpoint", status: "Response", dur: "Duration", retry: "Retries", view: "Payload", payload: "Delivery payload",
    copied: "Copied", sandboxNote: "Sandbox requests never move real funds — for integration testing only.",
    docItems: ["Create order POST /v1/orders", "Query order GET /v1/orders/{id}", "Create refund POST /v1/refunds", "Signing (HMAC-SHA256)", "Webhook verification & retries"],
  },
};

const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join("");
const isIPv4 = (s: string) => /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(s);

const LOGS = [
  { time: "10:24:02", event: "order.paid", path: "/pay/notify", code: 200, ms: 42, retry: 0, order: "LP20261130102401" },
  { time: "09:58:41", event: "order.paid", path: "/pay/notify", code: 200, ms: 38, retry: 0, order: "LP20261130095840" },
  { time: "09:12:15", event: "refund.succeeded", path: "/refund/notify", code: 200, ms: 55, retry: 0, order: "RF20261130091210" },
  { time: "08:47:09", event: "order.paid", path: "/pay/notify", code: 500, ms: 1203, retry: 3, order: "LP20261130084702" },
  { time: "08:30:33", event: "refund.created", path: "/refund/notify", code: 200, ms: 61, retry: 1, order: "RF20261130083029" },
];

function CopyBtn({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" variant="outline" size="icon" aria-label={label} className="shrink-0"
      onClick={() => { void navigator.clipboard?.writeText(value); setDone(true); toast.success(label); setTimeout(() => setDone(false), 1500); }}>
      {done ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
    </Button>
  );
}

function CodeField({ value, masked }: { value: string; masked?: boolean }) {
  const shown = masked ? `${value.slice(0, 11)}${"•".repeat(18)}${value.slice(-4)}` : value;
  return <div className="min-w-0 flex-1 truncate rounded-lg border border-border bg-muted px-3 py-2 font-mono text-[13px] text-secondary-foreground">{shown}</div>;
}

export function ApiKeysPage() {
  const { lang } = useI18n();
  const c = L[lang];
  const [env, setEnv] = useState<Env>("live");
  const p = env === "live" ? "np_live" : "np_test";
  const [secrets, setSecrets] = useState({ live: "np_live_sk_c3n808y2q3zk6wtfr994salb4k3s", sandbox: "np_test_sk_7hq2m0x4vb9e1kd5rt8zp6wn3cja" });
  const [whsec] = useState({ live: "whsec_y8cf7k2m9q4w1n6b3v8x5z0t8dx", sandbox: "whsec_s4nd8b0x2k7q9m1w6e3r5t0y4u" });
  const [reveal, setReveal] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [urls, setUrls] = useState({ pay: "https://api.merlioncoffee.sg/pay/notify", refund: "https://api.merlioncoffee.sg/refund/notify" });
  const [pinging, setPinging] = useState<"pay" | "refund" | null>(null);
  const [ips, setIps] = useState(["165.22.102.14", "165.22.102.15"]);
  const [ipInput, setIpInput] = useState("");
  const [logOpen, setLogOpen] = useState<(typeof LOGS)[number] | null>(null);
  const [docsOpen, setDocsOpen] = useState(false);
  const [resetTyped, setResetTyped] = useState("");
  const [ipToRemove, setIpToRemove] = useState<string | null>(null);
  const [savedUrls, setSavedUrls] = useState(urls);
  const [hookConfirm, setHookConfirm] = useState(false);

  const secret = secrets[env];
  const gateway = env === "live" ? "https://api.lionpay.sg/v1" : "https://sandbox-api.lionpay.sg/v1";

  const ping = (k: "pay" | "refund") => {
    if (!urls[k].startsWith("https://")) { toast.error(c.needHttps); return; }
    setPinging(k);
    setTimeout(() => { setPinging(null); toast.success(c.pingOk); }, 900);
  };
  const addIp = () => {
    const v = ipInput.trim();
    if (!isIPv4(v)) { toast.error(c.badIp); return; }
    if (ips.includes(v)) { toast.error(c.dupIp); return; }
    setIps([...ips, v]); setIpInput("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-muted-foreground">{c.sub}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setDocsOpen(true)}><FileText className="size-4" />{c.docs}</Button>
          <div role="group" className="flex rounded-full border border-border bg-card p-1 text-xs font-medium">
            {(["live", "sandbox"] as const).map((e) => (
              <button key={e} aria-pressed={env === e} onClick={() => { setEnv(e); setReveal(false); }}
                className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 transition-colors", env === e ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                <span className={cn("size-1.5 rounded-full", e === "live" ? "bg-emerald-400" : "bg-amber-400")} />{c[e]}
              </button>
            ))}
          </div>
        </div>
      </div>
      {env === "sandbox" && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{c.sandboxNote}</div>}

      <Tabs defaultValue="credentials" className="space-y-5">
        <div className="border-b border-border pb-4">
          <TabsList aria-label={lang === "en" ? "Developer center" : "开发者中心"} className="h-11 gap-1 rounded-full border border-border bg-muted p-1">
            <TabsTrigger value="credentials" className="h-9 gap-2 rounded-full px-5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"><KeyRound className="size-4" />{c.apiTab}</TabsTrigger>
            <TabsTrigger value="webhooks" className="h-9 gap-2 rounded-full px-5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"><Webhook className="size-4" />{c.webhookTab}</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="credentials" className="space-y-5">
        <BentoCard className="min-w-0" title={c.cred} action={<KeyRound className="size-4 text-muted-foreground" />}>
          <div className="space-y-4">
            <div><p className="mb-1.5 text-xs text-muted-foreground">{c.appId}</p>
              <div className="flex gap-2"><CodeField value={`${p}_app_88001`} /><CopyBtn value={`${p}_app_88001`} label={c.copied} /></div></div>
            <div><p className="mb-1.5 text-xs text-muted-foreground">{c.secret}</p>
              <div className="flex gap-2">
                <CodeField value={secret} masked={!reveal} />
                <Button variant="outline" size="icon" className="shrink-0" aria-label="toggle" onClick={() => setReveal(!reveal)}>{reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button>
                <CopyBtn value={secret} label={c.copied} />
              </div></div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
              <div className="min-w-0"><p className="mb-1.5 text-xs text-muted-foreground">{c.gateway}</p><CodeField value={gateway} /></div>
              <div><p className="mb-1.5 text-xs text-muted-foreground">{c.sign}</p><span className="inline-flex h-9 items-center rounded-lg bg-indigo-50 px-3 font-mono text-xs font-medium text-indigo-700">HMAC-SHA256</span></div>
            </div>
            <Button variant="outline" size="sm" className="text-rose-600 hover:text-rose-700" onClick={() => { setResetTyped(""); setConfirmOpen(true); }}><RefreshCw className="size-4" />{c.regen}</Button>
          </div>
        </BentoCard>
      <BentoCard title={c.ip} action={<ShieldCheck className="size-4 text-muted-foreground" />}>
        <p className="mb-3 text-xs text-muted-foreground">{c.ipHint}</p>
        <div className="flex flex-wrap items-center gap-2">
          {ips.map((ip) => (
            <span key={ip} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted py-1 pl-3 pr-1.5 font-mono text-xs">
              {ip}<button aria-label={`remove ${ip}`} onClick={() => setIpToRemove(ip)} className="rounded-full p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"><X className="size-3" /></button>
            </span>
          ))}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addIp(); }}>
            <Input aria-label={c.ip} placeholder="203.0.113.10" className="h-8 w-40 font-mono text-xs" value={ipInput} onChange={(e) => setIpInput(e.target.value)} />
            <Button type="submit" size="sm" variant="outline"><Plus className="size-4" />{c.addIp}</Button>
          </form>
        </div>
      </BentoCard>
        </TabsContent>
        <TabsContent value="webhooks" className="space-y-5">
        <BentoCard className="min-w-0" title={c.hooks} action={<Webhook className="size-4 text-muted-foreground" />}>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (![urls.pay, urls.refund].every((u) => u.startsWith("https://"))) { toast.error(c.needHttps); return; } if (urls.pay === savedUrls.pay && urls.refund === savedUrls.refund) { toast.info(c.noChange); return; } setHookConfirm(true); }}>
            {(["pay", "refund"] as const).map((k) => (
              <div key={k}><label htmlFor={`url-${k}`} className="mb-1.5 block text-xs text-muted-foreground">{k === "pay" ? c.payUrl : c.refundUrl}</label>
                <div className="flex gap-2">
                  <Input id={`url-${k}`} className="font-mono text-[13px]" value={urls[k]} onChange={(e) => setUrls({ ...urls, [k]: e.target.value })} />
                  <Button type="button" variant="outline" className="shrink-0" disabled={pinging === k} onClick={() => ping(k)}>
                    {pinging === k ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}{c.ping}
                  </Button>
                </div></div>
            ))}
            <div><p className="mb-1.5 text-xs text-muted-foreground">{c.whsec}</p>
              <div className="flex gap-2"><CodeField value={whsec[env]} masked /><CopyBtn value={whsec[env]} label={c.copied} /></div></div>
            <Button type="submit" size="sm">{c.save}</Button>
          </form>
        </BentoCard>
      <BentoCard title={c.logs}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left text-xs text-muted-foreground">
              {[c.time, c.event, c.endpoint, c.status, c.dur, c.retry, ""].map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 font-medium">{h}</th>)}
            </tr></thead>
            <tbody>
              {LOGS.map((l) => (
                <tr key={l.time} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-muted-foreground">{l.time}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">{l.event}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">POST {l.path}</td>
                  <td className="px-3 py-2.5"><span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", l.code === 200 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>{l.code === 200 ? "200 OK" : `${l.code} Error`}</span></td>
                  <td className="px-3 py-2.5 tabular-nums text-xs">{l.ms}ms</td>
                  <td className="px-3 py-2.5 tabular-nums text-xs">{l.retry}</td>
                  <td className="px-3 py-2.5 text-right"><Button variant="ghost" size="sm" onClick={() => setLogOpen(l)}>{c.view}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </BentoCard>
        </TabsContent>
      </Tabs>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c.regenTitle}</DialogTitle><DialogDescription>{c.regenDesc}</DialogDescription></DialogHeader>
          {env === "live" && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{c.liveWarn}</p>}
          <label htmlFor="reset-confirm" className="text-xs text-muted-foreground">{c.typeReset}</label>
          <Input id="reset-confirm" autoComplete="off" className="font-mono" value={resetTyped} onChange={(e) => setResetTyped(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>{c.cancel}</Button>
            <Button variant="destructive" disabled={resetTyped.trim() !== "RESET"} onClick={() => { setSecrets({ ...secrets, [env]: `${p}_sk_${rand(28)}` }); setReveal(true); setConfirmOpen(false); toast.success(c.regenDone); }}>{c.confirm}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!ipToRemove} onOpenChange={(o) => !o && setIpToRemove(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c.ipDelTitle}</DialogTitle><DialogDescription>{c.ipDelDesc}</DialogDescription></DialogHeader>
          <p className="rounded-lg bg-muted px-3 py-2 font-mono text-sm">{ipToRemove}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIpToRemove(null)}>{c.cancel}</Button>
            <Button variant="destructive" onClick={() => { setIps(ips.filter((x) => x !== ipToRemove)); setIpToRemove(null); }}>{c.ipDel}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={hookConfirm} onOpenChange={setHookConfirm}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c.hookTitle}</DialogTitle><DialogDescription>{c.hookDesc}</DialogDescription></DialogHeader>
          <ul className="space-y-2 text-xs">
            {(["pay", "refund"] as const).filter((k) => urls[k] !== savedUrls[k]).map((k) => (
              <li key={k} className="space-y-1 rounded-lg bg-muted/60 px-3 py-2">
                <p className="text-muted-foreground">{k === "pay" ? c.payUrl : c.refundUrl}</p>
                <p className="break-all font-mono text-muted-foreground line-through">{savedUrls[k]}</p>
                <p className="break-all font-mono font-semibold text-foreground">{urls[k]}</p>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHookConfirm(false)}>{c.cancel}</Button>
            <Button onClick={() => { setSavedUrls(urls); setHookConfirm(false); toast.success(c.saved); }}>{c.hookOk}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!logOpen} onOpenChange={(o) => !o && setLogOpen(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{c.payload}</DialogTitle></DialogHeader>
          {logOpen && <pre className="max-h-96 overflow-auto rounded-xl bg-ink p-4 font-mono text-xs leading-relaxed text-ink-foreground">{JSON.stringify({
            request: { event: logOpen.event, created: `2026-11-30T${logOpen.time}+08:00`, data: { platform_order_no: logOpen.order, merchant_code: "SG88001", amount: "500.00", currency: "SGD" }, signature: "t=1796054642,v1=9f3c…a71e" },
            response: { status: logOpen.code, duration_ms: logOpen.ms, body: logOpen.code === 200 ? "success" : "Internal Server Error" },
          }, null, 2)}</pre>}
        </DialogContent>
      </Dialog>

      <Dialog open={docsOpen} onOpenChange={setDocsOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{c.docs}</DialogTitle><DialogDescription className="font-mono text-xs">{gateway}</DialogDescription></DialogHeader>
          <ul className="space-y-2">{c.docItems.map((d) => <li key={d} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"><FileText className="size-4 text-muted-foreground" />{d}</li>)}</ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
