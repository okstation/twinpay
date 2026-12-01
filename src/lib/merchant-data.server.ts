import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Demo stage (no sign-in): data is read server-side only, never straight from the public database API.
export const DEMO_MERCHANT_CODE = "SG88001";

function must<T>(r: { data: T | null; error: unknown }): NonNullable<T> {
  if (r.error) { console.error(r.error); throw new Error("Failed to load data"); }
  if (r.data == null) throw new Error("Not found");
  return r.data as NonNullable<T>;
}

async function merchantId(code: string) {
  if (code !== DEMO_MERCHANT_CODE) throw new Error("Merchant not available");
  const { data, error } = await supabaseAdmin.from("merchants").select("*").eq("merchant_code", code).is("application_owner_id", null).single();
  if (error || !data) { console.error(error); throw new Error("Failed to load data"); }
  return data;
}

export async function loadMerchantDashboard(code: string) {
  const merchant = await merchantId(code);
  const [ledgers, orders, fees, withdrawals] = await Promise.all([
    supabaseAdmin.from("merchant_ledgers").select("*").eq("merchant_id", merchant.id).order("currency", { ascending: false }),
    supabaseAdmin.from("payment_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(500),
    supabaseAdmin.from("merchant_fee_configs").select("*").eq("merchant_id", merchant.id),
    supabaseAdmin.from("withdrawal_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(200),
  ]);
  return { merchant, ledgers: must(ledgers), orders: must(orders), fees: must(fees), withdrawals: must(withdrawals) };
}

export async function loadAgentOverview() {
  const [merchants, orders, withdrawals, fees, ledgers, refunds] = await Promise.all([
    supabaseAdmin.from("merchants").select("id, merchant_code, merchant_name, uen_number, contact_phone, business_type, kyc_status, upstream_sub_mid, created_at").is("application_owner_id", null).order("created_at", { ascending: false }).limit(200),
    supabaseAdmin.from("payment_orders").select("*").order("created_at", { ascending: false }).limit(1000),
    supabaseAdmin.from("withdrawal_orders").select("*").order("created_at", { ascending: false }).limit(1000),
    supabaseAdmin.from("merchant_fee_configs").select("*"),
    supabaseAdmin.from("merchant_ledgers").select("*"),
    supabaseAdmin.from("refund_orders").select("payment_order_id, status").neq("status", "FAILED"),
  ]);
  const refundedOrderIds = [...new Set(must(refunds).map(r => r.payment_order_id).filter((id): id is string => !!id))];
  const visibleMerchants = must(merchants);
  const ids = new Set(visibleMerchants.map(m => m.id));
  return { merchants: visibleMerchants, orders: must(orders).filter(o => o.merchant_id && ids.has(o.merchant_id)), withdrawals: must(withdrawals).filter(w => w.merchant_id && ids.has(w.merchant_id)), fees: must(fees).filter(f => f.merchant_id && ids.has(f.merchant_id)), ledgers: must(ledgers).filter(l => l.merchant_id && ids.has(l.merchant_id)), refundedOrderIds };
}

export async function loadFeeChangeLogs(merchantId: string) {
  const merchant = await supabaseAdmin.from("merchants").select("id").eq("id", merchantId).is("application_owner_id", null).maybeSingle();
  if (merchant.error || !merchant.data) throw new Error("Merchant not available");
  return must(await supabaseAdmin.from("fee_config_change_logs").select("*").eq("merchant_id", merchantId).order("effective_at", { ascending: false }).limit(200));
}
export async function loadDemoMerchantInformation(merchantId: string) {
  return must(await supabaseAdmin.from("merchants").select("id,merchant_code,merchant_name,uen_number,contact_phone,business_type,kyc_status,upstream_sub_mid,created_at,settlement_bank,website_or_pos_sn").eq("id",merchantId).is("application_owner_id",null).single());
}

export async function loadMerchantRefunds(code: string) {
  const merchant = await merchantId(code);
  return must(await supabaseAdmin.from("refund_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(500));
}
