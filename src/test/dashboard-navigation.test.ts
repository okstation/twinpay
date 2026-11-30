import { describe, expect, it } from "vitest";
import { dashboardPage, merchantNavigation } from "@/lib/dashboard-navigation";

describe("Separated merchant and platform navigation", () => {
  it("places bank accounts immediately above payouts", () => {
    expect(merchantNavigation.indexOf("bank") + 1).toBe(merchantNavigation.indexOf("payouts"));
  });
  it("removes the merchant child-account page even from old links", () => {
    expect(dashboardPage("merchant", "members")).toBe("overview");
  });
  it.each(["profile", "bank", "api"])("keeps merchant %s out of the platform view", page => {
    expect(dashboardPage("agent", page)).toBe("board");
  });
});