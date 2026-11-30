import { z } from "zod";

export const portalIntakeSchema = z.object({
  name: z.string().trim().min(2).max(200),
  region: z.enum(["SG", "MY", "CN"]),
  phone: z.string().regex(/^\+(65\d{8}|60\d{8,10}|86\d{11}|852\d{8})$/),
});
export const portalPasswordSchema = z.string().min(8).max(128);
export const RESEND_SECONDS = 60;
export function validResetPasswords(password: string, confirmation: string) {
  return portalPasswordSchema.safeParse(password).success && password === confirmation;
}
export function showPortal(signedIn: boolean, explicitDemo: boolean) {
  return !signedIn && !explicitDemo;
}