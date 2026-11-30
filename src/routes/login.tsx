import { createFileRoute } from "@tanstack/react-router";
import { WelcomePage } from "@/components/app/WelcomePage";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { mode?: "register"; reset?: boolean } => ({
    ...(search["mode"] === "register" ? { mode: "register" as const } : {}),
    ...(search["reset"] === true || search["reset"] === "true" ? { reset: true } : {}),
  }),
  head: () => ({ meta: [
    { title: "欢迎登录 — TwinPay" },
    { name: "description", content: "登录 TwinPay 商户账户或平台管理后台，新商户可提交开户申请。" },
    { property: "og:title", content: "欢迎登录 — TwinPay" },
    { property: "og:description", content: "商户收款、结算与平台管理的独立登录入口。" },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: LoginPage,
});
function LoginPage() {
  const search = Route.useSearch();
  return <WelcomePage initialMode={search.mode ?? "login"} resetNotice={search.reset ?? false} />;
}
