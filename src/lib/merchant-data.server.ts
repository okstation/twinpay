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
  const { data, error } = await supabaseAdmin.from("merchants").select("*").eq("merchant_code", code).single();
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
  const [merchants, orders, withdrawals, fees, ledgers] = await Promise.all([
    supabaseAdmin.from("merchants").select("id, merchant_code, merchant_name, uen_number, contact_phone, business_type, kyc_status, upstream_sub_mid, created_at").order("created_at", { ascending: false }),
    supabaseAdmin.from("payment_orders").select("*").order("created_at", { ascending: false }).limit(1000),
    supabaseAdmin.from("withdrawal_orders").select("*").order("created_at", { ascending: false }).limit(1000),
    supabaseAdmin.from("merchant_fee_configs").select("*"),
    supabaseAdmin.from("merchant_ledgers").select("*"),
  ]);
  return { merchants: must(merchants) ?? [], orders: must(orders) ?? [], withdrawals: must(withdrawals) ?? [], fees: must(fees) ?? [], ledgers: must(ledgers) ?? [] };
}

export async function loadFeeChangeLogs() {
  return must(await supabaseAdmin.from("fee_config_change_logs").select("*").order("effective_at", { ascending: false }).limit(200));
}

export async function loadMerchantRefunds(code: string) {
  const merchant = await merchantId(code);
  return must(await supabaseAdmin.from("refund_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(500));
}
