import { z } from "zod";
export const DOCUMENT_KINDS = ["acra", "passport", "identity_front", "identity_back", "address_proof", "business_proof", "premises_photo", "bank"] as const;
export const STORED_DOCUMENT_KINDS = [...DOCUMENT_KINDS, "identity"] as const;
export const DOCUMENT_LIMIT = 5 * 1024 * 1024;
export function documentCountLimit(kind: typeof STORED_DOCUMENT_KINDS[number]) { return ["business_proof", "premises_photo", "bank"].includes(kind) ? 5 : 1; }
export const DOCUMENT_TOTAL_LIMIT = DOCUMENT_KINDS.reduce((sum, kind) => sum + documentCountLimit(kind), 0);
export const documentSchema = z.object({ kind: z.enum(STORED_DOCUMENT_KINDS), name: z.string().min(1).max(200), path: z.string().min(1), mime: z.enum(["application/pdf", "image/jpeg", "image/png"]), size: z.number().int().min(1).max(DOCUMENT_LIMIT), uploaded_at: z.string().datetime() });
export const contactSchema = z.object({ contact_name: z.string().trim().min(2).max(120), contact_email: z.email().max(254), registered_address: z.string().trim().min(5).max(500), business_website: z.union([z.literal(""), z.url().max(300).refine(v => /^https?:\/\//.test(v))]), documents: z.array(documentSchema).max(DOCUMENT_TOTAL_LIMIT).refine(d => STORED_DOCUMENT_KINDS.every(kind => d.filter(x => x.kind === kind).length <= documentCountLimit(kind))).refine(d => new Set(d.map(x => x.path)).size === d.length) });
export type ApplicationDocument = z.infer<typeof documentSchema>;
export function merchantHistory<T extends { merchant_id: string | null }>(rows: T[], merchantId: string) { return rows.filter(row => row.merchant_id === merchantId); }
export function validateDocument(file: { size: number; type: string }) { return file.size > 0 && file.size <= DOCUMENT_LIMIT && ["application/pdf", "image/jpeg", "image/png"].includes(file.type); }
