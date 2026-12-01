import { describe, expect, it } from "vitest";
import { canActivateOnboarding, defaultMappingRules, mapOnboarding, mappingRulesSchema } from "@/lib/onboarding";

const application = { merchant_name: "Trade Test Pte. Ltd.", merchant_code: "SG-TEST-001", contact_email: "test@example.com", contact_phone: "+6561234567", settlement_bank: { bank_name: "DBS Bank Singapore", account_no: "1234567890" }, application_documents: [{ kind: "acra", path: "owner/doc.pdf" }] };
describe("merchant onboarding mapping and activation", () => {
  it("maps submitted company/contact/bank/document data into a review-ready payload", () => {
    const result = mapOnboarding(application, defaultMappingRules);
    expect(result.state).toBe("REVIEW");
    expect(result.missing).toEqual([]);
    expect(result.payload["legal_entity_name"]).toBe("Trade Test Pte. Ltd.");
    expect(result.payload["settlement_account_no"]).toBe("1234567890");
    expect(result.payload["kyc_documents"]).toEqual([{ kind: "acra", path: "owner/doc.pdf" }]);
  });
  it("keeps missing required information out of the review-ready state", () => {
    const result = mapOnboarding({ ...application, contact_email: " " }, defaultMappingRules);
    expect(result.state).toBe("NEEDS_INFO");
    expect(result.missing).toEqual(["contact_email"]);
    expect(canActivateOnboarding(result.state, result.missing, true)).toBe(false);
  });
  it("uses configured targets and required fields rather than a second fixed mapping", () => {
    const rules = [{ source: "merchant_name" as const, target: "company_title", required: true }, { source: "uen_number" as const, target: "uen", required: true }];
    const result = mapOnboarding(application, rules);
    expect(result.payload["company_title"]).toBe("Trade Test Pte. Ltd.");
    expect(result.missing).toEqual(["uen_number"]);
    expect(result.state).toBe("NEEDS_INFO");
    expect(mapOnboarding({ ...application, uen_number: "202318920W" }, rules).state).toBe("REVIEW");
  });
  it("treats an empty required document array as missing information", () => {
    expect(mapOnboarding({ application_documents: [] }, [{ source: "application_documents", target: "documents", required: true }]).missing).toEqual(["application_documents"]);
  });
  it("activates only a review-ready application after administrator approval", () => {
    expect(canActivateOnboarding("REVIEW", [], true)).toBe(true);
    expect(canActivateOnboarding("REVIEW", [], false)).toBe(false);
    expect(canActivateOnboarding("REVIEW", ["contact_email"], true)).toBe(false);
    expect(canActivateOnboarding("NEEDS_INFO", [], true)).toBe(false);
    expect(canActivateOnboarding("REJECTED", [], true)).toBe(false);
    expect(canActivateOnboarding("ACTIVE", [], true)).toBe(false);
  });
  it("rejects duplicate targets/sources and unsafe or unknown mapping fields", () => {
    expect(mappingRulesSchema.safeParse([{ source: "merchant_name", target: "same", required: true }, { source: "contact_email", target: "same", required: true }]).success).toBe(false);
    expect(mappingRulesSchema.safeParse([{ source: "merchant_name", target: "one", required: true }, { source: "merchant_name", target: "two", required: true }]).success).toBe(false);
    expect(mappingRulesSchema.safeParse([{ source: "password", target: "password", required: true }]).success).toBe(false);
    expect(mappingRulesSchema.safeParse([{ source: "merchant_name", target: "constructor", required: true }]).success).toBe(false);
    expect(mappingRulesSchema.safeParse([{ source: "merchant_name", target: "legal.name", required: true }]).success).toBe(false);
  });
});