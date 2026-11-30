import { z } from "zod";

export const ipv4Schema = z.string().regex(/^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/);
export const callbackSchema = z.union([z.literal(""), z.url().max(500).refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && url.port === "";
}, "Use HTTPS without credentials or a custom port")]);
export const settingsSchema = z.object({
  payment_url: callbackSchema,
  refund_url: callbackSchema,
  ip_allowlist: z.array(ipv4Schema).max(20),
});
export const orderSchema = z.object({
  merchant_order_no: z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  amount: z.number().positive().max(100000).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001),
  currency: z.literal("SGD"),
  channel: z.enum(["PayNow QR", "Alipay+", "Visa/Mastercard"]),
  notes: z.string().max(500).default(""),
});
export const refundSchema = z.object({
  merchant_refund_no: z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/),
  order_id: z.uuid(),
  amount: z.number().positive().max(100000).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001),
  reason: z.string().trim().min(1).max(200),
});
export function signaturePayload(timestamp: string, nonce: string, method: string, path: string, body: string) {
  return [timestamp, nonce, method.toUpperCase(), path, body].join("\n");
}
export function validTimestamp(timestamp: string, now = Date.now()) {
  return /^\d{10}$/.test(timestamp) && Math.abs(now - Number(timestamp) * 1000) <= 300000;
}
export function ipAllowed(allowlist: string[], ip: string | null) {
  return allowlist.length === 0 || (ip !== null && allowlist.includes(ip));
}
export type ApiSettings = z.infer<typeof settingsSchema>;