import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Building2, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { Logo } from "./TopNav";
import { RegistrationAccess, useApplicationSession } from "./RegistrationAccess";
import waterfront from "@/assets/singapore-waterfront.jpg";
import { cn } from "@/lib/utils";
import { DEVELOPMENT_MODE } from "@/lib/development-mode";

export function WelcomePage() {
  const { lang, setLang, t } = useI18n();
  const english = lang === "en";
  const [view, setView] = useState<"merchant" | "agent">("merchant");
  const session = useApplicationSession();
  return <div className="min-h-screen bg-background">
    <header className="flex h-20 items-center justify-between gap-3 px-5 sm:px-10">
      <Logo />
      <div className="flex items-center gap-1" aria-label="Language">{(["zh-Hans", "en"] as const).map(l => <Button key={l} size="sm" variant="ghost" aria-pressed={lang === l} onClick={() => setLang(l)} className={cn("text-xs", lang !== l && "text-muted-foreground")}>{l === "en" ? "English" : "简体中文"}</Button>)}</div>
    </header>
    <section className="relative h-64 overflow-hidden border-y border-border sm:h-80">
      <img src={waterfront} width={1536} height={1024} alt={english ? "Singapore Marina Bay waterfront" : "新加坡滨海湾"} className="absolute inset-0 size-full object-cover object-[center_65%]" />
      <div className="relative mx-auto max-w-5xl px-6 pt-7 sm:pt-10">
        <p className="mb-2 text-xs font-semibold text-foreground">SINGAPORE · LIONPAY</p>
        <h1 className="text-4xl font-semibold text-foreground sm:text-5xl">LionPay Split</h1>
        <p className="mt-3 max-w-sm text-sm text-foreground">{english ? "Payment acceptance. Clear settlement." : "收款有序，结算清晰。"}</p>
      </div>
    </section>
    <main className="mx-auto w-full max-w-md px-6 pb-10 pt-8 sm:pt-10">
      <div className="mb-7 grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1" role="group" aria-label={english ? "Account type" : "账户类型"}>
        <Button variant="ghost" aria-pressed={view === "merchant"} onClick={() => setView("merchant")} className={cn("h-10", view === "merchant" && "bg-card shadow-soft")}><Building2 className="size-4" />{english ? "Merchant" : DEVELOPMENT_MODE ? "商户端" : "商户登录"}</Button>
        <Button variant="ghost" aria-pressed={view === "agent"} onClick={() => setView("agent")} className={cn("h-10", view === "agent" && "bg-card shadow-soft")}><ShieldCheck className="size-4" />{english ? "Platform" : DEVELOPMENT_MODE ? "平台端" : "平台登录"}</Button>
      </div>
      <h2 className="text-2xl font-semibold">{english ? "Welcome back" : "欢迎回来"}</h2>
      <p className="mb-6 mt-2 text-sm text-muted-foreground">{DEVELOPMENT_MODE ? (english ? "Development demo" : "开发演示") : view === "agent" ? (english ? "Sign in to your platform management account." : "登录您的平台管理账户") : (english ? "Sign in with your merchant management email." : "使用您的商户管理邮箱登录")}</p>
      {DEVELOPMENT_MODE || session.data ? <Button asChild className="h-12 w-full"><Link to="/" search={{ view, demo: true }}>{english ? "Enter workspace" : "进入工作台"}<ArrowRight /></Link></Button> : <RegistrationAccess key={view} welcome accountType={view} />}
      {view === "merchant" && <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-5"><span className="text-sm text-muted-foreground">{english ? "New to LionPay?" : "还没有商户账户？"}</span><Button asChild variant="ghost" size="sm"><Link to="/register"><UserPlus className="size-4" />{t("registerEntry")}<ArrowRight className="size-4" /></Link></Button></div>}
      <div className="mt-7 text-center"><Button variant="link" size="sm" className="text-xs text-muted-foreground" asChild><Link to="/" search={{ demo: true, ...(view === "agent" ? { view: "agent" as const } : {}) }}>{english ? "Explore the demo" : "查看演示"}<ArrowRight className="size-3.5" /></Link></Button></div>
    </main>
    <footer className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-6 text-[11px] text-muted-foreground"><span>© LionPay Split</span><span className="flex items-center gap-1.5"><ShieldCheck className="size-3.5" />{t("custodyNote")}</span></footer>
  </div>;
}