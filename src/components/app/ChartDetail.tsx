import { useState } from "react";

type Item = { name: string; color: string; value: number; unit?: string };

/** Tracks the hovered point index of a Recharts chart without rendering a floating tooltip. */
export function useChartFocus() {
  const [index, setIndex] = useState<number | null>(null);
  const handlers = {
    onMouseMove: (s: { activeTooltipIndex?: number }) => setIndex(typeof s?.activeTooltipIndex === "number" ? s.activeTooltipIndex : null),
    onMouseLeave: () => setIndex(null),
  };
  return [index, handlers] as const;
}

/** Fixed detail strip shown above a chart so values never cover the curves. */
export function ChartDetailBar({ label, items, hint }: { label?: string | undefined; items: Item[]; hint: string }) {
  return (
    <div aria-live="polite" className="mb-2 flex min-h-9 flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-border bg-muted/40 px-3 py-1.5 text-xs tabular-nums">
      {label ? (
        <>
          <span className="font-medium text-foreground">{label}</span>
          {items.map((x) => (
            <span key={x.name} className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 shrink-0 rounded-full" style={{ background: x.color }} />
              {x.name}
              <span className="font-medium text-foreground">{x.value.toFixed(2)}{x.unit ? ` ${x.unit}` : ""}</span>
            </span>
          ))}
        </>
      ) : <span className="text-subtle-foreground">{hint}</span>}
    </div>
  );
}
