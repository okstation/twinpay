import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { simulationAccessSchema } from "./simulation-access";
import { previewSimulation, simulationDraftSchema } from "./simulation-batch";

export const getPaymentSimulation = createServerFn({ method: "POST" }).inputValidator(simulationAccessSchema)
  .handler(async ({ data }) => (await import("./payment-simulations.server")).loadPaymentSimulation(data));

export const createPaymentSimulation = createServerFn({ method: "POST" })
  .inputValidator(z.object({ access: simulationAccessSchema, target: simulationAccessSchema.optional(), draft: simulationDraftSchema, seed: z.number().int().min(0).max(4294967295), previewAt: z.iso.datetime() }))
  .handler(async ({ data }) => {
    const now = new Date();
    const previewAt = new Date(data.previewAt);
    if (previewAt.getTime() > now.getTime() || now.getTime() - previewAt.getTime() > 30 * 60 * 1000) throw new Error("预览已过期，请重新预览");
    const rows = previewSimulation(data.draft, data.seed, previewAt);
    const { simulationHash, simulationPayload } = await import("./payment-simulations.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc(data.draft.country ? "create_payment_simulation_v4" : "create_payment_simulation_v2", {
      p_id: data.access.id, p_access_hash: await simulationHash(data.access.token), p_draft: data.draft, p_rows: rows,
      ...(data.target ? { p_target_id: data.target.id, p_target_hash: await simulationHash(data.target.token) } : {}),
    });
    if (error) {
      console.error("Isolated payment generation failed", error.code, error.message);
      throw new Error(error.message.includes("Fees exceed") ? "收款金额不足以覆盖手续费，请提高最低金额" : error.message.includes("Merchant order limit") ? "该商户已达到 2000 笔上限，请创建新商户" : "生成未完成，请重试");
    }
    return simulationPayload(result);
  });