import { describe, expect, it } from "vitest";
import { portalIntakeSchema, RESEND_SECONDS, showPortal, validResetPasswords } from "@/lib/auth-portal";

describe("Authentication portal", () => {
  it("shows login as the signed-out default, without blocking explicit demos", () => {
    expect(showPortal(false, false)).toBe(true);
    expect(showPortal(false, true)).toBe(false);
    expect(showPortal(true, false)).toBe(false);
  });
  it("accepts SG, MY and CN registration regions, but rejects others", () => {
    for (const region of ["SG", "MY", "CN"]) expect(portalIntakeSchema.safeParse({ name: "Merlion Coffee", region, phone: "+6591234567" }).success).toBe(true);
    expect(portalIntakeSchema.safeParse({ name: "Merlion Coffee", region: "US", phone: "+6591234567" }).success).toBe(false);
  });
  it("accepts the four supported international dialing codes and rejects invalid phones", () => {
    for (const phone of ["+6591234567", "+60123456789", "+8613812345678", "+85291234567"]) expect(portalIntakeSchema.safeParse({ name: "Merlion Coffee", region: "SG", phone }).success).toBe(true);
    for (const phone of ["+659123", "+441234567890", "91234567"]) expect(portalIntakeSchema.safeParse({ name: "Merlion Coffee", region: "SG", phone }).success).toBe(false);
  });
  it("requires matching new passwords of at least eight characters", () => {
    expect(validResetPasswords("abcdefgh", "abcdefgh")).toBe(true);
    expect(validResetPasswords("abcdefg", "abcdefg")).toBe(false);
    expect(validResetPasswords("abcdefgh", "different")).toBe(false);
  });
  it("holds resend for 60 seconds", () => {
    expect(RESEND_SECONDS).toBe(60);
  });
});
