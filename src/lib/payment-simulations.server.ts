import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SimulationAccess } from "./simulation-access";
import type { loadMerchantDashboard } from "./merchant-data.server";

export type SimulationDashboard = Awaited<ReturnType<typeof loadMerchantDashboard>>;
export async function simulationHash(token: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function simulationPayload(value: unknown): SimulationDashboard {
  if (!value || typeof value !== "object" || !("merchant" in value) || !("orders" in value) || !Array.isArray(value.orders) || !("ledgers" in value) || !Array.isArray(value.ledgers) || !("fees" in value) || !Array.isArray(value.fees) || !("withdrawals" in value) || !Array.isArray(value.withdrawals)) throw new Error("模拟数据不可用");
  return value as SimulationDashboard;
}

export async function loadPaymentSimulation(access: SimulationAccess) {
  const { data, error } = await supabaseAdmin.from("payment_simulations").select("payload").eq("id", access.id).eq("access_hash", await simulationHash(access.token)).maybeSingle();
  if (error || !data) throw new Error("模拟数据不可用，请选择其他商户");
  return simulationPayload(data.payload);
}