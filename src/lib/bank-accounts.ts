import { z } from "zod";

export const bankAccountSchema = z.object({
  id: z.string().default("legacy"),
  bank_name: z.string().default(""),
  account_name: z.string().default(""),
  account_no: z.string().default(""),
  swift: z.string().nullish().transform(value => value ?? ""),
  payout_method: z.string().default("FAST / Cross-Border TT"),
});
export type BankAccount = z.infer<typeof bankAccountSchema>;

export function bankAccounts(value: unknown): BankAccount[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const list = "accounts" in value && Array.isArray(value.accounts) ? value.accounts : [value];
  return list.flatMap(item => {
    const parsed = bankAccountSchema.safeParse(item);
    return parsed.success && parsed.data.account_no ? [parsed.data] : [];
  });
}

export function selectedBank(accounts: BankAccount[], id: string): BankAccount | undefined {
  return accounts.find(account => account.id === id) ?? accounts[0];
}