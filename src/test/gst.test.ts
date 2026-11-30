import { describe, expect, it } from "vitest";
import { splitGst } from "@/lib/gst";

describe("splitGst", () => {
  it("splits a 12.50 SGD inclusive fee at 9% GST", () => {
    expect(splitGst(12.5)).toEqual({ net: 11.47, gst: 1.03 });
  });
  it("net + gst always equals the fee", () => {
    const { net, gst } = splitGst(23.8);
    expect(Math.round((net + gst) * 100) / 100).toBe(23.8);
  });
});
