import { describe, expect, it } from "vitest";
import { canAccessPage, memberSchema, type Access } from "@/lib/account-permissions";

const child: Access = { isPlatformAdmin: false, ownerMerchantIds: [], memberships: [{ merchant_id: "11111111-1111-1111-1111-111111111111", permissions: ["transactions"], active: true }] };
describe("Account permissions", () => {
  it("accepts the existing demo merchant identifier for a valid grant", () => {
    expect(memberSchema.safeParse({ merchantId: "11111111-1111-1111-1111-111111111111", email: "staff@example.com", displayName: "Staff", permissions: ["transactions"], active: true }).success).toBe(true);
  });
  it("only gives a merchant child the checked modules", () => {
    expect(canAccessPage(child, "merchant", "transactions")).toBe(true);
    expect(canAccessPage(child, "merchant", "payouts")).toBe(false);
  });
  it("never gives merchant information to child accounts", () => expect(canAccessPage(child, "merchant", "profile")).toBe(false));
  it("never gives API configuration to child accounts", () => expect(canAccessPage(child, "merchant", "api")).toBe(false));
  it("disabled members lose all module access", () => expect(canAccessPage({ ...child, memberships: child.memberships.map(m => ({ ...m, active: false })) }, "merchant", "transactions")).toBe(false));
  it("only platform administrators can manage platform members", () => {
    expect(canAccessPage(child, "agent", "admins")).toBe(false);
    expect(canAccessPage({ ...child, isPlatformAdmin: true }, "agent", "admins")).toBe(true);
  });
  it("merchant owners can manage merchant members", () => expect(canAccessPage({ ...child, ownerMerchantIds: ["11111111-1111-1111-1111-111111111111"] }, "merchant", "members")).toBe(true));
  it("rejects sensitive permissions in child grants", () => {
    expect(memberSchema.safeParse({ merchantId: "11111111-1111-1111-1111-111111111111", email: "staff@example.com", displayName: "Staff", permissions: ["api"], active: true }).success).toBe(false);
  });
  it("rejects administrator management grants to platform children", () => {
    expect(memberSchema.safeParse({ merchantId: null, email: "staff@example.com", displayName: "Staff", permissions: ["admins"], active: true }).success).toBe(false);
  });
  it("accepts an upstream settings grant for platform staff", () => {
    expect(memberSchema.safeParse({ merchantId: null, email: "staff@example.com", displayName: "Staff", permissions: ["settings"], active: true }).success).toBe(true);
  });
  it("keeps private settings out of the public demo", () => expect(canAccessPage(null, "merchant", "profile")).toBe(false));
  it("restricts upstream backend settings to authorized platform users", () => {
    expect(canAccessPage(null, "agent", "settings")).toBe(false);
    expect(canAccessPage(child, "agent", "settings")).toBe(false);
    expect(canAccessPage({ ...child, isPlatformAdmin: true }, "agent", "settings")).toBe(true);
    expect(canAccessPage({ ...child, memberships: [{ merchant_id: null, permissions: ["settings"], active: true }] }, "agent", "settings")).toBe(true);
  });
  it("only permits platform administrators to review private onboarding", () => {
    expect(canAccessPage(null, "agent", "onboarding")).toBe(false);
    expect(canAccessPage(child, "agent", "onboarding")).toBe(false);
    expect(canAccessPage({ ...child, memberships: [{ merchant_id: null, permissions: ["onboarding"], active: true }] }, "agent", "onboarding")).toBe(false);
    expect(canAccessPage({ ...child, isPlatformAdmin: true }, "agent", "onboarding")).toBe(true);
    expect(canAccessPage({ ...child, isPlatformAdmin: true }, "merchant", "onboarding")).toBe(false);
  });
});