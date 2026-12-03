import { Link, getRouteApi } from "@tanstack/react-router";
import { ChevronDown, KeyRound, LockKeyhole, LogOut, ShieldCheck, LogIn } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAccountAccess } from "@/lib/account-queries";
import { accountCopy } from "@/lib/account-copy";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { DEVELOPMENT_MODE } from "@/lib/development-mode";

export function MerchantAccountMenu({ merchantName, uen, expanded = false }: { merchantName: string; uen: string; expanded?: boolean }) {
  const r = (cls: string) => (expanded ? cls.replace(/\s*max-lg:\S+/g, "") : cls);
  const { lang } = useI18n();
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
  return (<DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" aria-label={c.menu} title={name} className={r("h-auto min-h-14 w-full justify-start gap-2 rounded-xl px-3 py-3 max-lg:justify-center max-lg:px-0 shadow-soft")}>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">{name.slice(0, 2).toUpperCase()}</span>
            <span className={r("min-w-0 flex-1 text-left max-lg:hidden")}><span className="block truncate text-xs font-medium">{name}</span><span className="block text-[10px] font-normal tabular-nums text-muted-foreground">UEN: {current?.uen_number ?? uen}</span></span><ChevronDown className={r("size-3.5 shrink-0 max-lg:hidden text-muted-foreground")} />
          </Button></DropdownMenuTrigger><DropdownMenuContent align="start" side="right" sideOffset={12} className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border-border bg-popover p-2 shadow-soft">
            <DropdownMenuLabel className="px-3 py-3"><p className="break-words text-sm">{name}</p><p className="mt-1 text-[11px] font-normal text-muted-foreground">UEN: {current?.uen_number ?? uen}</p>{!DEVELOPMENT_MODE && <><p className="mt-3 break-all text-xs font-normal">{account.data?.email ?? c.visitor}</p><p className="mt-1 flex items-center gap-1 text-[11px] font-normal text-success"><ShieldCheck className="size-3" />{account.data?.isPlatformAdmin ? c.platformOwner : owner ? c.owner : account.signedIn ? c.child : c.visitor}</p></>}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={!owner} onSelect={() => void navigate({ search: { page: "api" } })} className="py-3"><KeyRound />{c.api}{!owner && <LockKeyhole className="ml-auto" />}</DropdownMenuItem>
            {!owner && <p className="px-3 pb-2 text-[11px] text-muted-foreground">{c.ownerOnly}</p>}
            {!DEVELOPMENT_MODE && <><DropdownMenuSeparator />
            {account.signedIn ? <DropdownMenuItem onSelect={() => void signOut()} className="py-3"><LogOut />{c.signOut}</DropdownMenuItem> : <DropdownMenuItem asChild><Link to="/login"><LogIn />{lang === "en" ? "Sign in" : "登录"}</Link></DropdownMenuItem>}</>}
          </DropdownMenuContent></DropdownMenu>);
}
