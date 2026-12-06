export const CHANNELS = [
  { ch: "PayNow QR", color: "var(--chart-1)" },
  { ch: "Alipay+", color: "var(--chart-2)" },
  { ch: "WeChat Pay", color: "var(--chart-3)" },
  { ch: "云闪付", color: "var(--chart-5)" },
  { ch: "Visa / Mastercard", color: "var(--chart-4)" },
];
export const colorOf = (ch: string) => {
  const base = ch.split(" · ")[0] ?? ch;
  const known = CHANNELS.find(x => x.ch === base)?.color;
  if (known) return known;
  const hash = [...base].reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 0);
  return `var(--chart-${hash % 5 + 1})`;
};
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
