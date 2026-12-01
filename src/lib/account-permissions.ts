import { z } from "zod";

export const merchantPermissions = ["overview", "transactions", "refunds", "payouts", "outlets"] as const;
export const platformPermissions = ["board", "overview", "merchants", "settlement", "settings"] as const;
export const memberSchema = z.object({
  merchantId: z.guid().nullable(),
  email: z.email().max(254).transform(v => v.trim().toLowerCase()),
  displayName: z.string().trim().min(1).max(120),
  permissions: z.array(z.string()).max(10),
  active: z.boolean(),
}).refine(v => v.permissions.every(p => (v.merchantId ? merchantPermissions : platformPermissions).some(a => a === p)), "Invalid permissions");

export type Access = {
  isPlatformAdmin: boolean;
  ownerMerchantIds: string[];
  memberships: { merchant_id: string | null; permissions: string[]; active: boolean }[];
};

export function canAccessPage(access: Access | null, view: "merchant" | "agent", page: string) {
  // Public demo pages are intentionally separate from private account settings.
  if (!access) return !["profile", "bank", "api", "members", "admins", "settings", "onboarding"].includes(page);
  if (page === "onboarding") return view === "agent" && access.isPlatformAdmin;
  if (view === "agent") {
    if (access.isPlatformAdmin) return true;
    return access.memberships.some(m => m.merchant_id === null && m.active && m.permissions.includes(page));
  }
  if (["profile", "bank", "api", "members"].includes(page)) return access.ownerMerchantIds.length > 0;
  if (access.ownerMerchantIds.length > 0 || access.isPlatformAdmin) return true;
  return access.memberships.some(m => m.merchant_id !== null && m.active && m.permissions.includes(page));
}