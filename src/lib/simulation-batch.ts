import { z } from "zod";
import { GLOBAL_CURRENCIES, getCountry, eligibleChannels, currencyDecimals, type GlobalChannel } from "./global-regions";

export const SIMULATION_CHANNELS = ["PayNow QR", "Alipay+", "WeChat Pay", "云闪付", "Visa / Mastercard"] as const;
const simulationFieldLabels: Record<string, string> = {
  merchantName: "公司名称", merchantCode: "商户编号", uen: "UEN / 注册编号", contactName: "联系人",
  phone: "联系手机", email: "联系邮箱", bankName: "结算银行", accountName: "账户名称", accountNo: "结算账号",
  swift: "SWIFT", currency: "收款币种", country: "收款国家", paymentMode: "收款方式", amountMode: "金额模式",
  amountMin: "每笔收款金额", amountMax: "最高收款金额", count: "收款总笔数", from: "开始日期", to: "结束日期",
  channels: "支付渠道", channelCounts: "支付渠道笔数", channelPricing: "支付渠道费率与手续费",
  refundCount: "退款笔数", refundPercent: "每笔退款比例", refundReason: "退款原因",
};

/** Convert Zod's remaining low-level messages into an actionable Chinese field error. */
export function simulationDraftErrorMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "请检查录入资料";
  const label = simulationFieldLabels[String(issue.path[0] ?? "")];
  if (!/^(Invalid |Too small|Too big)/.test(issue.message)) return issue.message;
  if (issue.code === "invalid_type" || issue.code === "invalid_format") return label ? `请正确填写${label}` : "请检查录入资料";
  if (/^Too small: expected string/.test(issue.message) && label) return `请填写${label}`;
  return label ? `请检查${label}` : "请检查录入资料";
}

const requiredText = (label: string, maximum: number) => z.string().trim()
  .min(1, `请填写${label}`).max(maximum, `${label}不能超过 ${maximum} 个字符`);

export const simulationDraftSchema = z.object({
  merchantName: requiredText("公司名称", 160),
  merchantCode: requiredText("商户编号", 30),
  uen: requiredText("UEN / 注册编号", 40),
  contactName: requiredText("联系人", 100),
  phone: requiredText("联系手机", 40),
  email: z.email("请输入有效的联系邮箱").max(160, "联系邮箱不能超过 160 个字符"),
  bankName: requiredText("结算银行", 100),
  accountName: requiredText("账户名称", 160),
  accountNo: requiredText("结算账号", 60),
  swift: z.string().trim().max(30, "SWIFT 不能超过 30 个字符"),
  currency: z.enum(GLOBAL_CURRENCIES),
  country: z.string().optional(),
  paymentMode: z.enum(["ALL", "ONLINE", "POS"]).optional(),
  amountMode: z.enum(["fixed", "range"]),
  amountMin: z.number().finite().min(0.01, "收款金额必须大于 0").max(100000, "收款金额不能超过 100000"),
  amountMax: z.number().finite().min(0.01, "收款金额必须大于 0").max(100000, "收款金额不能超过 100000"),
  count: z.number().int("收款总笔数须为整数").min(1, "请至少录入 1 笔收款").max(200, "每次最多生成 200 笔收款"),
  from: z.iso.date(),
  to: z.iso.date(),
  channels: z.array(z.string().min(1).max(80)).min(1, "请至少开启一个支付渠道").max(100),
  channelCounts: z.record(z.string(), z.number().int("渠道笔数须为整数").min(0, "渠道笔数不能小于 0").max(200, "单个渠道最多 200 笔")).optional(),
  channelPricing: z.record(z.string(), z.object({
    upstream: z.number().finite().min(0).max(1),
    merchant: z.number().finite().min(0).max(1),
    service: z.number().finite().min(0).max(1),
    fixed: z.number().finite().min(0).max(100000),
    fx: z.number().finite().min(0).max(1),
  })).optional(),
  refundCount: z.number().int("退款笔数须为整数").min(0, "退款笔数不能小于 0").max(200, "退款笔数不能超过 200").default(0),
  refundPercent: z.number().min(1, "退款比例不能低于 1%").max(100, "退款比例不能超过 100%").default(100),
  refundReason: requiredText("退款原因", 200).default("订单取消"),
}).superRefine((data, ctx) => {
  if (data.to < data.from) ctx.addIssue({ code: "custom", path: ["to"], message: "日期范围不正确" });
  if (data.amountMode === "range" && data.amountMax < data.amountMin) ctx.addIssue({ code: "custom", path: ["amountMax"], message: "最高金额不能低于最低金额" });
  if (data.channels.length !== new Set(data.channels).size) ctx.addIssue({ code: "custom", path: ["channels"], message: "支付方式不能重复" });
  if (data.count < data.channels.length) ctx.addIssue({ code: "custom", path: ["count"], message: "笔数不能少于所选支付方式数量" });
  if (data.refundCount > data.count) ctx.addIssue({ code: "custom", path: ["refundCount"], message: "退款笔数不能超过收款笔数" });
  if (data.country) {
    if (!data.channelCounts || !data.paymentMode) ctx.addIssue({ code: "custom", path: ["channelCounts"], message: "请设置全球渠道笔数与收款方式" });
    const c = getCountry(data.country);
    const allowed = eligibleChannels(data.country, data.currency, data.paymentMode ?? "ALL").map(row => row.key);
    if (!c || data.channels.some(key => !allowed.includes(key))) ctx.addIssue({ code: "custom", path: ["channels"], message: "渠道不支持该国家、币种或收款方式" });
    const factor = 10 ** currencyDecimals(data.currency);
    if (data.channelPricing) {
      for (const [key, pricing] of Object.entries(data.channelPricing)) {
        if (!allowed.includes(key) || pricing.merchant + pricing.service > 1 || pricing.merchant + pricing.service < pricing.upstream || Math.abs(pricing.fixed * factor - Math.round(pricing.fixed * factor)) > 0.00001) {
          ctx.addIssue({ code: "custom", path: ["channelPricing", key], message: "请检查费率：总比例不得超过100%或低于上游成本，单笔费须符合币种精度" });
        }
      }
      if (data.channels.some(key => !data.channelPricing?.[key])) ctx.addIssue({ code: "custom", path: ["channelPricing"], message: "请填写所选渠道的费率与手续费" });
    }
    if ([data.amountMin, data.amountMax].some(value => Math.abs(value * factor - Math.round(value * factor)) > 0.00001)) ctx.addIssue({ code: "custom", path: ["amountMin"], message: "金额小数位不符合该币种" });
  } else if (data.channels.some(key => !(SIMULATION_CHANNELS as readonly string[]).includes(key))) ctx.addIssue({ code: "custom", path: ["channels"], message: "请选择支持的支付渠道" });
  if (data.channelCounts) {
    const keys = data.country ? Object.keys(data.channelCounts) : [...SIMULATION_CHANNELS];
    const total = Object.values(data.channelCounts).reduce((sum, value) => sum + value, 0);
    if (total !== data.count || keys.some(channel => data.channels.includes(channel) !== ((data.channelCounts?.[channel] ?? 0) > 0))) ctx.addIssue({ code: "custom", path: ["channelCounts"], message: "各渠道笔数必须与总笔数及所选渠道一致" });
  }
});

export type SimulationDraft = z.infer<typeof simulationDraftSchema>;
export type SimulationPreviewOrder = { sequence: number; amount: number; channel: string; country: string | null; mode: "ONLINE" | "POS"; currency: SimulationDraft["currency"]; createdAt: string; refundAmount: number };

/** Project UI selections without mutating saved input; disabled groups never reach validation or generation. */
export function activeSimulationDraft(draft: SimulationDraft, disabledGroups: readonly GlobalChannel["group"][]): SimulationDraft {
  if (!draft.country || !draft.channelCounts) return draft;
  const allowed = new Set(eligibleChannels(draft.country, draft.currency, draft.paymentMode ?? "ALL")
    .filter(row => !disabledGroups.includes(row.group)).map(row => row.key));
  const channelCounts = Object.fromEntries(Object.entries(draft.channelCounts).filter(([key]) => allowed.has(key)));
  const channels = Object.keys(channelCounts).filter(key => (channelCounts[key] ?? 0) > 0);
  return { ...draft, channelCounts, channels, count: Object.values(channelCounts).reduce((sum, n) => sum + n, 0),
    ...(draft.channelPricing ? { channelPricing: Object.fromEntries(Object.entries(draft.channelPricing).filter(([key]) => channels.includes(key))) } : {}),
  };
}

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
  const factor = 10 ** (draft.country ? currencyDecimals(draft.currency) : 2);
  const low = Math.round(draft.amountMin * factor);
  const high = draft.amountMode === "fixed" ? low : Math.round(draft.amountMax * factor);
  const channelSequence = draft.channelCounts ? draft.channels.flatMap(channel => Array<typeof channel>(draft.channelCounts?.[channel] ?? 0).fill(channel)) : [];
  return Array.from({ length: draft.count }, (_, index) => {
    const channel = draft.channelCounts ? channelSequence[index] : draft.channels[index % draft.channels.length];
    if (!channel) throw new Error("请选择支付方式");
    const amount = (low + Math.floor(random() * (high - low + 1))) / factor;
    return {
      sequence: index + 1,
      channel,
      country: draft.country ?? null,
      mode: channel.endsWith(" · POS") ? "POS" : "ONLINE",
      currency: draft.currency,
      amount,
      refundAmount: index >= draft.count - draft.refundCount ? Math.max(1 / factor, Math.round(amount * draft.refundPercent / 100 * factor) / factor) : 0,
      createdAt: new Date(Math.round(start + (end - start) * ((index + random()) / draft.count))).toISOString(),
    };
  });
}