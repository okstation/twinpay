export const SG_GST_RATE = 0.09;

/** Splits a GST-inclusive platform fee into net service fee and GST (Singapore 9%). */
export function splitGst(feeInclusive: number, rate = SG_GST_RATE) {
  const net = Math.round((feeInclusive / (1 + rate)) * 100) / 100;
  const gst = Math.round((feeInclusive - net) * 100) / 100;
  return { net, gst };
}
