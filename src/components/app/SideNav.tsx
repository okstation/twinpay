import { getRouteApi } from "@tanstack/react-router";
import { useId } from "react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { ArrowLeftRight, BarChart3, Building2, Landmark, LayoutGrid, Receipt, RotateCcw, KeyRound, Settings2, ShieldCheck, Store, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccountAccess } from "@/lib/account-queries";
import { canAccessPage } from "@/lib/account-permissions";
import { useI18n, type TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { merchantNavigation } from "@/lib/dashboard-navigation";
import { MerchantAccountMenu } from "@/components/app/MerchantAccountMenu";
import { DEVELOPMENT_MODE } from "@/lib/development-mode";

export type View = "merchant" | "agent";
export type MerchantPage = "overview" | "transactions" | "payouts" | "profile" | "bank" | "outlets" | "refunds" | "api" | "merchants" | "settlement" | "board" | "members" | "admins";

const route = getRouteApi("/");

const items: Record<View, { key: TKey; icon: LucideIcon; page?: MerchantPage }[]> = {
  merchant: [
    { key: "navProfile", icon: Building2, page: "profile" },
    { key: "navApi", icon: KeyRound, page: "api" },
    { key: "navDashboard", icon: LayoutGrid, page: "overview" },
    { key: "navTx", icon: Receipt, page: "transactions" },
    { key: "navRefunds", icon: RotateCcw, page: "refunds" },
    { key: "navBank", icon: Landmark, page: "bank" },
    { key: "navPayout", icon: ArrowLeftRight, page: "payouts" },
    { key: "navOutlets", icon: Store, page: "outlets" },
  ],
  agent: [
    { key: "agentBoard", icon: BarChart3, page: "board" },
    { key: "profit", icon: LayoutGrid, page: "overview" },
    { key: "merchantsPricing", icon: Building2, page: "merchants" },
    { key: "settlement", icon: Landmark, page: "settlement" },
    { key: "administratorSettings", icon: ShieldCheck, page: "admins" },
  ],
};

const groups: Record<View, { label: TKey; pages: MerchantPage[] }[]> = {
  merchant: [
    { label: "navBusinessGroup", pages: ["profile", "overview", "transactions", "refunds"] },
    { label: "navFundsGroup", pages: ["bank", "payouts", "outlets"] },
  ],
  agent: [
    { label: "navAnalyticsGroup", pages: ["board", "overview"] },
    { label: "navSettlementGroup", pages: ["merchants", "settlement"] },
    { label: "navAdminGroup", pages: ["admins"] },
  ],
};

export function SideNav({ view, page, merchantName, uen }: { view: View; page: MerchantPage; merchantName: string; uen: string }) {
  const highlightId = useId();
  const reduceMotion = useReducedMotion();
  const { t } = useI18n();
  const navigate = route.useNavigate();
  const account = useAccountAccess();
  const current = DEVELOPMENT_MODE ? undefined : account.data?.owners[0];
  const name = current?.merchant_name ?? merchantName;
  const visibleItems = items[view].filter(item => DEVELOPMENT_MODE ? item.page !== "admins" : !account.signedIn || (!!account.data && canAccessPage(account.data, view, item.page === "bank" ? "payouts" : item.page ?? "overview"))).sort((a, b) => view === "merchant" ? merchantNavigation.findIndex(p => p === a.page) - merchantNavigation.findIndex(p => p === b.page) : 0);
  return (
    <aside aria-label={t(view === "merchant" ? "merchantView" : "agentView")} className="sticky top-[88px] my-6 ml-6 flex h-[calc(100vh-7rem)] min-h-[540px] w-64 shrink-0 flex-col rounded-2xl bg-card text-sidebar-foreground shadow-sidebar-panel">
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-6">
        <div className="flex min-h-12 shrink-0 items-start gap-2.5 px-4">
          <span className="flex shrink-0 items-center justify-center text-muted-foreground">
            {view === "merchant" ? <Store className="size-5" /> : <ShieldCheck className="size-5" />}
          </span>
          <p className="min-w-0 break-words text-base font-semibold leading-6 text-foreground">{view === "merchant" ? name : t("agentView")}</p>
        </div>
         <LayoutGroup id={highlightId}>
         <div className="flex min-h-0 flex-1 flex-col">
         <nav className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 pb-4 pt-6">
        {groups[view].map(group => {
          const groupItems = visibleItems.filter(item => item.page && group.pages.includes(item.page));
          if (!groupItems.length) return null;
          return <div key={group.label}>
             <div className="flex flex-col gap-2">
            {groupItems.map(({ key, icon: Icon, page: p }) => {
          const active = p === page;
          return (
          <Button variant="ghost"
            key={key}
            aria-current={active ? "page" : undefined}
            onClick={() => p && navigate({ search: { ...(view === "agent" ? { view: "agent" as const } : { demo: true }), ...(p === "overview" ? {} : { page: p }) } })}
            className={cn(
              "relative isolate flex h-auto min-h-12 w-full items-center justify-start gap-3 whitespace-normal rounded-2xl px-4 py-3 text-left text-base leading-6 transition-colors motion-reduce:transition-none",
               active ? "font-semibold text-sidebar-accent-foreground hover:bg-transparent hover:text-sidebar-accent-foreground" : "font-medium text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-primary",
            )}
          >
            {active && <motion.span aria-hidden="true" data-nav-highlight layoutId="active-menu" className="pointer-events-none absolute inset-0 -z-10 rounded-2xl bg-sidebar-accent shadow-sidebar-pill" transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 29, mass: 0.8 }} />}
            <Icon className="size-5 shrink-0" strokeWidth={1.75} />
            <span className="min-w-0 flex-1">{t(key)}</span>
          </Button>
          );
            })}
            </div>
          </div>;
        })}
        </nav>
        {view === "merchant" && <div className="shrink-0 border-t border-border px-1 pt-4">
          <div className="mb-2 flex items-center gap-2 px-4 text-sm font-medium text-muted-foreground"><Settings2 className="size-4" />{t("navSettingsGroup")}</div>
          {visibleItems.filter(item => item.page === "api").map(({ key, icon: Icon, page: p }) => <Button key={key} variant="ghost" aria-current={page === p ? "page" : undefined} onClick={() => void navigate({ search: { demo: true, page: "api" } })} className={cn("relative isolate min-h-14 w-full justify-start gap-3 whitespace-normal rounded-2xl px-4 py-3 text-left text-base", page === p ? "font-semibold text-sidebar-accent-foreground hover:bg-transparent" : "font-medium text-sidebar-foreground hover:bg-sidebar-accent/50")}>
            {page === p && <motion.span aria-hidden="true" data-nav-highlight layoutId="active-menu" className="pointer-events-none absolute inset-0 -z-10 rounded-2xl bg-sidebar-accent shadow-sidebar-pill" transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 29, mass: 0.8 }} />}
            <Icon className="size-5 shrink-0" /><span>{t(key)}</span>
          </Button>)}
        </div>}
        </div>
        </LayoutGroup>
         <div className="flex shrink-0 items-start gap-2 px-3 py-4">
          <ArrowLeftRight aria-hidden="true" className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
          <p className="text-[11px] leading-5 text-muted-foreground">{t("infoFlow")}</p>
        </div>
        {view === "merchant" && <div className="shrink-0 pb-4"><MerchantAccountMenu merchantName={name} uen={current?.uen_number ?? uen} /></div>}
      </div>
    </aside>
  );
}
