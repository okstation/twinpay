// Mirrors the checks in the submit_merchant_application SQL function.
export const UEN_RE = /^(\d{8}[A-Z]|\d{9}[A-Z]|[TSR]\d{2}[A-Z]{2}\d{4}[A-Z])$/;
export const BANKS = ["DBS Bank Singapore", "OCBC Bank", "UOB"] as const;
export const MODES = ["POS", "ONLINE", "HYBRID"] as const;

export type ApplicationInput = {
  name: string; uen: string; phone: string; mode: string | null;
  bankName: string | null; accName: string; accNo: string;
};
export type ApplicationErrorKey = "errName" | "errUen" | "errPhone" | "errMode" | "errBankPartial" | "errAccName" | "errAccNo";
export type ApplicationErrors = Partial<Record<keyof ApplicationInput, ApplicationErrorKey>>;

export function validateApplication(v: ApplicationInput) {
  const e: ApplicationErrors = {};
  const name = v.name.trim();
  if (name.length < 2 || name.length > 200) e.name = "errName";
  const uen = v.uen.trim().toUpperCase();
  if (!UEN_RE.test(uen)) e.uen = "errUen";
  const digits = v.phone.replace(/\D/g, "");
  if (!/^[3689]\d{7}$/.test(digits)) e.phone = "errPhone";
  if (!v.mode || !(MODES as readonly string[]).includes(v.mode)) e.mode = "errMode";

  const accName = v.accName.trim();
  const accNo = v.accNo.trim();
  const anyBank = !!v.bankName || !!accName || !!accNo;
  if (anyBank) {
    if (!v.bankName) e.bankName = "errBankPartial";
    if (accName.length < 2 || accName.length > 140) e.accName = "errAccName";
    if (!/^[0-9-]{6,24}$/.test(accNo)) e.accNo = "errAccNo";
  }
  const ok = Object.keys(e).length === 0;
  return {
    ok, errors: e,
    payload: ok ? {
      p_name: name, p_uen: uen, p_phone: `+65 ${digits.slice(0, 4)} ${digits.slice(4)}`, p_business_type: v.mode as string,
      p_bank: anyBank ? { bank_name: v.bankName, account_name: accName, account_no: accNo } : null,
    } : null,
  };
}
