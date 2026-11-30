import { describe, expect, it } from "vitest";
import { validateApplication } from "@/lib/application";

const base = { name: "Lion City Bakery Pte. Ltd.", uen: "202419882K", phone: "9123 4567", mode: "HYBRID", bankName: null, accName: "", accNo: "" };

describe("new merchant application", () => {
  it("accepts a valid application without bank details (bank is optional)", () => {
    const r = validateApplication(base);
    expect(r.ok).toBe(true);
    expect(r.payload?.p_bank).toBeNull();
  });
  it("accepts the three Singapore UEN formats", () => {
    for (const uen of ["53123456A", "202419882K", "T09LL0001B"]) expect(validateApplication({ ...base, uen }).ok).toBe(true);
  });
  it("rejects a malformed UEN", () => {
    expect(validateApplication({ ...base, uen: "12345" }).errors.uen).toBe("errUen");
  });
  it("requires choosing a business mode", () => {
    expect(validateApplication({ ...base, mode: null }).errors.mode).toBe("errMode");
  });
  it("once any bank field is filled, requires the full bank details", () => {
    const r = validateApplication({ ...base, accNo: "003-948271-5" });
    expect(r.errors.bankName).toBe("errBankPartial");
    expect(r.errors.accName).toBe("errAccName");
  });
  it("rejects an invalid account number", () => {
    expect(validateApplication({ ...base, bankName: "UOB", accName: "Lion City", accNo: "abc" }).errors.accNo).toBe("errAccNo");
  });
});
