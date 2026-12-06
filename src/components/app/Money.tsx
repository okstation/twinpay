import { currencyDecimals } from "@/lib/global-regions";
import { cn } from "@/lib/utils";

export function Money({ value, currency, size = "lg", inverse = false, className }: { value: number; currency: string; size?: "lg" | "md" | "sm"; inverse?: boolean; className?: string }) {
  const [int, dec = "00"] = Math.abs(value).toFixed(currencyDecimals(currency)).split(".");
  const intStr = Number(int).toLocaleString("en-US");
  const big = { lg: "text-4xl", md: "text-xl", sm: "text-sm" }[size];
  const small = { lg: "text-2xl", md: "text-sm", sm: "text-xs" }[size];
  return (
    <span className={cn("tabular-nums whitespace-nowrap", className)}>
      <span className={cn(big, "font-semibold", inverse ? "text-ink-foreground" : "text-foreground")}>{value < 0 ? "-" : ""}{intStr}</span>
      <span className={cn(small, "font-normal", inverse ? "text-ink-foreground/50" : "text-subtle-foreground")}>{currencyDecimals(currency) > 0 ? `.${dec}` : ""} {currency}</span>
    </span>
  );
}
