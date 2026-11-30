import { describe, expect, it } from "vitest";
import { contactSchema, merchantHistory, validateDocument } from "@/lib/merchant-application";
describe("merchant registration linkage", () => {
  it("preserves submitted company contact details and document metadata together", () => {
    const details = { contact_name: "Test Finance Contact", contact_email: "finance@example.test", registered_address: "10 Test Street, Singapore", business_website: "https://example.test", documents: [{ kind: "acra", name: "bizfile.pdf", path: "owner/application/acra.pdf", mime: "application/pdf", size: 200, uploaded_at: "2026-11-30T19:08:00.000Z" }] };
    expect(contactSchema.parse(details)).toEqual(details);
  });
  it("shows only the selected merchant's history", () => {
    const rows = [{ id: "a", merchant_id: "SG88001" }, { id: "b", merchant_id: "SG88002" }];
    expect(merchantHistory(rows, "SG88001")).toEqual([{ id: "a", merchant_id: "SG88001" }]);
    expect(merchantHistory(rows, "SG88002")).toEqual([{ id: "b", merchant_id: "SG88002" }]);
  });
  it("returns no other merchant's history when this merchant has none", () => {
    expect(merchantHistory([{ id: "a", merchant_id: "SG88001" }], "SG99999")).toEqual([]);
  });
  it("rejects executable files and files over 5MB", () => {
    expect(validateDocument({ size: 5242881, type: "application/pdf" })).toBe(false);
    expect(validateDocument({ size: 100, type: "text/html" })).toBe(false);
    expect(validateDocument({ size: 5242880, type: "application/pdf" })).toBe(true);
  });
});

describe("expanded KYC document kinds", () => {
  const base = { contact_name: "Test Contact", contact_email: "a@example.test", registered_address: "10 Test Street", business_website: "" };
  const documents = (kind: string, count: number) => Array.from({ length: count }, (_, i) => ({ kind, name: `${i}.pdf`, path: `u/a/${kind}/${i}.pdf`, mime: "application/pdf", size: 100, uploaded_at: "2026-12-01T00:00:00.000Z" }));
  for (const kind of ["business_proof", "premises_photo", "bank"]) {
    it(`allows five ${kind} files but rejects six`, () => {
      expect(contactSchema.safeParse({ ...base, documents: documents(kind, 5) }).success).toBe(true);
      expect(contactSchema.safeParse({ ...base, documents: documents(kind, 6) }).success).toBe(false);
    });
  }
  it("accepts all twenty files together and rejects repeated storage paths", () => {
    const all = [...documents("business_proof", 5), ...documents("premises_photo", 5), ...documents("bank", 5), ...["acra", "passport", "identity_front", "identity_back", "address_proof"].flatMap(kind => documents(kind, 1))];
    expect(all).toHaveLength(20);
    expect(contactSchema.safeParse({ ...base, documents: all }).success).toBe(true);
    expect(contactSchema.safeParse({ ...base, documents: [...documents("bank", 1), ...documents("bank", 1)] }).success).toBe(false);
  });
  it("accepts all eight onboarding documents and rejects duplicates", async () => {
    const { DOCUMENT_KINDS } = await import("@/lib/merchant-application");
    const doc = (kind: string) => ({ kind, name: `${kind}.pdf`, path: `u/a/${kind}.pdf`, mime: "application/pdf", size: 100, uploaded_at: "2026-12-01T00:00:00.000Z" });
    const base = { contact_name: "Test Contact", contact_email: "a@example.test", registered_address: "10 Test Street", business_website: "" };
    expect(DOCUMENT_KINDS).toEqual(["acra", "passport", "identity_front", "identity_back", "address_proof", "business_proof", "premises_photo", "bank"]);
    expect(contactSchema.safeParse({ ...base, documents: DOCUMENT_KINDS.map(doc) }).success).toBe(true);
    expect(contactSchema.safeParse({ ...base, documents: [doc("identity_front"), doc("identity_front")] }).success).toBe(false);
  });
});
