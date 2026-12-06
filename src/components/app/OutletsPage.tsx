import { useSimulation } from "@/lib/simulation-context";
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Globe, Loader2, MonitorSmartphone, Plus, Store } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMerchantDashboardOptions, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { BentoCard } from "./Card";

type Outlet = { outlet: string; pos_sn?: string; domain?: string };

export function OutletsPage() {
  const { active } = useSimulation();
  const { t } = useI18n();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(useMerchantDashboardOptions());
  const outlets = (Array.isArray(data.merchant.outlets_and_terminals) ? data.merchant.outlets_and_terminals : []) as Outlet[];
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"POS" | "ONLINE">("POS");

  const stats = (o: Outlet) => {
    const rows = data.orders.filter((x) => x.terminal_id === (o.pos_sn ?? o.domain));
    return { n: rows.length, v: rows.reduce((s, x) => s + x.tx_amount, 0) };
  };

  const add = useMutation({
    mutationFn: async (f: FormData) => {
      if (active) throw new Error("模拟商户不可修改原演示数据");
      const term = String(f.get("term") ?? "").trim();
      const { error } = await supabase.rpc("add_outlet", {
        p_merchant_code: CURRENT_MERCHANT_CODE, p_outlet: String(f.get("outlet") ?? ""),
        p_pos_sn: kind === "POS" ? term : "", p_domain: kind === "ONLINE" ? term : "",
      });
      if (error) throw error;
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] }); setOpen(false); toast.success(t("outletAdded")); },
    onError: () => toast.error(t("invalidInput")),
  });
  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); add.mutate(new FormData(e.currentTarget)); };

  return (
    <BentoCard title={t("navOutlets")} action={<Button disabled={!!active} size="sm" onClick={() => setOpen(true)}><Plus />{t("addOutlet")}</Button>}>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {outlets.map((o, i) => {
          const s = stats(o);
          return (
            <li key={`${o.outlet}-${i}`} className="rounded-2xl border border-border p-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">{o.domain ? <Globe className="size-4" /> : <Store className="size-4" />}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{o.outlet}</p>
                  <p className="text-[11px] text-muted-foreground">{o.domain ? "ONLINE" : "POS"}</p>
                </div>
              </div>
              <p className="mt-4 flex items-center gap-1.5 truncate text-xs tabular-nums text-foreground"><MonitorSmartphone className="size-3.5 text-muted-foreground" />{o.pos_sn ?? o.domain}</p>
              <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">{s.n} {t("orders")} · {s.v.toLocaleString("en-US", { minimumFractionDigits: 2 })} SGD</p>
            </li>
          );
        })}
      </ul>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("addOutlet")}</DialogTitle></DialogHeader>
          <form onSubmit={onSubmit} className="space-y-4">
            <div role="group" className="flex gap-1.5">
              {(["POS", "ONLINE"] as const).map((k) => (
                <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
                  className={cn("rounded-full px-3 py-1.5 text-xs font-medium", kind === k ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{k === "POS" ? t("posMachine") : t("website")}</button>
              ))}
            </div>
            <div className="space-y-1.5"><Label htmlFor="o-name">{t("outletName")}</Label><Input id="o-name" name="outlet" required placeholder="Tanjong Pagar Outlet" /></div>
            <div className="space-y-1.5"><Label htmlFor="o-term">{kind === "POS" ? t("posSn") : t("domain")}</Label><Input id="o-term" name="term" required placeholder={kind === "POS" ? "POS-SG-003" : "shop.example.sg"} /></div>
            <Button type="submit" className="w-full" disabled={add.isPending}>{add.isPending && <Loader2 className="animate-spin" />}{t("save")}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </BentoCard>
  );
}
