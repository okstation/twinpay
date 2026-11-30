import { ArrowLeftRight, BadgeCheck, Building2, LayoutGrid, Percent, Receipt, Send, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { useI18n, type TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type View = "merchant" | "agent";

const items: Record<View, { key: TKey; icon: LucideIcon }[]> = {
  merchant: [
    { key: "overview", icon: LayoutGrid },
    { key: "transactions", icon: Receipt },
    { key: "balances", icon: Wallet },
    { key: "fx", icon: ArrowLeftRight },
    { key: "payouts", icon: Send },
  ],
  agent: [
    { key: "overview", icon: LayoutGrid },
    { key: "merchants", icon: Building2 },
    { key: "kyc", icon: BadgeCheck },
    { key: "fees", icon: Percent },
    { key: "profit", icon: TrendingUp },
  ],
};

export function SideNav({ view }: { view: View }) {
  const { t } = useI18n();
  return (
    <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 flex-col justify-between py-6 pl-6 lg:flex">
      <nav className="flex flex-col gap-1">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t(view === "merchant" ? "merchantView" : "agentView")}
        </p>
        {items[view].map(({ key, icon: Icon }, i) => (
          <button
            key={key}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              i === 0 ? "bg-card text-foreground shadow-soft ring-1 ring-border" : "text-muted-foreground hover:bg-card/70 hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {t(key)}
          </button>
        ))}
      </nav>
      <p className="px-3 text-[11px] leading-relaxed text-muted-foreground">{t("infoFlow")}</p>
    </aside>
  );
}
