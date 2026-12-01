import { DEVELOPMENT_MODE, developmentPage } from "./development-mode";

export function dashboardPage(view: "merchant" | "agent", page: string) {
  if (DEVELOPMENT_MODE) page = developmentPage(view, page);
  if (page === "members") return "overview";
  if (view === "agent" && ["profile", "bank", "api"].includes(page)) return "board";
  if (view === "merchant" && ["settings", "onboarding", "cashier"].includes(page)) return "overview";
  return page;
}

export const merchantNavigation = ["profile", "overview", "transactions", "refunds", "bank", "payouts", "outlets", "api"] as const;