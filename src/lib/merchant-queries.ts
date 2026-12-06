import { queryOptions } from "@tanstack/react-query";
import { getAgentOverview, getFeeChangeLogs, getMerchantDashboard, getMerchantRefunds } from "./merchant-data.functions";
import { getPaymentSimulation } from "./payment-simulations.functions";
import { useSimulation } from "./simulation-context";

export const CURRENT_MERCHANT_CODE = "SG88001";

export const merchantDashboardQuery = (code: string) =>
  queryOptions({ queryKey: ["merchant-dashboard", code], queryFn: () => getMerchantDashboard({ data: { code } }) });

export const agentOverviewQuery = () =>
  queryOptions({ queryKey: ["agent-overview"], queryFn: () => getAgentOverview() });

export const feeChangeLogsQuery = (merchantId: string) =>
  queryOptions({ queryKey: ["fee-change-logs", merchantId], queryFn: () => getFeeChangeLogs({ data: { merchantId } }) });

export const merchantRefundsQuery = (code: string) =>
  queryOptions({ queryKey: ["merchant-refunds", code], queryFn: () => getMerchantRefunds({ data: { code } }) });

export function useMerchantDashboardOptions() {
  const { active } = useSimulation();
  return queryOptions({ queryKey: ["merchant-dashboard", active?.id ?? CURRENT_MERCHANT_CODE], queryFn: () => active ? getPaymentSimulation({ data: { id: active.id, token: active.token } }) : getMerchantDashboard({ data: { code: CURRENT_MERCHANT_CODE } }) });
}
export function useMerchantRefundsOptions() {
  const { active } = useSimulation();
  return queryOptions({ queryKey: ["merchant-refunds", active?.id ?? CURRENT_MERCHANT_CODE], queryFn: async () => active ? (await getPaymentSimulation({ data: { id: active.id, token: active.token } })).refunds : getMerchantRefunds({ data: { code: CURRENT_MERCHANT_CODE } }) });
}
export function useAgentOverviewOptions() {
  const { active } = useSimulation();
  return queryOptions({ queryKey: ["agent-overview", active?.id ?? "demo"], queryFn: async () => {
    if (!active) return getAgentOverview();
    const data = await getPaymentSimulation({ data: { id: active.id, token: active.token } });
    return { merchants: [data.merchant], orders: data.orders, ledgers: data.ledgers, fees: data.fees, withdrawals: data.withdrawals, refundedOrderIds: [...new Set(data.refunds.filter(refund => refund.status !== "FAILED").flatMap(refund => refund.payment_order_id ? [refund.payment_order_id] : []))] };
  } });
}
