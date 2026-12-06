import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { GlobalChannel, GlobalCurrency, SimulationPricing } from "@/lib/global-regions";

export function SimulationChannelPricing({ channel, currency, pricing, onChange }: {
  channel: GlobalChannel;
  currency: GlobalCurrency;
  pricing: SimulationPricing;
  onChange: (value: SimulationPricing) => void;
}) {
  return <div className="grid grid-cols-2 gap-2">
    {([ ["merchant", "商户费率", true], ["service", "服务费率", true], ["fixed", "单笔手续费", false], ["upstream", "上游成本费率", true] ] as const).map(([key, label, percent]) => {
      const id = `pricing-${channel.key}-${key}`;
      return <div key={key} className="min-w-0 space-y-1">
        <Label htmlFor={id} className="text-xs text-muted-foreground">{label}（{percent ? "%" : currency}）</Label>
        <Input id={id} aria-label={`${channel.name} ${channel.mode} ${label}`} inputMode="decimal"
          value={Number.isNaN(pricing[key]) ? "" : percent ? Number((pricing[key] * 100).toFixed(6)) : pricing[key]}
          onChange={event => onChange({ ...pricing, [key]: event.target.value === "" ? NaN : Number(event.target.value) / (percent ? 100 : 1) })} />
      </div>;
    })}
  </div>;
}