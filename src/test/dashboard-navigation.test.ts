import { describe, expect, it } from "vitest";
import { dashboardPage, merchantNavigation } from "@/lib/dashboard-navigation";

describe("Separated merchant and platform navigation", () => {
  it("places merchant information first and API settings last", () => {
    expect(merchantNavigation[0]).toBe("profile");
    expect(merchantNavigation.at(-1)).toBe("api");
  });
  it("places bank accounts immediately above payouts", () => {
    expect(merchantNavigation.indexOf("bank") + 1).toBe(merchantNavigation.indexOf("payouts"));
  });
  it("removes the merchant child-account page even from old links", () => {
    expect(dashboardPage("merchant", "members")).toBe("overview");
  });
  it("removes platform manager settings even from old links during development", () => {
    expect(dashboardPage("agent", "admins")).toBe("board");
    expect(dashboardPage("merchant", "admins")).toBe("overview");
  });
  it.each(["profile", "bank", "api"])("keeps merchant %s out of the platform view", page => {
    expect(dashboardPage("agent", page)).toBe("board");
  });
  it("keeps upstream backend settings only in the platform view", () => {
    expect(dashboardPage("agent", "settings")).toBe("settings");
    expect(dashboardPage("merchant", "settings")).toBe("overview");
  });
  it("keeps merchant onboarding in the platform view only", () => {
    expect(dashboardPage("agent", "onboarding")).toBe("onboarding");
    expect(dashboardPage("merchant", "onboarding")).toBe("overview");
  });
});