import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Logo } from "@/components/app/TopNav";
import { ApplicationForm } from "@/components/app/ApplicationForm";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Register as a merchant — LionPay Split" },
      { name: "description", content: "Apply for Singapore payment acceptance with your ACRA UEN and settlement bank." },
      { property: "og:title", content: "Register as a merchant — LionPay Split" },
      { property: "og:description", content: "Apply for Singapore payment acceptance with your ACRA UEN and settlement bank." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { t, lang, setLang } = useI18n();
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between px-6 py-4">
        <Link to="/login" className="flex items-center gap-2 font-semibold text-foreground">
          <Logo />
        </Link>
        <div className="flex rounded-full border border-border bg-card p-0.5 text-xs">
          {(["zh-Hans", "en"] as const).map((l) => (
            <Button variant="ghost" size="sm" key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
              className={lang === l ? "rounded-full bg-primary px-3 py-1 text-primary-foreground" : "px-3 py-1 text-muted-foreground"}>{l === "en" ? "English" : "简体中文"}</Button>
          ))}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 pb-16 pt-6">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />{lang === "en" ? "Back to sign in" : "返回登录页"}</Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground">{t("registerTitle")}</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">{t("registerSub")}</p>
        <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground"><ShieldCheck className="size-3.5" />{t("custodyNote")}</p>
        <div className="mt-6"><ApplicationForm /></div>
      </main>
    </div>
  );
}
