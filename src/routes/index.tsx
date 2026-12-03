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
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { MerchantDashboard } from "@/components/app/MerchantDashboard";
import { TransactionsPage } from "@/components/app/TransactionsPage";
import { PayoutsPage } from "@/components/app/PayoutsPage";
import { AccountAccessNotice, AccountInformation, AccountSettings } from "@/components/app/AccountSettings";
import { DEVELOPMENT_MODE } from "@/lib/development-mode";
import { useAccountAccess } from "@/lib/account-queries";
import { canAccessPage } from "@/lib/account-permissions";
import { accountCopy } from "@/lib/account-copy";
import { RefundsPage } from "@/components/app/RefundsPage";
import { ApiKeysPage } from "@/components/app/ApiKeysPage";
import { OutletsPage } from "@/components/app/OutletsPage";
import { AgentView } from "@/components/app/AgentView";
import { AgentBoard } from "@/components/app/AgentBoard";
import { AgentMerchants } from "@/components/app/AgentMerchants";
import { AgentSettlement } from "@/components/app/AgentSettlement";
import { AgentSettings } from "@/components/app/AgentSettings";
import { AgentCashier } from "@/components/app/AgentCashier";
import { AgentOnboarding } from "@/components/app/AgentOnboarding";
import { onboardingCopy } from "@/lib/onboarding";
import { BankPage } from "@/components/app/ProfilePage";
import { WelcomePage } from "@/components/app/WelcomePage";
import { dashboardPage } from "@/lib/dashboard-navigation";
import { showPortal } from "@/lib/auth-portal";
import { SIMULATED_PAYMENT } from "@/lib/payment-simulation";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { demo?: boolean; view?: View; page?: MerchantPage; q?: string; channel?: string; terminal?: string; status?: string; from?: string; to?: string; mno?: string; uno?: string } =>
    ({
      ...(search["demo"] === true || search["demo"] === "true" ? { demo: true } : {}),
      ...(search["view"] === "agent" ? { view: "agent" as const } : {}),
      ...(typeof search["page"] === "string" && ["transactions", "payouts", "profile", "bank", "outlets", "refunds", "api", "merchants", "settlement", "board", "members", "admins", "settings", "onboarding", "cashier"].includes(search["page"]) ? { page: search["page"] as MerchantPage } : {}),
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
      { title: "TwinPay — 新加坡收单分账结算平台" },
      { name: "description", content: "Real-time split settlement, multi-currency balances and payouts for Singapore merchants: PayNow, Alipay+, Visa/Mastercard." },
      { property: "og:title", content: "TwinPay" },
      { property: "og:description", content: "Real-time split settlement for Singapore merchants." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { t, lang } = useI18n();
  const [merchantData] = Route.useLoaderData();
  const account = useAccountAccess();
  const c = accountCopy[lang];
  const search = Route.useSearch();
  const { view = "merchant" } = search;
  const page = dashboardPage(view, search.page ?? "overview");
  const allowed = DEVELOPMENT_MODE || (!account.checking && (!account.signedIn || !!account.data) && canAccessPage(account.data ?? null, view, page === "bank" ? "payouts" : page));
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setReady(true), []);

  const sim = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("simulate_payment", SIMULATED_PAYMENT);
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

  if (!account.checking && showPortal(account.signedIn, !!search.demo || !!search.view || !!search.page)) return <WelcomePage />;
  if (account.checking && !search.demo && !search.view && !search.page) return <div className="min-h-screen bg-auth-canvas" />;

  return (
    <div className="min-h-screen bg-background" data-ready={ready ? "true" : undefined}>
      <TopNav view={view} onMenu={() => setMenuOpen(true)} />
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}><SheetContent side="left" className="w-[82vw] max-w-[320px] p-0 pt-10"><SheetTitle className="sr-only">{lang === "en" ? "Menu" : "菜单"}</SheetTitle><SideNav mobile onNavigate={() => setMenuOpen(false)} view={view} page={page as MerchantPage} merchantName={merchantData.merchant.merchant_name} uen={merchantData.merchant.uen_number ?? "—"} /></SheetContent></Sheet>
      <div className="mx-auto flex max-w-[1600px]">
        <SideNav view={view} page={page as MerchantPage} merchantName={merchantData.merchant.merchant_name} uen={merchantData.merchant.uen_number ?? "—"} />
        <main className="mx-auto min-w-0 max-w-[1280px] flex-1 px-4 pb-32 pt-5 md:px-5 md:pt-8 lg:px-8">
          <h1 className="mb-5 text-xl md:mb-7 md:text-2xl font-semibold text-foreground">
            {page === "onboarding" ? onboardingCopy[lang].title : page === "admins" ? c.admins : page === "bank" ? t("navBank") : page === "profile" ? c.information : page === "api" ? c.api : view === "agent" ? t(page === "board" ? "agentBoard" : page === "merchants" ? "merchantsPricing" : page === "settlement" ? "settlement" : page === "settings" ? "backendSettings" : page === "cashier" ? "cashier" : "profit") : t(({ transactions: "navTx", payouts: "navPayout", outlets: "navOutlets", refunds: "navRefunds", api: "navApi" } as const)[page as "transactions"] ?? "navDashboard")}
          </h1>
          {!allowed ? <AccountAccessNotice {...(account.isError ? { retry: () => void account.refetch() } : {})} /> : page === "admins" ? <AccountSettings platform /> : view === "agent" ? (page === "board" ? <AgentBoard /> : page === "merchants" ? <AgentMerchants /> : page === "onboarding" ? <AgentOnboarding /> : page === "settlement" ? <AgentSettlement /> : page === "settings" ? <AgentSettings /> : page === "cashier" ? <AgentCashier /> : <AgentView />) : page === "transactions" ? <TransactionsPage /> : page === "payouts" ? <PayoutsPage /> : page === "bank" ? <BankPage /> : page === "profile" ? <AccountInformation /> : page === "outlets" ? <OutletsPage /> : page === "refunds" ? <RefundsPage /> : page === "api" ? <><p className="mb-4 border-l-2 border-warning pl-3 text-sm text-muted-foreground">{c.demoApi}</p><ApiKeysPage /></> : <MerchantDashboard />}
        </main>
      </div>
      <Dock
        view={view}
        onView={(v) => navigate({ search: v === "agent" ? { view: "agent", demo: true } : { demo: true } })}
        onSimulate={() => sim.mutate()}
        onSignOut={async () => {
          const result = await supabase.auth.signOut();
          if (result.error) { toast.error(lang === "en" ? "Sign out failed. Try again." : "退出未完成，请重试。"); return; }
          await qc.cancelQueries(); qc.clear();
          await navigate({ to: "/login", search: {}, replace: true });
        }}
        simulating={sim.isPending}
      />
    </div>
  );
}
