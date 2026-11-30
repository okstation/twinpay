export function dashboardPage(view: "merchant" | "agent", page: string) {
  if (page === "members") return "overview";
  if (view === "agent" && ["profile", "bank", "api"].includes(page)) return "board";
  return page;
}

export const merchantNavigation = ["overview", "transactions", "refunds", "bank", "payouts", "outlets"] as const;