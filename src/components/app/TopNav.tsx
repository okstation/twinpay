import { Link, getRouteApi } from "@tanstack/react-router";
import { Building2, ChevronDown, KeyRound, LockKeyhole, LogOut, ShieldCheck, LogIn } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAccountAccess } from "@/lib/account-queries";
import { accountCopy } from "@/lib/account-copy";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { DEVELOPMENT_MODE } from "@/lib/development-mode";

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

export function TopNav({ merchantName, uen, view = "merchant" }: { merchantName: string; uen: string; view?: "merchant" | "agent" }) {
  const { lang, setLang, t } = useI18n();
  const account = useAccountAccess();
  const c = accountCopy[lang];
  const navigate = getRouteApi("/").useNavigate();
  const qc = useQueryClient();
  const owner = DEVELOPMENT_MODE || !!account.data?.owners.length;
  const current = DEVELOPMENT_MODE ? undefined : account.data?.owners[0];
  const name = current?.merchant_name ?? merchantName;
  const signOut = async () => {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/login", replace: true });
  };
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <div role="group" aria-label="Language" className="flex rounded-full border border-border bg-card p-0.5 shadow-soft">
            {langs.map((l) => (
              <Button variant="ghost" size="sm"
                key={l.id}
                onClick={() => setLang(l.id)}
                aria-pressed={lang === l.id}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  lang === l.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {l.label}
              </Button>
            ))}
          </div>
          {view === "agent" ? <div className="flex items-center gap-2"><span className="hidden items-center gap-2 text-xs font-medium text-muted-foreground sm:flex"><ShieldCheck className="size-4" />{lang === "en" ? "Platform console" : "平台管理后台"}</span>{!DEVELOPMENT_MODE && (account.signedIn ? <Button variant="ghost" size="icon" aria-label={c.signOut} title={c.signOut} onClick={() => void signOut()}><LogOut /></Button> : <Button variant="outline" size="sm" asChild><Link to="/login"><LogIn />{lang === "en" ? "Sign in" : "登录"}</Link></Button>)}</div> : <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" aria-label={c.menu} className="h-10 max-w-64 gap-2 rounded-full px-2 shadow-soft lg:max-w-md">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">{name.slice(0, 2).toUpperCase()}</span>
            <span className="hidden min-w-0 text-left sm:block"><span className="block truncate text-xs font-medium">{name}</span><span className="block text-[10px] font-normal tabular-nums text-muted-foreground">UEN: {current?.uen_number ?? uen}</span></span><ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </Button></DropdownMenuTrigger><DropdownMenuContent align="end" sideOffset={10} className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border-border bg-popover p-2 shadow-soft">
            <DropdownMenuLabel className="px-3 py-3"><p className="break-words text-sm">{name}</p><p className="mt-1 text-[11px] font-normal text-muted-foreground">UEN: {current?.uen_number ?? uen}</p>{!DEVELOPMENT_MODE && <><p className="mt-3 break-all text-xs font-normal">{account.data?.email ?? c.visitor}</p><p className="mt-1 flex items-center gap-1 text-[11px] font-normal text-success"><ShieldCheck className="size-3" />{account.data?.isPlatformAdmin ? c.platformOwner : owner ? c.owner : account.signedIn ? c.child : c.visitor}</p></>}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={!owner} onSelect={() => void navigate({ search: { page: "profile" } })} className="py-3"><Building2 />{c.information}{!owner && <LockKeyhole className="ml-auto" />}</DropdownMenuItem>
            <DropdownMenuItem disabled={!owner} onSelect={() => void navigate({ search: { page: "api" } })} className="py-3"><KeyRound />{c.api}{!owner && <LockKeyhole className="ml-auto" />}</DropdownMenuItem>
            {!owner && <p className="px-3 pb-2 text-[11px] text-muted-foreground">{c.ownerOnly}</p>}
            {!DEVELOPMENT_MODE && <><DropdownMenuSeparator />
            {account.signedIn ? <DropdownMenuItem onSelect={() => void signOut()} className="py-3"><LogOut />{c.signOut}</DropdownMenuItem> : <DropdownMenuItem asChild><Link to="/login"><LogIn />{lang === "en" ? "Sign in" : "登录"}</Link></DropdownMenuItem>}</>}
          </DropdownMenuContent></DropdownMenu>}
        </div>
      </div>
    </header>
  );
}
