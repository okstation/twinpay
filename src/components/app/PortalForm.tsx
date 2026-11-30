import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Loader2, Mail, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { submitPortalIntake } from "@/lib/auth-portal.functions";
import { portalIntakeSchema, portalPasswordSchema, RESEND_SECONDS, validResetPasswords } from "@/lib/auth-portal";
import { useI18n } from "@/lib/i18n";
import logoAsset from "@/assets/twinpay-logo.png.asset.json";
import { cn } from "@/lib/utils";
import { motion, useReducedMotion } from "motion/react";

export type PortalMode = "login" | "register" | "forgot" | "reset";
const DRAFT_KEY = "twinpay-intake-draft";

export function PortalForm({ initialMode = "login" }: { initialMode?: PortalMode }) {
  const { lang } = useI18n();
  const reduced = useReducedMotion();
  const en = lang === "en";
  const copy = (zh: string, english: string) => en ? english : zh;
  const [mode, setMode] = useState<PortalMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState("");
  const [region, setRegion] = useState<"SG" | "MY" | "CN">("SG");
  const [prefix, setPrefix] = useState("+65");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reference, setReference] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [registrationStarted, setRegistrationStarted] = useState(false);
  const submitIntake = useServerFn(submitPortalIntake);
  const navigate = useNavigate();
  const qc = useQueryClient();

  useEffect(() => {
    if (initialMode === "register") {
      try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        if (raw) {
          const draft = JSON.parse(raw) as Record<string, unknown>;
          if (typeof draft["email"] === "string") setEmail(draft["email"]);
          if (typeof draft["name"] === "string") setName(draft["name"]);
          if (typeof draft["phone"] === "string") setPhone(draft["phone"]);
          if (typeof draft["prefix"] === "string") setPrefix(draft["prefix"]);
          if (["SG", "MY", "CN"].includes(String(draft["region"]))) setRegion(draft["region"] as "SG" | "MY" | "CN");
          setSent(true);
        }
      } catch { sessionStorage.removeItem(DRAFT_KEY); }
    }
    if (initialMode === "reset") {
      const recovery = window.location.hash.includes("type=recovery") || sessionStorage.getItem("twinpay-recovery") === "true";
      void supabase.auth.getUser().then(({ data }) => {
        if (recovery && data.user) setRecoveryReady(true);
        else setError(copy("重置链接已失效，请重新发送验证邮件。", "This reset link has expired. Request a new email."));
      });
    }
  }, [initialMode]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => setCountdown(value => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  function switchMode(next: PortalMode) {
    setMode(next); setSent(false); setError(""); setNotice(""); setPassword(""); setConfirmation(""); setCode("");
  }
  async function saveApplication() {
    const data = portalIntakeSchema.parse({ name, region, phone: prefix + phone.replace(/[\s-]/g, "") });
    const result = await submitIntake({ data });
    setReference(result);
    sessionStorage.removeItem(DRAFT_KEY);
    window.__lovableEvents?.track?.("project.registration_submitted", { result: "success", document_count: 0 });
    window.__lovableEvents?.track?.("project.registration_completed", { method: "email" });
    await qc.invalidateQueries({ queryKey: ["private-applications"] });
    await qc.invalidateQueries({ queryKey: ["account-access"] });
  }
  async function sendRecovery() {
    const result = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reset-password` });
    if (result.error) throw result.error;
    setSent(true); setCountdown(RESEND_SECONDS);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError(""); setNotice("");
    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (mode === "login") {
        window.__lovableEvents?.track?.("project.login_attempt", { account_type: "merchant", method: "email_password" });
        const result = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
        if (result.error) throw result.error;
        setPassword("");
        await qc.invalidateQueries({ queryKey: ["application-session"] });
        await navigate({ to: "/", search: {} });
      } else if (mode === "register") {
        portalIntakeSchema.parse({ name, region, phone: prefix + phone.replace(/[\s-]/g, "") });
        const userResult = await supabase.auth.getUser();
        if (userResult.data.user?.email?.toLowerCase() === normalizedEmail && userResult.data.user.email_confirmed_at) {
          await saveApplication();
        } else if (sent) {
          const result = await supabase.auth.verifyOtp({ email: normalizedEmail, token: code, type: "signup" });
          if (result.error) throw result.error;
          await saveApplication();
        } else {
          portalPasswordSchema.parse(password);
          sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ email: normalizedEmail, name, region, prefix, phone }));
          const result = await supabase.auth.signUp({ email: normalizedEmail, password, options: { emailRedirectTo: `${window.location.origin}/login?mode=register` } });
          if (result.error) throw result.error;
          setPassword("");
          if (result.data.session) await saveApplication();
          else { setSent(true); setCountdown(RESEND_SECONDS); }
        }
      } else if (mode === "forgot" && !sent) {
        await sendRecovery();
      } else {
        if (!validResetPasswords(password, confirmation)) throw new Error("password mismatch");
        if (mode === "forgot") {
          const verified = await supabase.auth.verifyOtp({ email: normalizedEmail, token: code, type: "recovery" });
          if (verified.error) throw verified.error;
        } else if (!recoveryReady) throw new Error("invalid recovery");
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        const signedOut = await supabase.auth.signOut();
        if (signedOut.error) throw signedOut.error;
        sessionStorage.removeItem("twinpay-recovery");
        setPassword(""); setConfirmation(""); setCode("");
        if (mode === "reset") await navigate({ to: "/login", search: { reset: true }, replace: true });
        else { switchMode("login"); setNotice(copy("密码已重置，请使用新密码登录。", "Password reset. Sign in with your new password.")); }
      }
    } catch {
      setError(mode === "login" ? copy("邮箱或密码不正确，或邮箱尚未验证。请检查后重试。", "Check your email and password, and confirm your email first.") : mode === "register" ? copy("申请未提交，请检查资料、密码或验证码；已有账号请先登录。", "Check your details, password or verification code. Existing users should sign in first.") : copy("操作未完成，请检查验证码及密码是否一致；密码至少 8 位。", "Check your code and matching passwords (at least 8 characters)."));
    } finally { setPending(false); }
  }
  async function resend() {
    if (countdown || pending) return;
    setPending(true); setError("");
    try {
      if (mode === "register") {
        const result = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase(), options: { emailRedirectTo: `${window.location.origin}/login?mode=register` } });
        if (result.error) throw result.error;
        setCountdown(RESEND_SECONDS);
      } else await sendRecovery();
    } catch { setError(copy("邮件发送失败，请稍后重试。", "Unable to send email. Try again later.")); }
    finally { setPending(false); }
  }
  const passwordField = (id: string, label: string, confirm = false) => <div className="space-y-2">
    <div className="flex items-center justify-between"><Label htmlFor={id} className="text-[13px] font-medium">{label}</Label>{mode === "login" && <Button variant="link" type="button" className="h-auto p-0 text-xs text-auth-primary" onClick={() => switchMode("forgot")}>{copy("忘记密码？", "Forgot password?")}</Button>}</div>
    <div className="relative"><Input id={id} type={visible ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "login" ? 1 : 8} maxLength={128} value={confirm ? confirmation : password} onChange={event => confirm ? setConfirmation(event.target.value) : setPassword(event.target.value)} placeholder={copy("请输入密码", "Enter your password")} className="h-11 rounded-lg border-border bg-auth-canvas/40 pr-11 text-[13px] shadow-none focus-visible:ring-auth-primary/30" disabled={pending} /><Button variant="ghost" size="icon" type="button" className="absolute right-1 top-1 h-9 w-9 text-muted-foreground" aria-label={visible ? copy("隐藏密码", "Hide password") : copy("显示密码", "Show password")} title={visible ? copy("隐藏密码", "Hide password") : copy("显示密码", "Show password")} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff /> : <Eye />}</Button></div>
  </div>;
  return <motion.section layout={!reduced} transition={{ duration: reduced ? 0 : 0.25 }} className="w-full max-w-[400px] rounded-2xl bg-card p-9 shadow-auth-card" aria-label={copy("账户登录与入驻", "Account access")}>
    <img src={logoAsset.url} width={1129} height={263} alt="TwinPay" className="mx-auto mb-8 h-8 w-auto mix-blend-multiply" />
    {reference ? <div className="text-center" role="status"><span className="mx-auto flex size-12 items-center justify-center rounded-full bg-auth-mint/10 text-success"><Check /></span><h2 className="mt-5 text-xl font-semibold">{copy("申请已提交", "Application received")}</h2><p className="mt-3 text-xs text-muted-foreground">{copy("申请参考号", "Reference")}</p><p className="mt-2 font-mono text-sm">{reference}</p><p className="mt-5 text-sm leading-7 text-muted-foreground">{copy("预计 1 个工作日内完成上游通道分配。", "Channel allocation is expected within one business day.")}</p><Button variant="financial" className="mt-7 h-11 w-full" onClick={() => { setReference(""); switchMode("login"); }}>{copy("返回登录页", "Back to sign in")}</Button></div> : <>
      <h2 className="text-center text-xl font-semibold">{copy(mode === "login" ? "欢迎回来" : mode === "register" ? "申请商户入驻" : "找回登录密码", mode === "login" ? "Welcome back" : mode === "register" ? "Join TwinPay" : "Reset your password")}</h2>
      <p className="mb-7 mt-2 text-center text-xs text-muted-foreground">{copy(mode === "login" ? "登录您的 TwinPay 工作台" : mode === "register" ? "开启您的新马跨境业务" : "安全验证，让账户回到您手中", mode === "login" ? "Sign in to your TwinPay workspace" : mode === "register" ? "Bring your business across borders" : "Secure access to your account")}</p>
      <form onSubmit={event => void submit(event)} className="space-y-5">
        {mode === "register" && <><div className="space-y-2"><Label htmlFor="portal-company">{copy("公司名称", "Company name")}</Label><Input id="portal-company" required minLength={2} maxLength={200} value={name} onChange={event => setName(event.target.value)} placeholder="Merlion Coffee Pte. Ltd." className="h-11 rounded-lg border-border shadow-none" disabled={pending || sent} /></div><div className="space-y-2"><Label>{copy("主体地区", "Registration region")}</Label><div className="grid grid-cols-3 gap-1 rounded-lg bg-auth-canvas p-1" role="group" aria-label={copy("主体地区", "Registration region")}>{(["SG", "MY", "CN"] as const).map(item => <Button key={item} variant="ghost" type="button" disabled={pending || sent} aria-pressed={region === item} onClick={() => { setRegion(item); setPrefix(item === "SG" ? "+65" : item === "MY" ? "+60" : "+86"); }} className={cn("h-9 rounded-md px-0 text-xs", region === item && "bg-card text-auth-primary shadow-sm")}>{item === "SG" ? copy("新加坡 SG", "Singapore") : item === "MY" ? copy("马来西亚 MY", "Malaysia") : copy("中国 CN", "China")}</Button>)}</div></div></>}
        {mode !== "reset" && <div className="space-y-2"><Label htmlFor="portal-email" className="text-[13px] font-medium">{copy("企业邮箱", "Business email")}</Label><Input id="portal-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => { setEmail(event.target.value); if (mode === "register" && !registrationStarted) { setRegistrationStarted(true); window.__lovableEvents?.track?.("project.registration_started", { method: "email" }); } }} placeholder="name@company.com" className="h-11 rounded-lg border-border bg-auth-canvas/40 text-[13px] shadow-none focus-visible:ring-auth-primary/30" disabled={pending || sent} /></div>}
        {mode === "register" && <div className="space-y-2"><Label htmlFor="portal-phone">{copy("联系手机号", "Contact phone")}</Label><div className="flex gap-2"><Select value={prefix} onValueChange={setPrefix} disabled={pending || sent}><SelectTrigger className="h-11 w-[86px] shrink-0 rounded-lg border-border shadow-none" aria-label={copy("国际区号", "Country code")}><SelectValue /></SelectTrigger><SelectContent>{["+65", "+60", "+86", "+852"].map(value => <SelectItem value={value} key={value}>{value}</SelectItem>)}</SelectContent></Select><Input id="portal-phone" type="tel" required autoComplete="tel-national" maxLength={14} value={phone} onChange={event => setPhone(event.target.value)} placeholder="91234567" className="h-11 min-w-0 rounded-lg border-border shadow-none" disabled={pending || sent} /></div></div>}
        {mode === "login" && passwordField("portal-password", copy("登录密码", "Password"))}
        {mode === "register" && !sent && passwordField("portal-password", copy("设置登录密码", "Set password"))}
        {sent && <><p className="flex gap-2 rounded-lg bg-auth-primary/5 p-3 text-xs leading-6 text-muted-foreground"><Mail className="mt-1 size-4 shrink-0 text-auth-primary" />{copy("请查收验证邮件。可输入邮件中的验证码，或点击安全链接继续；未收到请检查垃圾邮件。", "Check your inbox for a verification code or secure link. Check spam if needed.")}</p><div className="space-y-2"><Label htmlFor="portal-code">{copy("安全验证码", "Verification code")}</Label><Input id="portal-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" maxLength={8} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} placeholder="000000" className="h-11 rounded-lg border-border font-mono shadow-none" disabled={pending} /><Button variant="link" type="button" disabled={countdown > 0 || pending} onClick={() => void resend()} className="h-auto p-0 text-xs text-auth-primary">{countdown > 0 ? `${countdown}s ${copy("后可重新发送", "until resend")}` : copy("重新发送验证码", "Resend code")}</Button></div></>}
        {(mode === "reset" || (mode === "forgot" && sent)) && <>{passwordField("portal-new-password", copy("新密码", "New password"))}{passwordField("portal-confirm-password", copy("确认新密码", "Confirm password"), true)}</>}
        {error && <p role="alert" className="text-xs leading-6 text-destructive">{error}</p>}
        {notice && <p role="status" className="text-xs leading-6 text-success">{notice}</p>}
        <Button variant="financial" type="submit" className="h-11 w-full font-medium" disabled={pending || (mode === "reset" && !recoveryReady)}>{pending && <Loader2 className="animate-spin" />}{copy(mode === "login" ? "登录" : mode === "register" ? sent ? "验证邮箱并提交申请" : "提交入驻申请" : mode === "forgot" && !sent ? "发送安全验证码" : "重置密码", mode === "login" ? "Sign in" : mode === "register" ? sent ? "Verify & submit" : "Submit application" : mode === "forgot" && !sent ? "Send verification email" : "Reset password")}{!pending && mode === "login" && <ArrowRight />}</Button>
      </form>
      {mode === "login" ? <p className="mt-6 flex items-center justify-center gap-1 whitespace-nowrap text-xs text-muted-foreground">{copy("还没有商户账号？", "New to TwinPay?")}<Button variant="link" className="h-auto p-0 text-xs text-auth-primary" onClick={() => switchMode("register")}>{copy("申请入驻", "Apply now")}</Button></p> : <Button variant="ghost" className="mt-5 h-8 w-full text-xs text-muted-foreground" onClick={() => { if (mode === "reset") void navigate({ to: "/login" }); else switchMode("login"); }}><ArrowLeft />{copy("返回登录", "Back to sign in")}</Button>}
      <div className="mt-7 flex items-center justify-center gap-1.5 border-t border-border/60 pt-5 text-[11px] text-muted-foreground"><ShieldCheck className="size-3" />{copy("资金由持牌上游机构托管清算", "Funds cleared by licensed partners")}</div>
    </>}
  </motion.section>;
}
