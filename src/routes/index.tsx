import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { agentOverviewQuery, merchantDashboardQuery, merchantRefundsQuery, CURRENT_MERCHANT_CODE } from "@/lib/merchant-queries";
import { useI18n } from "@/lib/i18n";
import { TopNav } from "@/components/app/TopNav";
import { SideNav, type View, type MerchantPage } from "@/components/app/SideNav";
import { Dock } from "@/components/app/Dock";
import { MerchantDashboard } from "@/components/app/MerchantDashboard";
import { TransactionsPage } from "@/components/app/TransactionsPage";
import { PayoutsPage } from "@/components/app/PayoutsPage";
import { BankPage, ProfilePage } from "@/components/app/ProfilePage";
import { RefundsPage } from "@/components/app/RefundsPage";
import { ApiKeysPage } from "@/components/app/ApiKeysPage";
import { OutletsPage } from "@/components/app/OutletsPage";
import { AgentView } from "@/components/app/AgentView";
import { AgentBoard } from "@/components/app/AgentBoard";
import { AgentMerchants } from "@/components/app/AgentMerchants";
import { AgentSettlement } from "@/components/app/AgentSettlement";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { view?: View; page?: MerchantPage; q?: string; channel?: string; terminal?: string; status?: string; from?: string; to?: string; mno?: string; uno?: string } =>
    ({
      ...(search["view"] === "agent" ? { view: "agent" as const } : {}),
      ...(typeof search["page"] === "string" && ["transactions", "payouts", "profile", "bank", "outlets", "refunds", "api", "merchants", "settlement", "board"].includes(search["page"]) ? { page: search["page"] as MerchantPage } : {}),
      ...(typeof search["q"] === "string" ? { q: search["q"] } : {}),
      ...(typeof search["channel"] === "string" ? { channel: search["channel"] } : {}),
      ...(typeof search["terminal"] === "string" ? { terminal: search["terminal"] } : {}),
      ...(typeof search["status"] === "string" ? { status: search["status"] } : {}),
      ...Object.fromEntries((["from", "to", "mno", "uno"] as const).filter((k) => typeof search[k] === "string").map((k) => [k, search[k] as string])),
    }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(merchantDashboardQuery(CURRENT_MERCHANT_CODE)),
      context.queryClient.ensureQueryData(agentOverviewQuery()),
      context.queryClient.ensureQueryData(merchantRefundsQuery(CURRENT_MERCHANT_CODE)),
    ]),
  head: () => ({
    meta: [
      { title: "LionPay Split — 新加坡收单分账结算平台" },
      { name: "description", content: "Real-time split settlement, multi-currency balances and payouts for Singapore merchants: PayNow, Alipay+, Visa/Mastercard." },
      { property: "og:title", content: "LionPay Split" },
      { property: "og:description", content: "Real-time split settlement for Singapore merchants." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { t } = useI18n();
  const { view = "merchant", page = "overview" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  const sim = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("simulate_payment", { p_merchant_code: CURRENT_MERCHANT_CODE });
      if (error) throw error;
      return data;
    },
    onSuccess: (o) => {
      void qc.invalidateQueries({ queryKey: ["merchant-dashboard"] });
      void qc.invalidateQueries({ queryKey: ["agent-overview"] });
      toast.success(`${t("received")} · Alipay+ ${o.tx_amount.toFixed(2)} SGD`, {
        description: `${t("fee")} ${o.merchant_fee_amt.toFixed(2)} · ${t("net")} ${o.merchant_net_amt.toFixed(2)} SGD → ${t("pending")}`,
      });
    },
    onError: () => toast.error("Simulation failed, please retry"),
  });

  return (
    <div className="min-h-screen bg-background" data-ready={ready ? "true" : undefined}>
      <TopNav merchantName="Merlion Specialty Coffee Pte. Ltd." uen="202318920W" />
      <div className="mx-auto flex max-w-[1400px]">
        <SideNav view={view} page={page} />
        <main className="min-w-0 flex-1 px-6 pb-32 pt-6">
          <h1 className="mb-5 text-2xl font-semibold tracking-tight text-foreground">
            {view === "agent" ? t(page === "board" ? "agentBoard" : page === "merchants" ? "merchantsPricing" : page === "settlement" ? "settlement" : "profit") : t(({ transactions: "navTx", payouts: "navPayout", profile: "navProfile", bank: "navBank", outlets: "navOutlets", refunds: "navRefunds", api: "navApi" } as const)[page as "transactions"] ?? "navDashboard")}
          </h1>
          {view === "agent" ? (page === "board" ? <AgentBoard /> : page === "merchants" ? <AgentMerchants /> : page === "settlement" ? <AgentSettlement /> : <AgentView />) : page === "transactions" ? <TransactionsPage /> : page === "payouts" ? <PayoutsPage /> : page === "profile" ? <ProfilePage /> : page === "bank" ? <BankPage /> : page === "outlets" ? <OutletsPage /> : page === "refunds" ? <RefundsPage /> : page === "api" ? <ApiKeysPage /> : <MerchantDashboard />}
        </main>
      </div>
      <Dock
        view={view}
        onView={(v) => navigate({ search: v === "agent" ? { view: "agent" } : {} })}
        onSimulate={() => sim.mutate()}
        simulating={sim.isPending}
      />
    </div>
  );
}
