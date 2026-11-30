import { getRouteApi } from "@tanstack/react-router";
import { ArrowLeftRight, BarChart3, Building2, IdCard, KeyRound, Landmark, LayoutGrid, Receipt, RotateCcw, Store, type LucideIcon } from "lucide-react";
import { useI18n, type TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type View = "merchant" | "agent";
export type MerchantPage = "overview" | "transactions" | "payouts" | "profile" | "bank" | "outlets" | "refunds" | "api" | "merchants" | "settlement" | "board";

const route = getRouteApi("/");

const items: Record<View, { key: TKey; icon: LucideIcon; page?: MerchantPage }[]> = {
  merchant: [
    { key: "navDashboard", icon: LayoutGrid, page: "overview" },
    { key: "navTx", icon: Receipt, page: "transactions" },
    { key: "navRefunds", icon: RotateCcw, page: "refunds" },
    { key: "navPayout", icon: ArrowLeftRight, page: "payouts" },
    { key: "navProfile", icon: IdCard, page: "profile" },
    { key: "navBank", icon: Landmark, page: "bank" },
    { key: "navOutlets", icon: Store, page: "outlets" },
    { key: "navApi", icon: KeyRound, page: "api" },
  ],
  agent: [
    { key: "agentBoard", icon: BarChart3, page: "board" },
    { key: "profit", icon: LayoutGrid, page: "overview" },
    { key: "merchantsPricing", icon: Building2, page: "merchants" },
    { key: "settlement", icon: Landmark, page: "settlement" },
  ],
};

export function SideNav({ view, page }: { view: View; page: MerchantPage }) {
  const { t } = useI18n();
  const navigate = route.useNavigate();
  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 flex-col justify-between py-6 pl-6 lg:flex">
      <nav className="flex flex-col gap-1">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t(view === "merchant" ? "merchantView" : "agentView")}
        </p>
        {items[view].map(({ key, icon: Icon, page: p }) => {
          const active = p === page;
          return (
          <button
            key={key}
            aria-current={active ? "page" : undefined}
            onClick={() => p && navigate({ search: { ...(view === "agent" ? { view: "agent" as const } : {}), ...(p === "overview" ? {} : { page: p }) } })}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-card text-foreground shadow-soft ring-1 ring-border" : "text-muted-foreground hover:bg-card/70 hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {t(key)}
          </button>
          );
        })}
      </nav>
      <p className="px-3 text-[11px] leading-relaxed text-muted-foreground">{t("infoFlow")}</p>
    </aside>
  );
}
