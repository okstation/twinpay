import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDownUp, ArrowRight, Building2, Check, ChevronDown, Globe2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useI18n } from "@/lib/i18n";
import { PortalForm, type PortalMode } from "./PortalForm";

function RateLine({ currency, rate, mint = false }: { currency: string; rate: string; mint?: boolean }) {
  return <div className="flex items-center justify-between gap-5 py-4"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-auth-canvas text-sm">{currency === "SGD" ? "🇸🇬" : "🇲🇾"}</span><div><p className="text-xs font-medium">{currency} <span className="mx-1 text-muted-foreground">↔</span> USD</p><p className="mt-1 font-mono text-xl font-semibold tabular-nums">{rate}</p></div></div><svg viewBox="0 0 100 36" className={mint ? "h-9 w-[100px] text-auth-mint" : "h-9 w-[100px] text-auth-sky"} aria-hidden="true"><path d={mint ? "M1 28 C9 28 10 22 18 24 S29 28 36 21 S48 26 55 17 S68 22 75 14 S89 17 99 8" : "M1 26 C8 27 11 19 18 21 S28 25 35 17 S46 22 54 14 S66 18 74 10 S87 14 99 5"} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></div>;
}

export function WelcomePage({ initialMode = "login", resetNotice = false }: { initialMode?: PortalMode; resetNotice?: boolean }) {
  const { lang, setLang } = useI18n();
  const en = lang === "en";
  const copy = (zh: string, english: string) => en ? english : zh;
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const [demoOpen, setDemoOpen] = useState(false);
  return <div className="auth-portal relative min-h-screen bg-auth-canvas text-foreground">
    <div className="absolute right-3 top-[calc(0.75rem_+_env(safe-area-inset-top))] z-10 md:right-10 md:top-8"><Button variant="ghost" size="sm" className="gap-2 text-xs text-muted-foreground" onClick={() => setLang(en ? "zh-Hans" : "en")}><Globe2 className="size-3.5" />{en ? "简体中文" : "English"}</Button></div>
    <main className="mx-auto grid min-h-screen max-w-[1160px] grid-cols-1 items-center gap-8 px-5 pb-28 pt-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
      <section className="min-w-0 text-center lg:col-span-7 lg:pr-5 lg:text-left" aria-label={copy("TwinPay 品牌欢迎", "Welcome to TwinPay")}>
        <div className="mb-4 flex items-center justify-center gap-2.5 lg:mb-8 lg:justify-start text-[13px] font-medium text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-auth-primary" />{copy("TwinPay · 跨境金融", "TwinPay · Cross-border finance")}</div>
        <h1 className="text-[26px] font-semibold lg:text-4xl leading-[1.45]">{en ? <>Cross-border payments.<br />Real-time settlement.</> : <>新马双城跨境收单<br />与实时分账</>}</h1>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] lg:mt-5 lg:justify-start lg:gap-5 lg:text-[13px] text-muted-foreground">{(en ? ["T+0 settlement", "Multi-currency", "Licensed partners"] : ["\nT+1 极速分账", "多币种直结", "持牌通道托管"]).map(item => <span key={item} className="flex items-center gap-1.5 whitespace-nowrap"><span className="text-auth-primary">•</span>{item}</span>)}</div>
        <div className="relative mt-12 hidden h-[340px] lg:block" aria-label={copy("多币种汇兑展示", "Multi-currency exchange")}>
          <div className="pointer-events-none absolute -left-10 top-2 h-[310px] w-[580px] overflow-hidden" aria-hidden="true"><div className="auth-ribbon left-0 top-0" /><div className="auth-ribbon auth-ribbon-mint" /></div>
          <div className="auth-float absolute left-3 top-3 flex items-center gap-2.5 rounded-2xl border border-border/70 bg-card/80 px-4 py-3 shadow-sm backdrop-blur-md"><span className="relative flex size-6 items-center justify-center rounded-full bg-auth-primary/10"><ArrowDownUp className="size-3.5 text-auth-primary" /></span><span className="text-xs font-medium">{copy("实时分账中...", "Settling in real time...")}</span><span className="ml-1 size-1.5 rounded-full bg-auth-mint" /></div>
          <div className="absolute left-[65px] top-[76px] w-[330px] rounded-2xl border border-border/70 bg-card/85 px-6 pb-2 pt-5 shadow-auth-card backdrop-blur-md"><div className="flex items-center justify-between"><p className="text-[13px] font-semibold">{copy("多币种实时锁汇", "Multi-currency FX")}</p><ArrowDownUp className="size-3.5 text-muted-foreground" /></div><p className="mt-2 text-[10px] text-muted-foreground">{copy("USD 双向报价 · 演示", "USD indicative quotes · Demo")}</p><div className="mt-1 divide-y divide-border/60"><RateLine currency="SGD" rate="0.7420" /><RateLine currency="MYR" rate="0.2265" mint /></div></div>
          <div className="auth-float auth-float-delay absolute bottom-1 right-8 flex items-center gap-2 rounded-2xl border border-border/70 bg-card/80 px-4 py-3 shadow-sm backdrop-blur-md"><span className="flex size-6 items-center justify-center rounded-full bg-auth-mint/10 text-success"><Check className="size-3.5" /></span><span className="text-xs font-medium">{copy("持牌合规", "Licensed & compliant")}</span></div>
        </div>
        <p className="mt-10 hidden text-[11px] text-muted-foreground lg:block">TwinPay © 2026</p>
      </section>
      <div className="flex flex-col items-center lg:col-span-5">
        {resetNotice && <p role="status" className="mb-5 text-xs text-success">{copy("密码已重置，请使用新密码登录。", "Password reset. Sign in with your new password.")}</p>}
        <AnimatePresence mode="wait"><motion.div key={initialMode} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.25 }} className="w-full max-w-[400px]"><PortalForm initialMode={initialMode} /></motion.div></AnimatePresence>
        <p className="mt-5 text-[10px] text-muted-foreground/70">Powered by Noi Lab</p>
      </div>
    </main>
    <div className="fixed bottom-[calc(1rem_+_env(safe-area-inset-bottom))] right-3 md:bottom-8 md:right-10"><Popover open={demoOpen} onOpenChange={setDemoOpen}><PopoverTrigger asChild><Button variant="ghost" size="sm" className="gap-2 text-xs text-muted-foreground">{copy("演示模式", "Demo mode")}<ChevronDown className="size-3" /></Button></PopoverTrigger><PopoverContent align="end" side="top" className="w-[225px] rounded-2xl border-border p-2 shadow-auth-card"><Button variant="ghost" className="h-11 w-full justify-start text-xs" onClick={() => { setDemoOpen(false); void navigate({ to: "/", search: { demo: true } }); }}><Building2 className="text-auth-primary" />{copy("体验新加坡商户端", "Singapore merchant")}<ArrowRight className="ml-auto" /></Button><Button variant="ghost" className="h-11 w-full justify-start text-xs" onClick={() => { setDemoOpen(false); void navigate({ to: "/", search: { demo: true, view: "agent" } }); }}><ShieldCheck className="text-auth-mint" />{copy("体验代理商后端", "Agent console")}<ArrowRight className="ml-auto" /></Button></PopoverContent></Popover></div>
  </div>;
}
