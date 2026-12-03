import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type FloatingPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string | undefined;
  children: ReactNode;
  className?: string;
};

/**
 * Detail card that floats over the page instead of a full-height side sheet:
 * it fades and scales in, keeps rounded corners all around, and only takes as
 * much vertical space as its own content needs.
 */
export function FloatingPanel({ open, onOpenChange, title, subtitle, children, className }: FloatingPanelProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50 bg-foreground/10 backdrop-blur-[2px] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
        />
        <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center p-3 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))] md:items-center md:justify-end md:p-6">
          <DialogPrimitive.Content
            className={cn(
              "pointer-events-auto flex max-h-[85vh] w-full md:max-h-[calc(100vh-5rem)] md:w-[min(26rem,calc(100vw-3rem))] flex-col overflow-hidden rounded-3xl border border-border/70 bg-card",
              "shadow-[0_24px_60px_-20px_oklch(0_0_0/28%),0_0_0_1px_oklch(0_0_0/4%)] outline-none duration-300 ease-out",
              "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0",
              "data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 max-md:data-[state=open]:slide-in-from-bottom-6 max-md:data-[state=closed]:slide-out-to-bottom-6 md:data-[state=open]:slide-in-from-right-4 md:data-[state=closed]:slide-out-to-right-4",
              className,
            )}
          >
            <div className="flex items-start justify-between gap-4 px-6 pt-6">
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-base font-semibold text-foreground">{title}</DialogPrimitive.Title>
                {subtitle ? (
                  <DialogPrimitive.Description className="mt-1 truncate text-xs tabular-nums text-muted-foreground">
                    {subtitle}
                  </DialogPrimitive.Description>
                ) : (
                  <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
                )}
              </div>
              <DialogPrimitive.Close className="shrink-0 cursor-pointer rounded-full border border-border/60 p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                <X className="size-4" />
                <span className="sr-only">Close</span>
              </DialogPrimitive.Close>
            </div>
            <div className="mt-4 min-h-0 animate-in fill-mode-backwards overflow-y-auto px-6 pb-6 fade-in-0 slide-in-from-bottom-2 duration-300 ease-out [animation-delay:120ms]">
              {children}
            </div>
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
