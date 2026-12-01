export const CHANNELS = [
  { ch: "PayNow QR", color: "#2563EB" },
  { ch: "Alipay+", color: "#06B6D4" },
  { ch: "WeChat Pay", color: "#10B981" },
  { ch: "云闪付", color: "#F43F5E" },
  { ch: "Visa / Mastercard", color: "#8B5CF6" },
];
export const colorOf = (ch: string) => CHANNELS.find((x) => x.ch === ch)?.color ?? "#94A3B8";
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
