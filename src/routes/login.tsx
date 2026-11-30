import { createFileRoute } from "@tanstack/react-router";
import { WelcomePage } from "@/components/app/WelcomePage";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [
    { title: "欢迎登录 — LionPay Split" },
    { name: "description", content: "登录 LionPay Split 商户账户或平台管理后台，新商户可提交开户申请。" },
    { property: "og:title", content: "欢迎登录 — LionPay Split" },
    { property: "og:description", content: "商户收款、结算与平台管理的独立登录入口。" },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: WelcomePage,
});