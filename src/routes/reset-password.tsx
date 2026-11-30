import { createFileRoute } from "@tanstack/react-router";
import { WelcomePage } from "@/components/app/WelcomePage";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "重置登录密码 — TwinPay" },
    { name: "description", content: "安全验证企业邮箱，重置 TwinPay 商户账户登录密码。" },
    { property: "og:title", content: "重置登录密码 — TwinPay" },
    { property: "og:description", content: "通过安全验证恢复 TwinPay 账户访问。" },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <WelcomePage initialMode="reset" />,
});
