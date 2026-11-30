import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function BentoCard({ title, action, className, children }: { title?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-2xl border border-border/80 bg-card p-6 shadow-soft", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Placeholder({ label }: { label: string }) {
  return (
    <div className="grid h-full min-h-24 place-items-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
      {label}
    </div>
  );
}
