import { getRouteApi } from "@tanstack/react-router";
import { ArrowLeftRight, BarChart3, Building2, Landmark, LayoutGrid, Receipt, RotateCcw, ShieldCheck, Store, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccountAccess } from "@/lib/account-queries";
import { canAccessPage } from "@/lib/account-permissions";
import { useI18n, type TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { merchantNavigation } from "@/lib/dashboard-navigation";
import { DEVELOPMENT_MODE } from "@/lib/development-mode";

export type View = "merchant" | "agent";
export type MerchantPage = "overview" | "transactions" | "payouts" | "profile" | "bank" | "outlets" | "refunds" | "api" | "merchants" | "settlement" | "board" | "members" | "admins";

const route = getRouteApi("/");

const items: Record<View, { key: TKey; icon: LucideIcon; page?: MerchantPage }[]> = {
  merchant: [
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
    { label: "navBusinessGroup", pages: ["overview", "transactions", "refunds"] },
    { label: "navFundsGroup", pages: ["bank", "payouts", "outlets"] },
  ],
  agent: [
    { label: "navAnalyticsGroup", pages: ["board", "overview"] },
    { label: "navSettlementGroup", pages: ["merchants", "settlement"] },
    { label: "navAdminGroup", pages: ["admins"] },
  ],
};

export function SideNav({ view, page }: { view: View; page: MerchantPage }) {
  const { t } = useI18n();
  const navigate = route.useNavigate();
  const account = useAccountAccess();
  const visibleItems = items[view].filter(item => DEVELOPMENT_MODE ? item.page !== "admins" : !account.signedIn || (!!account.data && canAccessPage(account.data, view, item.page === "bank" ? "payouts" : item.page ?? "overview"))).sort((a, b) => view === "merchant" ? merchantNavigation.findIndex(p => p === a.page) - merchantNavigation.findIndex(p => p === b.page) : 0);
  return (
    <aside aria-label={t(view === "merchant" ? "merchantView" : "agentView")} className="sticky top-16 flex h-[calc(100vh-4rem)] min-h-[540px] w-60 shrink-0 flex-col border-r border-sidebar-border bg-card text-sidebar-foreground">
      <div className="flex min-h-0 flex-1 flex-col px-4">
        <div className="flex h-[76px] shrink-0 items-center gap-2.5 border-b border-sidebar-border px-3">
          <span className="flex shrink-0 items-center justify-center text-muted-foreground">
            {view === "merchant" ? <Store className="size-4" /> : <ShieldCheck className="size-4" />}
          </span>
          <p className="text-sm font-semibold text-foreground">{t(view === "merchant" ? "merchantView" : "agentView")}</p>
        </div>
        <nav className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto py-6">
        {groups[view].map(group => {
          const groupItems = visibleItems.filter(item => item.page && group.pages.includes(item.page));
          if (!groupItems.length) return null;
          return <div key={group.label}>
            <p className="mb-2 px-3 text-[11px] font-medium leading-4 text-muted-foreground">{t(group.label)}</p>
            <div className="flex flex-col gap-1">
            {groupItems.map(({ key, icon: Icon, page: p }) => {
          const active = p === page;
          return (
          <Button variant="ghost"
            key={key}
            aria-current={active ? "page" : undefined}
            onClick={() => p && navigate({ search: { ...(view === "agent" ? { view: "agent" as const } : { demo: true }), ...(p === "overview" ? {} : { page: p }) } })}
            className={cn(
              "relative flex h-auto min-h-[38px] w-full items-center justify-start gap-2.5 whitespace-normal rounded-[6px] px-3 py-2 text-left text-[13px] leading-[18px] transition-colors motion-reduce:transition-none",
              active ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" : "font-medium text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <span aria-hidden="true" className={cn("absolute inset-y-2 left-0 w-0.5 rounded-full bg-sidebar-primary", active ? "opacity-100" : "opacity-0")} />
            <Icon className="size-4 shrink-0" strokeWidth={1.75} />
            <span className="min-w-0 flex-1">{t(key)}</span>
          </Button>
          );
            })}
            </div>
          </div>;
        })}
        </nav>
        <div className="flex shrink-0 items-start gap-2 border-t border-sidebar-border px-3 py-5">
          <ArrowLeftRight aria-hidden="true" className="mt-1 size-3.5 shrink-0 text-muted-foreground" />
          <p className="text-[11px] leading-5 text-muted-foreground">{t("infoFlow")}</p>
        </div>
      </div>
    </aside>
  );
}
