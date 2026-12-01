import { z } from "zod";
import { verifyHmac } from "./api-crypto";

export const callbackInputSchema = z.object({
  rawBody: z.string().min(2).max(65536),
  algorithm: z.enum(["hmac-sha256", "rsa-sha256"]),
  signingFormat: z.enum(["raw-body", "timestamp-body"]),
  signature: z.string().trim().max(2048),
  timestamp: z.string().trim().max(20),
  publicKey: z.string().trim().max(8192),
  language: z.enum(["zh-Hans", "en"]),
});
export type CallbackInput = z.infer<typeof callbackInputSchema>;
export type Verification = {
  signature: "passed" | "failed" | "unconfigured" | "invalid-key";
  freshness: "current" | "expired" | "unchecked" | "invalid";
  productionAccepted: false;
};

export function assertCallbackAdmin(isAdmin: boolean, roleError: unknown) {
  if (roleError || !isAdmin) throw new Error("Platform administrator required");
}

export function callbackSigningText(input: CallbackInput) {
  return input.signingFormat === "raw-body" ? input.rawBody : `${input.timestamp}.${input.rawBody}`;
}

export async function verifyCallback(input: CallbackInput, hmacSecret?: string, now = Date.now()): Promise<Verification> {
  const freshness: Verification["freshness"] = input.signingFormat === "raw-body" ? "unchecked"
    : !/^\d{10}$/.test(input.timestamp) ? "invalid"
    : Math.abs(now / 1000 - Number(input.timestamp)) <= 300 ? "current" : "expired";
  const result: Verification = { signature: "failed", freshness, productionAccepted: false };
  if (freshness === "invalid" || !input.signature) return result;
  const text = callbackSigningText(input);
  if (input.algorithm === "hmac-sha256") {
    if (!hmacSecret) return { ...result, signature: "unconfigured" };
    return { ...result, signature: await verifyHmac(hmacSecret, text, input.signature.toLowerCase()) ? "passed" : "failed" };
  }
  const publicKey = input.publicKey.trim();
  if (!publicKey) return { ...result, signature: "unconfigured" };
  // Only accept a public SPKI key. No private keys or shared secrets enter this form.
  if (!publicKey.startsWith("-----BEGIN PUBLIC KEY-----") || !publicKey.endsWith("-----END PUBLIC KEY-----")) {
    return { ...result, signature: "invalid-key" };
  }
  let key: CryptoKey;
  try {
    const pem = publicKey.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g, "");
    key = await crypto.subtle.importKey("spki", Uint8Array.from(atob(pem), c => c.charCodeAt(0)), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  } catch { return { ...result, signature: "invalid-key" }; }
  try {
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(input.signature)) return result;
    const bytes = Uint8Array.from(atob(input.signature), c => c.charCodeAt(0));
    const passed = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes, new TextEncoder().encode(text));
    return { ...result, signature: passed ? "passed" : "failed" };
  } catch { return result; }
}

const knownKeys = new Set([
  "event", "event_type", "type", "event_id", "id", "data", "payload", "resource", "object", "merchant_id", "merchant_code", "upstream_sub_mid",
  "order_no", "order_id", "payment_id", "transaction_id", "refund_id", "refund_no", "settlement_id", "settlement_no", "payout_id", "payout_no",
  "amount", "currency", "status", "result", "timestamp", "created_at", "occurred_at", "channel", "email", "contact_email", "phone", "name",
  "company_name", "bank_account", "account_no", "uen", "reason", "error", "code", "signature", "token", "secret", "api_key", "password",
]);
const eventPattern = /^(payment|refund|settlement|payout|onboarding|merchant|kyc)[._-](succeeded|failed|completed|approved|rejected|pending|processing|created)$/i;
const safeStatuses = /^(SUCCESS|SUCCEEDED|FAILED|COMPLETED|APPROVED|REJECTED|PENDING|PROCESSING|CREATED|PAID)$/i;
export type SafeCallbackValue = string | number | boolean | null | SafeCallbackValue[] | { [key: string]: SafeCallbackValue };
export type CallbackPreview = { sanitized: Record<string, SafeCallbackValue>; fieldCount: number; protectedValues: number };

// Default-deny values: unknown fields, IDs, contact details, nested secrets and free text
// become type/presence markers. AI sees only allowlisted enum values and finite amounts.
export function prepareCallback(rawBody: string): CallbackPreview {
  if (new TextEncoder().encode(rawBody).byteLength > 65536) throw new Error("payload-too-large");
  let parsed: unknown;
  try { parsed = JSON.parse(rawBody); } catch { throw new Error("invalid-json"); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("object-required");
  let fieldCount = 0;
  let protectedValues = 0;
  function walk(value: unknown, key: string, depth: number): SafeCallbackValue {
    if (depth > 8 || ++fieldCount > 400) throw new Error("payload-too-complex");
    if (value === null) return null;
    if (/(secret|password|token|signature|api_key|private_key|document|passport|bank_account|account_no|email|phone|name|address)/i.test(key)) {
      protectedValues++;
      return typeof value === "string" && !value.trim() ? "" : `[present:${Array.isArray(value) ? "array" : typeof value}]`;
    }
    if (Array.isArray(value)) return value.map(item => walk(item, key, depth + 1));
    if (typeof value === "object") {
      const object: Record<string, SafeCallbackValue> = {};
      let custom = 0;
      for (const [name, item] of Object.entries(value)) {
        const normalized = name.toLowerCase();
        object[knownKeys.has(normalized) ? normalized : `custom_field_${++custom}`] = walk(item, normalized, depth + 1);
      }
      return object;
    }
    if (typeof value === "string") {
      if (!value.trim()) return "";
      if (["event", "event_type", "type"].includes(key) && eventPattern.test(value)) return value;
      if (["status", "result"].includes(key) && safeStatuses.test(value)) return value;
      if (key === "currency" && /^(SGD|USD|MYR|CNY|HKD|EUR|GBP|JPY|AUD)$/.test(value)) return value;
      if (key === "amount" && /^\d{1,12}(\.\d{1,4})?$/.test(value)) return value;
      protectedValues++;
      return "[present:string]";
    }
    if (key === "amount" && typeof value === "number" && Number.isFinite(value)) return value;
    protectedValues++;
    return `[present:${typeof value}]`;
  }
  // The root is known to be a JSON object; build its safe representation without a cast.
  const sanitized: Record<string, SafeCallbackValue> = {};
  let custom = 0;
  for (const [key, value] of Object.entries(parsed)) {
    const normalized = key.toLowerCase();
    sanitized[knownKeys.has(normalized) ? normalized : `custom_field_${++custom}`] = walk(value, normalized, 1);
  }
  return { sanitized, fieldCount, protectedValues };
}

export const callbackAnalysisSchema = z.object({
  eventType: z.enum(["payment", "refund", "settlement", "payout", "onboarding", "unknown"]),
  summary: z.string().max(1500),
  fields: z.array(z.object({ name: z.string().max(100), state: z.enum(["present", "missing", "invalid"]), note: z.string().max(500) })).max(30),
  risks: z.array(z.string().max(800)).max(12),
  suggestions: z.array(z.string().max(800)).max(12),
});
export type CallbackAnalysis = z.infer<typeof callbackAnalysisSchema>;
export type CallbackResult = { verification: Verification; preview: CallbackPreview; analysis: CallbackAnalysis | null; error: string | null; requestId: string | null };

export const callbackOutputFormat = {
  type: "json_schema" as const, name: "upstream_callback_analysis", strict: true,
  schema: {
    type: "object", additionalProperties: false, required: ["eventType", "summary", "fields", "risks", "suggestions"],
    properties: {
      eventType: { type: "string", enum: ["payment", "refund", "settlement", "payout", "onboarding", "unknown"] },
      summary: { type: "string" },
      fields: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "state", "note"], properties: { name: { type: "string" }, state: { type: "string", enum: ["present", "missing", "invalid"] }, note: { type: "string" } } } },
      risks: { type: "array", items: { type: "string" } }, suggestions: { type: "array", items: { type: "string" } },
    },
  },
};