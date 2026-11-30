import { describe, expect, it } from "vitest";
import { bankAccounts, selectedBank } from "@/lib/bank-accounts";

const old = { bank_name: "DBS Bank Singapore", account_name: "Merlion", account_no: "123456789", swift: null };
describe("bank account management", () => {
  it("keeps the existing bank account when migrating to multiple accounts", () => {
    expect(bankAccounts(old)).toEqual([{ ...old, id: "legacy", swift: "", payout_method: "FAST / Cross-Border TT" }]);
  });
  it("includes a newly added bank without overwriting the old one", () => {
    const accounts = bankAccounts({ ...old, accounts: [{ ...old, id: "legacy" }, { ...old, id: "new", bank_name: "OCBC Bank", account_no: "987654321" }] });
    expect(accounts.map(a => a.account_no)).toEqual(["123456789", "987654321"]);
    expect(selectedBank(accounts, "new")?.bank_name).toBe("OCBC Bank");
  });
  it("does not resurrect deleted accounts from the default summary", () => {
    expect(bankAccounts({ ...old, accounts: [] })).toEqual([]);
  });
  it("selects a remaining account when the selected account is deleted", () => {
    const remaining = bankAccounts({ accounts: [{ ...old, id: "remaining" }] });
    expect(selectedBank(remaining, "deleted")?.id).toBe("remaining");
    expect(selectedBank([], "deleted")).toBeUndefined();
  });
});