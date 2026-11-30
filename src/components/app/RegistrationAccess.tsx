import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Mail, Loader2, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";
export function useApplicationSession() {
  return useQuery({ queryKey: ["application-session"], queryFn: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data: { session } } = await supabase.auth.getSession();
    return session?.user.id === user.id ? session : null;
  }, staleTime: Infinity });
}
export function RegistrationAccess({ welcome = false, accountType = "merchant" }: { welcome?: boolean; accountType?: "merchant" | "agent" }) {
  const { t, lang } = useI18n();
  const english = lang === "en";
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    if (welcome) window.__lovableEvents?.track?.("project.login_attempt", { account_type: accountType, method: "email_link" });
    try {
      const result = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: {
        shouldCreateUser: !welcome,
        emailRedirectTo: `${window.location.origin}${welcome ? "/login" : "/register"}`,
      } });
      if (result.error) throw result.error;
      setSent(true);
    } catch {
      setError(english ? "Unable to send the email. Check your address and try again later." : "邮件发送失败，请检查邮箱地址后稍候重试。");
      toast.error(t("signInFailed"));
    } finally { setPending(false); }
  };
  return <div className={welcome ? "grid gap-3" : "border-b border-border pb-5"}>
    {!welcome && <p className="mb-4 text-sm text-muted-foreground">{english ? "Verify your management email to begin your merchant application." : "验证主管理邮箱后，填写商户开户资料。"}</p>}
    {sent ? <div className="space-y-4" role="status">
      <Mail className="size-6 text-primary" />
      <p className="text-sm font-medium">{english ? "Check your inbox" : "请查收验证邮件"}</p>
      <p className="break-all text-sm text-muted-foreground">{email.trim()}</p>
      <p className="text-xs text-muted-foreground">{english ? "Open the secure link in your email to continue. Check spam if it has not arrived." : "点击邮件中的安全链接继续；未收到时请检查垃圾邮件。"}</p>
      <Button type="button" variant="ghost" onClick={() => setSent(false)}><ArrowLeft className="size-4" />{english ? "Change email or retry" : "更换邮箱或重试"}</Button>
    </div> : <form onSubmit={event => void login(event)} className="grid gap-3">
      <Label htmlFor={welcome ? "login-email" : "registration-email"}>{english ? "Management email" : "主管理邮箱"}</Label>
      <Input id={welcome ? "login-email" : "registration-email"} type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} placeholder="name@company.com" disabled={pending} className="h-12" />
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <Button type="submit" className="h-12 w-full" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <Mail />}{english ? (welcome ? "Send sign-in link" : "Verify email and register") : (welcome ? "发送登录链接" : "验证邮箱并注册")}</Button>
    </form>}
  </div>;
}
