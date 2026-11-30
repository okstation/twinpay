import { Link } from "@tanstack/react-router";
import { UserPlus } from "lucide-react";
import { useI18n, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const langs: { id: Lang; label: string }[] = [
  { id: "zh-Hans", label: "简体中文" },
  { id: "en", label: "English" },
];

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" className="fill-primary" />
        <path d="M11 9v14h10" fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary-foreground" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight text-foreground">
        LionPay <span className="text-muted-foreground font-medium">Split</span>
      </span>
    </div>
  );
}

export function TopNav({ merchantName, uen }: { merchantName: string; uen: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-4 px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <Link to="/register" className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-soft hover:bg-muted sm:inline-flex">
            <UserPlus className="size-3.5" />{t("registerEntry")}
          </Link>
          <div role="group" aria-label="Language" className="flex rounded-full border border-border bg-card p-0.5 shadow-soft">
            {langs.map((l) => (
              <button
                key={l.id}
                onClick={() => setLang(l.id)}
                aria-pressed={lang === l.id}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  lang === l.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
          <div className="hidden items-center gap-2.5 rounded-full border border-border bg-card py-1 pl-1 pr-3.5 shadow-soft sm:flex">
            <span className="grid size-7 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">MS</span>
            <span className="text-xs font-medium text-foreground">{merchantName}</span>
            <span className="text-xs text-muted-foreground tabular-nums">| UEN: {uen}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
