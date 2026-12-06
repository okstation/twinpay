import { z } from "zod";

export const SIMULATION_CHANNELS = ["PayNow QR", "Alipay+", "WeChat Pay", "云闪付", "Visa / Mastercard"] as const;
export const simulationDraftSchema = z.object({
  merchantName: z.string().trim().min(1).max(160),
  merchantCode: z.string().trim().min(1).max(30),
  uen: z.string().trim().min(1).max(40),
  contactName: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(1).max(40),
  email: z.email().max(160),
  bankName: z.string().trim().min(1).max(100),
  accountName: z.string().trim().min(1).max(160),
  accountNo: z.string().trim().min(1).max(60),
  swift: z.string().trim().max(30),
  currency: z.enum(["SGD", "USD", "CNY", "HKD"]),
  amountMode: z.enum(["fixed", "range"]),
  amountMin: z.number().finite().min(0.01).max(100000),
  amountMax: z.number().finite().min(0.01).max(100000),
  count: z.number().int().min(1).max(200),
  from: z.iso.date(),
  to: z.iso.date(),
  channels: z.array(z.enum(SIMULATION_CHANNELS)).min(1).max(SIMULATION_CHANNELS.length),
}).superRefine((data, ctx) => {
  if (data.to < data.from) ctx.addIssue({ code: "custom", path: ["to"], message: "日期范围不正确" });
  if (data.amountMode === "range" && data.amountMax < data.amountMin) ctx.addIssue({ code: "custom", path: ["amountMax"], message: "最高金额不能低于最低金额" });
  if (data.channels.length !== new Set(data.channels).size) ctx.addIssue({ code: "custom", path: ["channels"], message: "支付方式不能重复" });
  if (data.count < data.channels.length) ctx.addIssue({ code: "custom", path: ["count"], message: "笔数不能少于所选支付方式数量" });
});

export type SimulationDraft = z.infer<typeof simulationDraftSchema>;
export type SimulationPreviewOrder = { sequence: number; amount: number; channel: typeof SIMULATION_CHANNELS[number]; currency: SimulationDraft["currency"]; createdAt: string };

export function singaporeDate(now: Date): string {
  return new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Stable preview: generation must submit these same rows, not reroll amounts. */
export function previewSimulation(input: SimulationDraft, seed: number, now: Date): SimulationPreviewOrder[] {
  const draft = simulationDraftSchema.parse(input);
  if (draft.to > singaporeDate(now)) throw new Error("不能生成未来收款");
  const start = new Date(`${draft.from}T00:00:00+08:00`).getTime();
  const end = Math.min(new Date(`${draft.to}T23:59:59+08:00`).getTime(), now.getTime());
  if (end < start) throw new Error("不能生成未来收款");
  let state = seed >>> 0;
  const random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
  const low = Math.round(draft.amountMin * 100);
  const high = draft.amountMode === "fixed" ? low : Math.round(draft.amountMax * 100);
  return Array.from({ length: draft.count }, (_, index) => {
    const channel = draft.channels[index % draft.channels.length];
    if (!channel) throw new Error("请选择支付方式");
    return {
      sequence: index + 1,
      channel,
      currency: draft.currency,
      amount: (low + Math.floor(random() * (high - low + 1))) / 100,
      createdAt: new Date(Math.round(start + (end - start) * ((index + random()) / draft.count))).toISOString(),
    };
  });
}