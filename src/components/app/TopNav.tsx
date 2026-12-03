import { Link, getRouteApi } from "@tanstack/react-router";
import { LogOut, ShieldCheck, LogIn, Menu } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useAccountAccess } from "@/lib/account-queries";
import { accountCopy } from "@/lib/account-copy";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DEVELOPMENT_MODE } from "@/lib/development-mode";
import logoAsset from "@/assets/twinpay-logo.png.asset.json";

const langs: { id: Lang; label: string }[] = [
  { id: "zh-Hans", label: "简体中文" },
  { id: "en", label: "English" },
];

export function Logo() {
  return (
    <img
      src={logoAsset.url}
      width={1129}
      height={263}
      alt="TwinPay"
      className="self-end mb-0.5 h-[30px] w-auto mix-blend-multiply md:h-[36.8px]"
    />
  );
}

export function TopNav({ view = "merchant", onMenu }: { view?: "merchant" | "agent"; onMenu?: () => void }) {
  const { lang, setLang } = useI18n();
  const account = useAccountAccess();
  const c = accountCopy[lang];
  const navigate = getRouteApi("/").useNavigate();
  const qc = useQueryClient();
  const signOut = async () => {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/login", replace: true });
  };
  return (
    <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top)] md:px-8">
        <div className="flex min-w-0 items-center gap-1">{onMenu && <Button variant="ghost" size="icon" className="md:hidden" aria-label={lang === "en" ? "Open menu" : "打开菜单"} onClick={onMenu}><Menu /></Button>}<Logo /></div>
        <div className="flex items-center gap-3">
          <div role="group" aria-label="Language" className="flex rounded-full border border-border bg-card p-0.5 shadow-soft">
            {langs.map((l) => (
              <Button variant="ghost" size="sm"
                key={l.id}
                onClick={() => setLang(l.id)}
                aria-pressed={lang === l.id}
                className={cn(
                  "rounded-full px-2 py-1 text-xs font-medium transition-colors sm:px-3",
                  lang === l.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {l.label}
              </Button>
            ))}
          </div>
          {view === "agent" ? <div className="flex items-center gap-2"><span className="hidden items-center gap-2 text-xs font-medium text-muted-foreground sm:flex"><ShieldCheck className="size-4" />{lang === "en" ? "Platform console" : "平台管理后台"}</span>{!DEVELOPMENT_MODE && (account.signedIn ? <Button variant="ghost" size="icon" aria-label={c.signOut} title={c.signOut} onClick={() => void signOut()}><LogOut /></Button> : <Button variant="outline" size="sm" asChild><Link to="/login"><LogIn />{lang === "en" ? "Sign in" : "登录"}</Link></Button>)}</div> : null}
        </div>
      </div>
    </header>
  );
}
