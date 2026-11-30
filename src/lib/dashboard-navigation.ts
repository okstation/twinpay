import { DEVELOPMENT_MODE, developmentPage } from "./development-mode";

export function dashboardPage(view: "merchant" | "agent", page: string) {
  if (DEVELOPMENT_MODE) page = developmentPage(view, page);
  if (page === "members") return "overview";
  if (view === "agent" && ["profile", "bank", "api"].includes(page)) return "board";
  return page;
}

export const merchantNavigation = ["overview", "transactions", "refunds", "bank", "payouts", "outlets"] as const;