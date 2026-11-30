import { createContext, useContext, useState, type ReactNode } from "react";

export type Lang = "zh-Hans" | "en";

const dict = {
  merchantView: { "zh-Hans": "新加坡商户端视角", en: "SG merchant view" },
  agentView: { "zh-Hans": "代理商管理后端", en: "Agent console" },
  simulate: { "zh-Hans": "闪电模拟收款 500 SGD", en: "Simulate 500 SGD" },
  overview: { "zh-Hans": "总览", en: "Overview" },
  transactions: { "zh-Hans": "分账账单", en: "Split statements" },
  balances: { "zh-Hans": "多币种余额", en: "Balances" },
  fx: { "zh-Hans": "锁汇试算", en: "FX quote" },
  payouts: { "zh-Hans": "提现指令", en: "Payouts" },
  merchants: { "zh-Hans": "商户管理", en: "Merchants" },
  kyc: { "zh-Hans": "KYC 进件审核", en: "KYC review" },
  fees: { "zh-Hans": "费率与分账规则", en: "Fee rules" },
  profit: { "zh-Hans": "代理分润", en: "Agent profit" },
  available: { "zh-Hans": "可用余额", en: "Available" },
  pending: { "zh-Hans": "待结算", en: "Pending" },
  frozen: { "zh-Hans": "冻结", en: "Frozen" },
  recent: { "zh-Hans": "最近分账流水", en: "Recent split activity" },
  gross: { "zh-Hans": "交易额", en: "Gross" },
  fee: { "zh-Hans": "手续费", en: "Fee" },
  net: { "zh-Hans": "商户实收", en: "Net" },
  settled: { "zh-Hans": "已结算", en: "Settled" },
  comingSoon: { "zh-Hans": "模块即将上线", en: "Module coming next" },
  received: { "zh-Hans": "收款到账", en: "Payment received" },
  totalVolume: { "zh-Hans": "累计交易额", en: "Total volume" },
  activeMerchants: { "zh-Hans": "活跃商户", en: "Active merchants" },
  pendingKyc: { "zh-Hans": "待审核进件", en: "KYC in queue" },
  infoFlow: { "zh-Hans": "信息流与资金流分离 · 资金由持牌清结算机构托管", en: "Info & fund flows separated · funds held by licensed settlement partner" },
  allOutlets: { "zh-Hans": "全部门店", en: "All outlets" },
  outlet: { "zh-Hans": "门店", en: "Outlet" },
  terminal: { "zh-Hans": "终端", en: "Terminal" },
  feeNet: { "zh-Hans": "服务费净额", en: "Service fee (net)" },
  gst: { "zh-Hans": "GST 9%", en: "GST 9%" },
  gstNote: { "zh-Hans": "平台手续费含 9% GST，可直接入账", en: "Platform fees include 9% GST, ready for bookkeeping" },
} as const;

export type TKey = keyof typeof dict;

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: TKey) => string } | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("zh-Hans");
  return <Ctx.Provider value={{ lang, setLang, t: (k) => dict[k][lang] }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useI18n outside provider");
  return c;
}
