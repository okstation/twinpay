import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { FileJson2, Loader2, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { BentoCard } from "./Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "@/lib/i18n";
import { useAccountAccess } from "@/lib/account-queries";
import { callbackInputSchema, prepareCallback, type CallbackInput, type CallbackResult } from "@/lib/upstream-callback";
import { callbackSample } from "@/lib/upstream-callback-sample";
import { inspectUpstreamCallback } from "@/lib/upstream-callback.functions";

const copy = {
  "zh-Hans": {
    title: "回调验签与事件分析", readonly: "只读 · 不更新业务状态", sample: "载入虚拟样例", body: "原始 JSON 报文", signature: "签名", algorithm: "验签算法", format: "签名原文规则", raw: "原始报文（UTF-8）", timed: "时间戳 + . + 原始报文", timestamp: "Unix 秒时间戳", key: "上游验签公钥（SPKI PEM）", keyNote: "HMAC 使用服务端 UPSTREAM_CALLBACK_HMAC_SECRET；未配置时不会判定验签通过。请勿粘贴私钥或共享密钥。", admin: "提交验签与 AI 分析需要已登录的平台管理员身份。", verify: "仅验签", analyze: "验签并用 AI 分析", working: "正在验签与分析…", clear: "清空", empty: "尚无分析结果", invalid: "报文须为有效 JSON 对象，最多 64 KB、8 层与 400 个字段；请检查签名信息。", authError: "无法提交，请确认已登录且具有平台主管理员权限。报文已保留。", preview: "发送给 AI 的脱敏报文", protection: "AI 仅接收字段结构、允许的事件／状态及金额币种，不接收签名、公钥、身份信息或自由文本。", consent: "确认提交脱敏样例至 AI Gateway 分析（会消耗 AI 额度）", passed: "签名匹配", failed: "签名不匹配", unconfigured: "未配置验签凭证", invalidKey: "公钥格式无效", current: "时间戳在 5 分钟窗口内", expired: "时间戳超出 5 分钟窗口", unchecked: "未绑定时间戳，无法检查时效", invalidTime: "时间戳格式无效", gate: "样例检查不构成生产验收；来源、公钥可信性、幂等及业务金额仍须独立校验。", event: "事件识别", fields: "字段完整性（通用建议）", risks: "安全风险", suggestions: "安全处理建议", present: "存在", missing: "缺失", invalidField: "无效", payment: "支付", refund: "退款", settlement: "清算", payout: "出款", onboarding: "进件 / KYC", unknown: "未知事件", advisory: "AI 建议仅供人工复核，不作为验签结论或资金操作依据。", credits: "AI 额度不足；补充额度后再手动提交。", denied: "AI 访问受限，请由工作区管理员检查模型权限。", rate: "请求受限，请稍后再手动提交。", configured: "AI 服务配置异常；请检查项目的 AI 连接。", uncertain: "AI 分析未完成，可能已执行或计费；请先核查请求记录，勿直接重复提交。", refused: "AI 未提供分析；请人工检查样例。", contract: "AI 返回内容不完整或格式异常；验签结果仍有效，请人工复核。", request: "请求参考号", checkPreview: "检查脱敏报文", protected: "个值已隐藏",
  },
  en: {
    title: "Callback verification & event analysis", readonly: "Read-only · no business updates", sample: "Load synthetic sample", body: "Original JSON body", signature: "Signature", algorithm: "Algorithm", format: "Signing input", raw: "Raw body (UTF-8)", timed: "Timestamp + . + raw body", timestamp: "Unix timestamp (seconds)", key: "Upstream public key (SPKI PEM)", keyNote: "HMAC uses server-held UPSTREAM_CALLBACK_HMAC_SECRET. An unconfigured key never passes verification. Do not paste private or shared keys.", admin: "Verification and AI submissions require a signed-in platform administrator.", verify: "Verify only", analyze: "Verify & analyze with AI", working: "Verifying and analyzing…", clear: "Clear", empty: "No analysis yet", invalid: "Enter a valid JSON object (64 KB, 8 levels, 400 fields maximum) and valid signature information.", authError: "Submission unavailable. Check your sign-in and platform administrator access. Your input is preserved.", preview: "Redacted AI input", protection: "AI receives field structure, allowlisted events/statuses and amounts/currencies only; no signatures, keys, personal details or free text.", consent: "Submit this redacted sample to AI Gateway (uses AI credits)", passed: "Signature matches", failed: "Signature mismatch", unconfigured: "Verification key not configured", invalidKey: "Invalid public key", current: "Timestamp within 5-minute window", expired: "Timestamp outside 5-minute window", unchecked: "No signed timestamp; freshness unchecked", invalidTime: "Invalid timestamp", gate: "Sample verification is not production acceptance. Source, key trust, idempotency and business amounts require separate checks.", event: "Event classification", fields: "Field completeness (generic guidance)", risks: "Security risks", suggestions: "Safe handling suggestions", present: "Present", missing: "Missing", invalidField: "Invalid", payment: "Payment", refund: "Refund", settlement: "Settlement", payout: "Payout", onboarding: "Onboarding / KYC", unknown: "Unknown event", advisory: "AI suggestions are for human review only, never signature verdicts or authority for financial operations.", credits: "Insufficient AI credits. Add credits before a manual resubmission.", denied: "AI access restricted. A workspace administrator must check model permissions.", rate: "Rate limited. Wait before submitting manually.", configured: "AI configuration unavailable. Check the project's AI connection.", uncertain: "AI analysis did not finish and may have run or been billed. Check request logs before another submission.", refused: "AI declined analysis. Review the sample manually.", contract: "AI output is incomplete or invalid. Verification remains available for manual review.", request: "Request reference", checkPreview: "Check redacted body", protected: "values hidden",
  },
} as const;

const blank = { rawBody: "", signature: "", publicKey: "", timestamp: "", algorithm: "rsa-sha256", signingFormat: "raw-body" } as const;

export function UpstreamCallbackInspector() {
  const { lang } = useI18n();
  const c = copy[lang];
  const account = useAccountAccess();
  const inspect = useServerFn(inspectUpstreamCallback);
  const [form, setForm] = useState<Omit<CallbackInput, "language">>(blank);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CallbackResult | null>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ReturnType<typeof prepareCallback> | null>(null);
  const isAdmin = account.signedIn && account.data?.isPlatformAdmin === true;

  function update(patch: Partial<typeof form>) {
    setForm(previous => ({ ...previous, ...patch }));
    setResult(null); setPreview(null); setError(""); setConsent(false);
  }
  function showPreview() {
    try { setPreview(prepareCallback(form.rawBody)); setError(""); }
    catch { setPreview(null); setError(c.invalid); }
  }
  async function submit(analyze: boolean) {
    if (busy || !isAdmin || (analyze && !consent)) return;
    const input = callbackInputSchema.safeParse({ ...form, language: lang });
    if (!input.success) { setError(c.invalid); return; }
    try { setPreview(prepareCallback(form.rawBody)); } catch { setError(c.invalid); return; }
    setBusy(true); setError(""); setResult(null);
    try { setResult(await inspect({ data: { ...input.data, analyze } })); }
    catch { setError(c.authError); }
    finally { setBusy(false); }
  }
  const signatureLabel = result ? ({ passed: c.passed, failed: c.failed, unconfigured: c.unconfigured, "invalid-key": c.invalidKey })[result.verification.signature] : "";
  const freshnessLabel = result ? ({ current: c.current, expired: c.expired, unchecked: c.unchecked, invalid: c.invalidTime })[result.verification.freshness] : "";
  const aiError = result?.error ? result.error === "payment_required" ? c.credits : result.error === "permission_denied" ? c.denied : result.error === "rate_limited" ? c.rate : ["configuration_error", "authentication_error"].includes(result.error) ? c.configured : result.error === "refused" ? c.refused : ["incomplete", "invalid-response", "invalid_response", "request_rejected"].includes(result.error) ? c.contract : c.uncertain : "";

  return (
    <BentoCard title={c.title} action={<ShieldCheck className="size-4 text-info" />}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-info">{c.readonly}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => update({ ...callbackSample, algorithm: "rsa-sha256", signingFormat: "raw-body", timestamp: "" })}><FileJson2 className="size-4" />{c.sample}</Button>
          <Button variant="ghost" size="icon" title={c.clear} aria-label={c.clear} disabled={busy} onClick={() => update(blank)}><RotateCcw className="size-4" /></Button>
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-3">
          <label htmlFor="callback-body" className="block text-sm font-medium">{c.body}</label>
          <Textarea id="callback-body" className="min-h-80 resize-y font-mono text-xs leading-6" value={form.rawBody} disabled={busy} onChange={e => update({ rawBody: e.target.value })} spellCheck={false} maxLength={65536} />
          <Button size="sm" variant="outline" disabled={busy || !form.rawBody} onClick={showPreview}><FileJson2 className="size-4" />{c.checkPreview}</Button>
          <details className="text-xs text-muted-foreground" open={!!preview}>
            <summary className="cursor-pointer py-2">{c.preview}{preview ? ` · ${preview.protectedValues} ${c.protected}` : ""}</summary>
            {preview && <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-muted/30 p-3 font-mono text-xs">{JSON.stringify(preview.sanitized, null, 2)}</pre>}
          </details>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="mb-1.5 block text-xs font-medium">{c.algorithm}</label><Select value={form.algorithm} disabled={busy} onValueChange={value => { if (value === "hmac-sha256" || value === "rsa-sha256") update({ algorithm: value }); }}><SelectTrigger aria-label={c.algorithm}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="rsa-sha256">RSA-SHA256 · Base64</SelectItem><SelectItem value="hmac-sha256">HMAC-SHA256 · Hex</SelectItem></SelectContent></Select></div>
            <div><label className="mb-1.5 block text-xs font-medium">{c.format}</label><Select value={form.signingFormat} disabled={busy} onValueChange={value => { if (value === "raw-body" || value === "timestamp-body") update({ signingFormat: value }); }}><SelectTrigger aria-label={c.format}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="raw-body">{c.raw}</SelectItem><SelectItem value="timestamp-body">{c.timed}</SelectItem></SelectContent></Select></div>
          </div>
          {form.signingFormat === "timestamp-body" && <div><label htmlFor="callback-time" className="mb-1.5 block text-xs font-medium">{c.timestamp}</label><Input id="callback-time" value={form.timestamp} disabled={busy} onChange={e => update({ timestamp: e.target.value })} inputMode="numeric" /></div>}
          <div><label htmlFor="callback-signature" className="mb-1.5 block text-xs font-medium">{c.signature}</label><Textarea id="callback-signature" className="min-h-20 font-mono text-xs" value={form.signature} disabled={busy} onChange={e => update({ signature: e.target.value })} spellCheck={false} maxLength={2048} /></div>
          {form.algorithm === "rsa-sha256" && <div><label htmlFor="callback-public-key" className="mb-1.5 block text-xs font-medium">{c.key}</label><Textarea id="callback-public-key" className="min-h-28 font-mono text-xs" value={form.publicKey} disabled={busy} onChange={e => update({ publicKey: e.target.value })} spellCheck={false} maxLength={8192} /></div>}
          <p className="text-xs leading-5 text-muted-foreground">{c.keyNote}</p>
        </div>
      </div>
      <div className="mt-5 space-y-3 border-t border-border pt-5">
        <p className="text-xs leading-5 text-muted-foreground">{c.protection}</p>
        {!isAdmin && <p role="status" className="text-sm text-info">{c.admin}</p>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={consent} disabled={busy || !isAdmin} onChange={e => setConsent(e.target.checked)} className="size-4 accent-primary" />{c.consent}</label>
        <div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy || !isAdmin || !form.rawBody} onClick={() => void submit(false)}><ShieldCheck className="size-4" />{c.verify}</Button><Button disabled={busy || !isAdmin || !consent || !form.rawBody} onClick={() => void submit(true)}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}{busy ? c.working : c.analyze}</Button></div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      {result && <div aria-live="polite" className="mt-6 space-y-5 border-t border-border pt-5">
        <div className="flex flex-wrap gap-3 text-sm font-medium"><span className={result.verification.signature === "passed" ? "text-success" : "text-destructive"}>{signatureLabel}</span><span className="text-muted-foreground">{freshnessLabel}</span></div>
        <p className="text-xs leading-5 text-muted-foreground">{c.gate}</p>
        {aiError && <p role="alert" className="text-sm text-destructive">{aiError}{result.requestId && <span className="mt-1 block break-all font-mono text-xs">{c.request}: {result.requestId}</span>}</p>}
        {result.analysis && <>
          <div><h3 className="text-base font-semibold">{c.event} · {c[result.analysis.eventType]}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{result.analysis.summary}</p></div>
          <div><h3 className="mb-2 text-sm font-semibold">{c.fields}</h3><div className="overflow-x-auto"><table className="w-full text-left text-sm"><tbody>{result.analysis.fields.map((field, i) => <tr key={`${field.name}-${i}`} className="border-b border-border/60"><td className="py-3 pr-4 font-mono text-xs">{field.name}</td><td className={field.state === "present" ? "whitespace-nowrap pr-4 text-success" : "whitespace-nowrap pr-4 text-destructive"}>{field.state === "invalid" ? c.invalidField : c[field.state]}</td><td className="py-3 text-muted-foreground">{field.note}</td></tr>)}</tbody></table></div></div>
          <div className="grid gap-5 xl:grid-cols-2">{[{ title: c.risks, items: result.analysis.risks }, { title: c.suggestions, items: result.analysis.suggestions }].map(section => <div key={section.title}><h3 className="mb-2 text-sm font-semibold">{section.title}</h3><ul className="space-y-2 pl-4 text-sm leading-6 text-muted-foreground list-disc">{section.items.map((item, i) => <li key={i}>{item}</li>)}</ul></div>)}</div>
          <p className="text-xs text-info">{c.advisory}</p>
        </>}
      </div>}
    </BentoCard>
  );
}