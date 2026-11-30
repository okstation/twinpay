import { cn } from "@/lib/utils";

export function Money({ value, currency, size = "lg", inverse = false, className }: { value: number; currency: string; size?: "lg" | "md" | "sm"; inverse?: boolean; className?: string }) {
  const [int, dec = "00"] = Math.abs(value).toFixed(2).split(".");
  const intStr = Number(int).toLocaleString("en-US");
  const big = { lg: "text-3xl", md: "text-xl", sm: "text-sm" }[size];
  const small = { lg: "text-lg", md: "text-sm", sm: "text-xs" }[size];
  return (
    <span className={cn("tabular-nums whitespace-nowrap", className)}>
      <span className={cn(big, "font-bold tracking-tight", inverse ? "text-ink-foreground" : "text-foreground")}>{value < 0 ? "-" : ""}{intStr}</span>
      <span className={cn(small, "font-medium", inverse ? "text-ink-foreground/50" : "text-muted-foreground")}>.{dec} {currency}</span>
    </span>
  );
}
