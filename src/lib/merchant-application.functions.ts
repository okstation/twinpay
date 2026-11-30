import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { contactSchema } from "./merchant-application";
const idSchema = z.object({ merchantId: z.uuid() });
export const getRegisteredMerchants = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const [rows, fees, role] = await Promise.all([
    context.supabase.from("merchants").select("*").not("application_owner_id", "is", null).order("created_at", { ascending: false }).limit(200),
    context.supabase.from("merchant_fee_configs").select("*").limit(1000),
    context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
  ]);
  if (rows.error || fees.error || role.error) throw new Error("Unable to load applications");
  return { merchants: rows.data, fees: fees.data, canReview: role.data };
});
export const getPrivateMerchantHistory = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(idSchema).handler(async ({ data, context }) => {
  const result = await context.supabase.from("fee_config_change_logs").select("*").eq("merchant_id", data.merchantId).order("effective_at", { ascending: false }).limit(200);
  if (result.error) throw new Error("Unable to load history");
  return result.data;
});
export const submitMerchantDetails = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({
  p_name: z.string().min(2).max(200), p_uen: z.string().max(10), p_phone: z.string().max(20), p_business_type: z.enum(["POS", "ONLINE", "HYBRID"]),
  p_bank: z.object({ bank_name: z.string(), account_name: z.string(), account_no: z.string() }).nullable(), details: contactSchema,
})).handler(async ({ data, context }) => {
  const d = data.details;
  const result = await context.supabase.rpc("submit_merchant_application_details", { p_name: data.p_name, p_uen: data.p_uen, p_phone: data.p_phone, p_business_type: data.p_business_type, p_bank: data.p_bank,
    p_contact_name: d.contact_name, p_contact_email: d.contact_email, p_registered_address: d.registered_address, p_business_website: d.business_website, p_documents: d.documents });
  if (result.error) throw new Error("Unable to submit application");
  return result.data;
});
