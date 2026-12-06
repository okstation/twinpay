import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SimulationAccess } from "./simulation-access";
import type { loadMerchantDashboard } from "./merchant-data.server";
import type { Database } from "@/integrations/supabase/types";

export type SimulationDashboard = Awaited<ReturnType<typeof loadMerchantDashboard>> & { refunds: Database["public"]["Tables"]["refund_orders"]["Row"][] };
export async function simulationHash(token: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function simulationPayload(value: unknown): SimulationDashboard {
  if (!value || typeof value !== "object" || !("merchant" in value) || !("orders" in value) || !Array.isArray(value.orders) || !("ledgers" in value) || !Array.isArray(value.ledgers) || !("fees" in value) || !Array.isArray(value.fees) || !("withdrawals" in value) || !Array.isArray(value.withdrawals)) throw new Error("模拟数据不可用");
  const data = value as SimulationDashboard;
  // Legacy synthetic batches keep their underlying identity and money; only generated report labels change.
  const orderNumber = (number: string) => number.startsWith("SIM_") ? `TP${number.slice(4).replaceAll("_", "")}` : number;
  return { ...data,
    merchant: { ...data.merchant, merchant_code: data.merchant.merchant_code.replace(/^SIM/, "TP") },
    orders: data.orders.map(order => ({ ...order, order_no: orderNumber(order.order_no), merchant_order_no: order.merchant_order_no?.replace(/^SIM_M_/, "ORD") ?? null, outlet_name: order.outlet_name?.replace("模拟线上门店", "线上直营店") ?? null, terminal_id: order.terminal_id === "SIM-ONLINE" ? "ONLINE-01" : order.terminal_id, remark: order.remark === "独立模拟收款" ? "在线收单" : order.remark })),
    refunds: (data.refunds ?? []).map(refund => ({ ...refund, original_order_no: orderNumber(refund.original_order_no) })),
  };
}

export async function loadPaymentSimulation(access: SimulationAccess) {
  const { data, error } = await supabaseAdmin.from("payment_simulations").select("payload").eq("id", access.id).eq("access_hash", await simulationHash(access.token)).maybeSingle();
  if (error || !data) throw new Error("模拟数据不可用，请选择其他商户");
  return simulationPayload(data.payload);
}