import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, Clock, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { FX_TARGETS, quoteFx, type FxTarget } from "@/lib/fx";
import { CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { cn } from "@/lib/utils";

type Bank = { bank_name?: string; account_no?: string };

type FxProps = { available: number; markup: number; bank: Bank };

export function FxDrawer({ open, onOpenChange, ...props }: FxProps & { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useI18n();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t("startFx")}</SheetTitle>
          <SheetDescription className="tabular-nums">{t("available")}: {props.available.toLocaleString("en-US", { minimumFractionDigits: 2 })} SGD</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">{open && <FxForm {...props} onDone={() => onOpenChange(false)} />}</div>
      </SheetContent>
    </Sheet>
  );
}

export function FxForm({ available, markup, bank, onDone }: FxProps & { onDone?: () => void }) {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [amount, setAmount] = useState("1000");
  const [target, setTarget] = useState<FxTarget>("SGD");
  const [left, setLeft] = useState(60);

  useEffect(() => setLeft(60), [amount, target]);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  const src = Number(amount) || 0;
  const q = quoteFx(src, target, markup);
  const tooMuch = src > available;

  const m = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("create_withdrawal", { p_merchant_code: CURRENT_MERCHANT_CODE, p_source_amount: src, p_target_currency: target });
      if (error) throw error;
      return data;
    },
    onSuccess: (w) => {
      void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] });
      toast.success(t("payoutCreated"), { description: `${w.withdrawal_no} · ${w.target_payout_amt.toFixed(2)} ${w.target_currency}` });
      onDone?.();
      setLeft(60);
    },
    onError: () => toast.error(t("insufficient")),
  });

  return (
        <div className="space-y-3">
          <div className={cn("rounded-2xl border bg-card p-4", tooMuch ? "border-destructive" : "border-border")}>
            <label htmlFor="fx-amount" className="text-xs text-muted-foreground">{t("youSend")}</label>
            <div className="mt-1 flex items-center gap-2">
              <input id="fx-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                className="min-w-0 flex-1 bg-transparent text-3xl font-bold tabular-nums text-foreground outline-hidden" />
              <span className="rounded-full bg-muted px-3 py-1 text-sm font-semibold">🇸🇬 SGD</span>
            </div>
          </div>
          <div className="relative flex justify-center"><span className="grid size-8 place-items-center rounded-full border border-border bg-card"><ArrowDown className="size-4" /></span></div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{t("theyGet")}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-3xl font-bold tabular-nums text-foreground">{q.payout.toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
            </div>
            <div role="group" aria-label="Target currency" className="mt-3 flex gap-1.5">
              {FX_TARGETS.map((c) => (
                <button key={c} onClick={() => setTarget(c)} aria-pressed={target === c}
                  className={cn("rounded-full px-3 py-1 text-xs font-semibold", target === c ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{c}</button>
              ))}
            </div>
          </div>

          <ol className="relative ml-2 space-y-3 border-l border-border py-2 pl-5 text-sm">
            <li><p className="text-xs text-muted-foreground">{t("baseRate")}</p><p className="font-medium tabular-nums">1 SGD = {q.base.toFixed(4)} {target}</p></li>
            <li>
              <p className="text-xs text-muted-foreground">{t("lockedRate")}</p>
              <p className="font-medium tabular-nums">1 SGD = {q.applied.toFixed(4)} {target}</p>
              <p className="text-[11px] text-muted-foreground">{target === "SGD" ? t("fastNote") : `−${(markup * 100).toFixed(1)}% · ${q.spread.toFixed(2)} ${target}`}</p>
            </li>
            <li><p className="text-xs text-muted-foreground">{t("toAccount")}</p><p className="font-medium tabular-nums">{bank.bank_name} {bank.account_no}</p></li>
          </ol>

          <div className={cn("flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium", left > 0 ? "bg-info/10 text-info" : "bg-destructive/10 text-destructive")}>
            <Clock className="size-3.5" />
            {left > 0 ? <span className="tabular-nums">{t("lockFor")} {left}s</span> : <span>{t("lockExpired")}</span>}
            <div className="ml-auto h-1 w-20 overflow-hidden rounded-full bg-current/20">
              <div className="h-full bg-current transition-all" style={{ width: `${(left / 60) * 100}%` }} />
            </div>
          </div>
          {left > 0 ? (
            <Button className="w-full" size="lg" disabled={src <= 0 || tooMuch || m.isPending} onClick={() => m.mutate()}>
              {m.isPending && <Loader2 className="animate-spin" />}{tooMuch ? t("insufficient") : t("confirmPayout")}
            </Button>
          ) : (
            <Button className="w-full" size="lg" variant="outline" onClick={() => setLeft(60)}>{t("refresh")}</Button>
          )}
        </div>
  );
}
