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
        supabase.from("withdrawal_orders").select("*").eq("merchant_id", merchant.id).order("created_at", { ascending: false }).limit(5),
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
      const [merchants, orders] = await Promise.all([
        supabase.from("merchants").select("id, merchant_code, merchant_name, business_type, kyc_status"),
        supabase.from("payment_orders").select("order_no, merchant_id, channel_code, tx_amount, tx_currency, agent_profit_amt, created_at").order("created_at", { ascending: false }),
      ]);
      if (merchants.error) throw merchants.error;
      if (orders.error) throw orders.error;
      return { merchants: merchants.data, orders: orders.data };
    },
  });
