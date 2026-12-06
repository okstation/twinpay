import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { simulationAccessSchema } from "./simulation-access";
import { previewSimulation, simulationDraftSchema } from "./simulation-batch";

export const getPaymentSimulation = createServerFn({ method: "POST" }).inputValidator(simulationAccessSchema)
  .handler(async ({ data }) => (await import("./payment-simulations.server")).loadPaymentSimulation(data));

export const createPaymentSimulation = createServerFn({ method: "POST" })
  .inputValidator(z.object({ access: simulationAccessSchema, draft: simulationDraftSchema, seed: z.number().int().min(0).max(4294967295), previewAt: z.iso.datetime() }))
  .handler(async ({ data }) => {
    const now = new Date();
    const previewAt = new Date(data.previewAt);
    if (previewAt.getTime() > now.getTime() || now.getTime() - previewAt.getTime() > 30 * 60 * 1000) throw new Error("预览已过期，请重新预览");
    const rows = previewSimulation(data.draft, data.seed, previewAt);
    const { simulationHash, simulationPayload } = await import("./payment-simulations.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc("create_payment_simulation", {
      p_id: data.access.id, p_access_hash: await simulationHash(data.access.token), p_draft: data.draft, p_rows: rows,
    });
    if (error) throw new Error(error.message.includes("Fees exceed") ? "收款金额不足以覆盖手续费，请提高最低金额" : "生成未完成，请重试");
    return simulationPayload(result);
  });