import { useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { getOnboardingStats } from "@/lib/onboarding.functions";
import { useI18n } from "@/lib/i18n";
import { BentoCard } from "./Card";

const L = {
  "zh-Hans": { title: "商户进件概况", total: "进件总数", rate: "通过率", recent: "近 7 天新进件", REVIEW: "待审核", NEEDS_INFO: "待补资料", ACTIVE: "已通过", REJECTED: "已退回", go: "去处理", locked: "使用平台管理员账号登录后显示真实进件统计", loading: "正在加载进件数据", empty: "暂无进件申请" },
  en: { title: "Merchant onboarding", total: "Applications", rate: "Approval rate", recent: "New in 7 days", REVIEW: "Awaiting review", NEEDS_INFO: "Needs information", ACTIVE: "Approved", REJECTED: "Returned", go: "Open", locked: "Sign in as a platform administrator to see real onboarding statistics", loading: "Loading onboarding data", empty: "No applications yet" },
};
const states = [["REVIEW", "bg-warning"], ["NEEDS_INFO", "bg-primary"], ["ACTIVE", "bg-success"], ["REJECTED", "bg-muted-foreground/40"]] as const;

export function OnboardingStatsCard() {
  const { lang } = useI18n();
  const c = L[lang];
  const fetchStats = useServerFn(getOnboardingStats);
  const stats = useQuery({ queryKey: ["onboarding-stats"], queryFn: () => fetchStats(), retry: false });
  const navigate = getRouteApi("/").useNavigate();
  const counts = stats.data?.counts;
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  const decided = counts ? counts.ACTIVE + counts.REJECTED : 0;
  const go = <button type="button" onClick={() => void navigate({ search: (p) => ({ ...p, view: "agent", page: "onboarding" }) })} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">{c.go}<ArrowRight className="size-3.5" /></button>;

  return (
    <BentoCard title={c.title} className="md:col-span-4" action={go}>
      {stats.isPending ? <p className="text-sm text-muted-foreground">{c.loading}</p>
        : !counts ? <p className="text-sm text-muted-foreground">{c.locked}</p>
        : <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="grid grid-cols-3 gap-3 tabular-nums">
            {[[c.total, String(total)], [c.rate, decided ? `${((counts.ACTIVE / decided) * 100).toFixed(1)}%` : "—"], [c.recent, String(stats.data?.recent ?? 0)]].map(([k, v]) => (
              <div key={k} className="min-w-0"><p className="text-2xl font-bold text-foreground">{v}</p><p className="truncate text-xs text-muted-foreground">{k}</p></div>
            ))}
          </div>
          <div className="space-y-3">
            <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={c.title}>
              {total > 0 && states.map(([s, color]) => <div key={s} className={color} style={{ width: `${(counts[s] / total) * 100}%` }} />)}
            </div>
            {total === 0 ? <p className="text-xs text-muted-foreground">{c.empty}</p> : <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
              {states.map(([s, color]) => (
                <div key={s} className="flex min-w-0 items-center gap-2 text-sm"><span className={`size-2 shrink-0 rounded-full ${color}`} /><span className="truncate text-muted-foreground">{c[s]}</span><span className="ml-auto font-semibold tabular-nums text-foreground">{counts[s]}</span></div>
              ))}
            </div>}
          </div>
        </div>}
    </BentoCard>
  );
}
