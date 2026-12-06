import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { View } from "./SideNav";
import { Button } from "@/components/ui/button";

export function Dock({ view, onView, onSimulate, simulating, onSignOut }: { view: View; onView: (v: View) => void; onSimulate: () => void; simulating: boolean; onSignOut: () => Promise<void> }) {
   const [signingOut, setSigningOut] = useState(false);
   const { lang } = useI18n();
  const tab = (v: View, emoji: string, label: string) => (
    <Button variant="ghost"
      onClick={() => onView(v)}
      aria-pressed={view === v}
      className={cn(
        "h-10 shrink-0 whitespace-nowrap rounded-full px-2 py-2 text-[11px] sm:px-4 sm:text-sm font-medium transition-all",
        view === v ? "bg-dock-foreground/15 text-dock-foreground" : "text-dock-foreground/60 hover:text-dock-foreground",
      )}
    >
      <span className="mr-1 sm:mr-1.5" aria-hidden="true">{emoji}</span>{label}
    </Button>
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem_+_env(safe-area-inset-bottom))] z-40 flex justify-center px-2 md:bottom-[calc(1.5rem_+_env(safe-area-inset-bottom))] md:px-4">
       <div className="pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full bg-dock/90 p-1.5 text-dock-foreground shadow-dock ring-1 ring-dock-foreground/15 backdrop-blur-xl">
        {tab("merchant", "🏪", lang === "en" ? "Singapore merchant" : "\n商户管理后台\u00a0")}
        {tab("agent", "🛡️", lang === "en" ? "Agent console" : "\nTwinPay管理后台\u00a0")}
        <span className="mx-1 h-6 w-px bg-dock-foreground/15" />
        <Button variant="ghost"
          onClick={onSimulate}
          disabled={simulating}
           className="h-10 shrink-0 whitespace-nowrap flex items-center gap-1 rounded-full bg-dock-foreground/10 px-3 py-2 sm:px-4 text-sm font-medium text-dock-foreground transition-colors hover:bg-dock-foreground/20 hover:text-dock-foreground disabled:opacity-70"
        >
          {simulating ? <Loader2 className="size-4 animate-spin" /> : <span aria-hidden="true">⚡</span>}
          <span className="hidden sm:inline">{lang === "en" ? "Payment simulation" : "模拟收款录入"}</span><span className="sr-only sm:hidden">{lang === "en" ? "Payment simulation" : "模拟收款录入"}</span>
        </Button>
        <span className="mx-1 h-6 w-px bg-dock-foreground/15" />
        <Button variant="ghost" size="icon" disabled={signingOut} aria-label={lang === "en" ? "Sign out" : "退出登录"} title={lang === "en" ? "Sign out" : "退出登录"} className="h-10 w-10 rounded-full text-dock-foreground/70 hover:bg-dock-foreground/10 hover:text-dock-foreground" onClick={() => { setSigningOut(true); void onSignOut().finally(() => setSigningOut(false)); }}>{signingOut ? <Loader2 className="animate-spin" /> : <LogOut />}</Button>
      </div>
    </div>
  );
}
