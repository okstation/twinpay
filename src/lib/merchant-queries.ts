import { queryOptions } from "@tanstack/react-query";
import { getAgentOverview, getFeeChangeLogs, getMerchantDashboard, getMerchantRefunds } from "./merchant-data.functions";

export const CURRENT_MERCHANT_CODE = "SG88001";

export const merchantDashboardQuery = (code: string) =>
  queryOptions({ queryKey: ["merchant-dashboard", code], queryFn: () => getMerchantDashboard({ data: { code } }) });

export const agentOverviewQuery = () =>
  queryOptions({ queryKey: ["agent-overview"], queryFn: () => getAgentOverview() });

export const feeChangeLogsQuery = (merchantId: string) =>
  queryOptions({ queryKey: ["fee-change-logs", merchantId], queryFn: () => getFeeChangeLogs({ data: { merchantId } }) });

export const merchantRefundsQuery = (code: string) =>
  queryOptions({ queryKey: ["merchant-refunds", code], queryFn: () => getMerchantRefunds({ data: { code } }) });
