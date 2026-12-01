import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mappingRulesSchema, onboardingStates } from "./onboarding";

export const getOnboardingRules = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (role.error || !role.data) throw new Error("Platform administrator required");
  const config = await context.supabase.from("onboarding_rule_configs").select("rules,version,updated_at").eq("id", "default").single();
  if (config.error) throw new Error("Unable to load onboarding rules");
  return { rules: mappingRulesSchema.parse(config.data.rules), version: config.data.version, updatedAt: config.data.updated_at };
});

export const getOnboardingApplications = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ page: z.number().int().min(0).max(100000), state: z.enum(["ALL", ...onboardingStates]) }))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("Platform administrator required");
    const start = data.page * 25;
    let rows = context.supabase.from("merchant_onboarding_workflows").select("*,merchant:merchants(*)").order("submitted_at", { ascending: false }).order("merchant_id").range(start, start + 24);
    let count = context.supabase.from("merchant_onboarding_workflows").select("merchant_id", { count: "exact", head: true });
    if (data.state !== "ALL") { rows = rows.eq("state", data.state); count = count.eq("state", data.state); }
    const [list, total] = await Promise.all([rows, count]);
    if (list.error || total.error) throw new Error("Unable to load onboarding applications");
    return { rows: list.data, total: total.count ?? 0 };
  });

export const saveOnboardingRules = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ rules: mappingRulesSchema, version: z.number().int().min(1) }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("save_onboarding_rules", { p_rules: data.rules, p_expected_version: data.version });
    if (result.error) throw new Error("Unable to save onboarding rules");
    return { version: result.data };
  });

export const reviewOnboarding = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ merchantId: z.guid(), merchantCode: z.string().min(1).max(100), decision: z.enum(["approve", "reject"]), note: z.string().trim().max(1000), ruleVersion: z.number().int().min(1), reviewed: z.literal(true) }).refine(value => value.decision !== "reject" || value.note.length >= 2))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("review_merchant_onboarding", { p_merchant_id: data.merchantId, p_merchant_code: data.merchantCode, p_decision: data.decision, p_note: data.note, p_rule_version: data.ruleVersion });
    if (result.error) throw new Error("Unable to review onboarding");
    return { state: result.data };
  });
export const getOnboardingStats = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (role.error || !role.data) throw new Error("Platform administrator required");
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const head = () => context.supabase.from("merchant_onboarding_workflows").select("merchant_id", { count: "exact", head: true });
  const results = await Promise.all([...onboardingStates.map((s) => head().eq("state", s)), head().gte("submitted_at", since)]);
  if (results.some((r) => r.error)) throw new Error("Unable to load onboarding statistics");
  const counts = Object.fromEntries(onboardingStates.map((s, i) => [s, results[i]?.count ?? 0])) as Record<typeof onboardingStates[number], number>;
  return { counts, recent: results[onboardingStates.length]?.count ?? 0 };
});
