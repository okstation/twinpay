import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { memberSchema } from "./account-permissions";

export const getAccountAccess = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const user = await context.supabase.auth.getUser();
  if (user.error || !user.data.user) throw new Error("Unauthorized");
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (role.error) throw new Error("Unable to verify role");
  const ownerQuery = context.supabase.from("merchants").select("*").order("created_at", { ascending: false }).limit(100);
  const [owners, members] = await Promise.all([
    role.data ? ownerQuery.or(`application_owner_id.eq.${context.userId},merchant_code.eq.SG88001`) : ownerQuery.eq("application_owner_id", context.userId),
    context.supabase.from("account_members").select("*").eq("email", user.data.user.email?.toLowerCase() ?? "").order("created_at", { ascending: false }).limit(100),
  ]);
  if (owners.error || members.error || role.error) throw new Error("Unable to load account");
  return { email: user.data.user.email ?? "", isPlatformAdmin: !!role.data, owners: owners.data, ownerMerchantIds: owners.data.map(m => m.id), memberships: members.data };
});

export const getAccountMembers = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ merchantId: z.guid().nullable() })).handler(async ({ data, context }) => {
  if (data.merchantId) {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const owner = await context.supabase.from("merchants").select("id").eq("id", data.merchantId).eq("application_owner_id", context.userId).maybeSingle();
    if (role.error || owner.error || (!role.data && !owner.data)) throw new Error("Merchant owner required");
  } else {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("Platform administrator required");
  }
  const query = context.supabase.from("account_members").select("*").order("created_at", { ascending: false }).limit(200);
  const result = await (data.merchantId ? query.eq("merchant_id", data.merchantId) : query.is("merchant_id", null));
  if (result.error) throw new Error("Unable to load members");
  return result.data;
});

export const saveAccountMember = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(memberSchema).handler(async ({ data, context }) => {
  const args = { p_email: data.email, p_display_name: data.displayName, p_permissions: data.permissions, p_active: data.active };
  const result = data.merchantId ? await context.supabase.rpc("save_account_member", { ...args, p_merchant_id: data.merchantId }) : await context.supabase.rpc("save_platform_member", args);
  if (result.error) throw new Error("Unable to save member");
  return result.data;
});