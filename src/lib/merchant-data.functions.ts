import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const code = (d: unknown) => z.object({ code: z.string().max(20) }).parse(d);

export const getMerchantDashboard = createServerFn({ method: "GET" }).inputValidator(code)
  .handler(async ({ data }) => (await import("./merchant-data.server")).loadMerchantDashboard(data.code));
export const getAgentOverview = createServerFn({ method: "GET" })
  .handler(async () => (await import("./merchant-data.server")).loadAgentOverview());
export const getFeeChangeLogs = createServerFn({ method: "GET" })
  .handler(async () => (await import("./merchant-data.server")).loadFeeChangeLogs());
export const getMerchantRefunds = createServerFn({ method: "GET" }).inputValidator(code)
  .handler(async ({ data }) => (await import("./merchant-data.server")).loadMerchantRefunds(data.code));
