import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { portalIntakeSchema } from "./auth-portal";

export const submitPortalIntake = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(portalIntakeSchema)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("submit_merchant_portal_intake", {
      p_name: data.name, p_region: data.region, p_phone: data.phone,
    });
    if (result.error) throw new Error("无法提交申请，请确认企业邮箱已验证后重试。");
    return result.data;
  });