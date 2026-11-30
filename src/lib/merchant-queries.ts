import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const CURRENT_MERCHANT_CODE = "SG88001";

export const merchantDashboardQuery = (code: string) =>
  queryOptions({
    queryKey: ["merchant-dashboard", code],
    queryFn: async () => {
      const { data: merchant, error } = await supabase
        .from("merchants").select("*").eq("merchant_code", code).single();
      if (error) throw error;
      const [ledgers, orders, fees, withdrawals] = await Promise.all([
        supabase.from("merchant_ledgers").select("*").eq("merchant_id", merchant.id).order("currency", { ascending: false }),
        supabase.from("payment_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(500),
        supabase.from("merchant_fee_configs").select("*").eq("merchant_id", merchant.id),
        supabase.from("withdrawal_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(200),
      ]);
      if (ledgers.error) throw ledgers.error;
      if (orders.error) throw orders.error;
      if (fees.error) throw fees.error;
      if (withdrawals.error) throw withdrawals.error;
      return { merchant, ledgers: ledgers.data, orders: orders.data, fees: fees.data, withdrawals: withdrawals.data };
    },
  });

export const agentOverviewQuery = () =>
  queryOptions({
    queryKey: ["agent-overview"],
    queryFn: async () => {
      const [merchants, orders, withdrawals, fees, ledgers] = await Promise.all([
        supabase.from("merchants").select("id, merchant_code, merchant_name, uen_number, contact_phone, business_type, kyc_status, upstream_sub_mid, created_at").order("created_at", { ascending: false }),
        supabase.from("payment_orders").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("withdrawal_orders").select("*").order("created_at", { ascending: false }).limit(1000),
        supabase.from("merchant_fee_configs").select("*"),
        supabase.from("merchant_ledgers").select("*"),
      ]);
      for (const r of [merchants, orders, withdrawals, fees, ledgers]) if (r.error) throw r.error;
      return { merchants: merchants.data ?? [], orders: orders.data ?? [], withdrawals: withdrawals.data ?? [], fees: fees.data ?? [], ledgers: ledgers.data ?? [] };
    },
  });

export const feeChangeLogsQuery = () =>
  queryOptions({
    queryKey: ["fee-change-logs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("fee_config_change_logs").select("*").order("effective_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });

export const merchantRefundsQuery = (code: string) =>
  queryOptions({
    queryKey: ["merchant-refunds", code],
    queryFn: async () => {
      const { data: merchant, error } = await supabase.from("merchants").select("id").eq("merchant_code", code).single();
      if (error) throw error;
      const { data, error: e2 } = await supabase.from("refund_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(500);
      if (e2) throw e2;
      return data;
    },
  });
