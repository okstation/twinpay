import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const code = (d: unknown) => z.object({ code: z.string().max(20) }).parse(d);

export const getMerchantDashboard = createServerFn({ method: "GET" }).inputValidator(code)
  .handler(async ({ data }) => (await import("./merchant-data.server")).loadMerchantDashboard(data.code));
export const getAgentOverview = createServerFn({ method: "GET" })
  .handler(async () => (await import("./merchant-data.server")).loadAgentOverview());
export const getFeeChangeLogs = createServerFn({ method: "GET" }).inputValidator(z.object({ merchantId: z.uuid() }))
  .handler(async ({ data }) => (await import("./merchant-data.server")).loadFeeChangeLogs(data.merchantId));
export const getDemoMerchantInformation = createServerFn({ method: "GET" }).inputValidator(z.object({ merchantId: z.uuid() }))
  .handler(async ({ data }) => (await import("./merchant-data.server")).loadDemoMerchantInformation(data.merchantId));
export const getMerchantRefunds = createServerFn({ method: "GET" }).inputValidator(code)
  .handler(async ({ data }) => (await import("./merchant-data.server")).loadMerchantRefunds(data.code));
