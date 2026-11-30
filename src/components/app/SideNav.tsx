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

export function SideNav({ view, page }: { view: View; page: MerchantPage }) {
  const { t } = useI18n();
  const navigate = route.useNavigate();
  const account = useAccountAccess();
  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 flex-col justify-between py-6 pl-6 lg:flex">
      <nav className="flex flex-col gap-1">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t(view === "merchant" ? "merchantView" : "agentView")}
        </p>
        {items[view].filter(item => DEVELOPMENT_MODE ? item.page !== "admins" : !account.signedIn || (!!account.data && canAccessPage(account.data, view, item.page === "bank" ? "payouts" : item.page ?? "overview"))).sort((a, b) => view === "merchant" ? merchantNavigation.findIndex(p => p === a.page) - merchantNavigation.findIndex(p => p === b.page) : 0).map(({ key, icon: Icon, page: p }) => {
          const active = p === page;
          return (
          <Button variant="ghost"
            key={key}
            aria-current={active ? "page" : undefined}
            onClick={() => p && navigate({ search: { ...(view === "agent" ? { view: "agent" as const } : { demo: true }), ...(p === "overview" ? {} : { page: p }) } })}
            className={cn(
              "h-auto justify-start whitespace-normal text-left flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-card text-foreground shadow-soft ring-1 ring-border" : "text-muted-foreground hover:bg-card/70 hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {t(key)}
          </Button>
          );
        })}
      </nav>
      <p className="px-3 text-[11px] leading-relaxed text-muted-foreground">{t("infoFlow")}</p>
    </aside>
  );
}
