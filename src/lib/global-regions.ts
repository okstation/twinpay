/** Versioned simulation presets only; availability and prices are not provider offers. */
export const GLOBAL_REGIONS = [
  { id: "SEA", name: "东南亚" }, { id: "NA", name: "北美" }, { id: "EU", name: "欧洲" },
  { id: "OC", name: "澳洲 / 大洋洲" }, { id: "ME", name: "中东" }, { id: "SA", name: "南美" },
] as const;
export const GLOBAL_CURRENCIES = ["SGD","USD","CNY","HKD","JPY","KRW","TWD","MYR","PHP","IDR","THB","VND","CAD","MXN","EUR","GBP","CHF","PLN","SEK","NOK","DKK","AUD","NZD","AED","SAR","QAR","BHD","KWD","OMR","BRL","ARS","CLP","COP","PEN","UYU"] as const;
export type GlobalCurrency = typeof GLOBAL_CURRENCIES[number];
export type PaymentMode = "ONLINE" | "POS";
export type GlobalCountry = { code: string; name: string; region: typeof GLOBAL_REGIONS[number]["id"]; currency: GlobalCurrency; wallets: string[]; bankOnline: string[]; bankPos: string[]; localCards: string[] };
const country = (code: string, name: string, region: GlobalCountry["region"], currency: GlobalCurrency, wallets: string[] = [], bankOnline: string[] = [], bankPos: string[] = [], localCards: string[] = []): GlobalCountry => ({ code, name, region, currency, wallets, bankOnline, bankPos, localCards });
export const GLOBAL_COUNTRIES: GlobalCountry[] = [
  country("SG","新加坡","SEA","SGD",["GrabPay"],["PayNow QR"],["PayNow QR"],["NETS"]),
  country("MY","马来西亚","SEA","MYR",["Touch 'n Go","GrabPay","Boost"],["DuitNow QR","FPX"],["DuitNow QR"]),
  country("PH","菲律宾","SEA","PHP",["GCash","Maya"],["QR Ph"],["QR Ph"]),
  country("ID","印度尼西亚","SEA","IDR",["GoPay","OVO","DANA","ShopeePay"],["QRIS"],["QRIS"]),
  country("TH","泰国","SEA","THB",["TrueMoney"],["PromptPay"],["PromptPay"]),
  country("VN","越南","SEA","VND",["MoMo","ZaloPay"],["VietQR"],["VietQR"]),
  country("HK","香港","SEA","HKD",["AlipayHK","WeChat Pay HK","PayMe"],["FPS 转数快"],["FPS 转数快"],["Octopus","EPS"]),
  country("JP","日本","SEA","JPY",["PayPay","Rakuten Pay","au PAY"],["Pay-easy"],[],["Suica / PASMO"]),
  country("KR","韩国","SEA","KRW",["Kakao Pay","Naver Pay","Toss Pay"],["虚拟账号转账"],[],["BC Card","KB Card"]),
  country("TW","台湾","SEA","TWD",["LINE Pay","JKOPAY","PXPay"],["TWQR","ATM 虚拟账号"],["TWQR"],["Taiwan Pay"]),
  country("US","美国","NA","USD",["PayPal","Venmo","Cash App Pay"],["ACH Direct Debit"],[],["Discover"]),
  country("CA","加拿大","NA","CAD",["PayPal"],["Interac e-Transfer"],[],["Interac"]),
  country("MX","墨西哥","NA","MXN",["Mercado Pago"],["SPEI","OXXO Pay"]),
  country("DE","德国","EU","EUR",["PayPal"],["SEPA Direct Debit","Pay by Bank"],[],["girocard"]),
  country("FR","法国","EU","EUR",["PayPal"],["SEPA Direct Debit"],[],["Cartes Bancaires"]),
  country("NL","荷兰","EU","EUR",["PayPal"],["iDEAL","SEPA Direct Debit"]),
  country("IT","意大利","EU","EUR",["PayPal","Satispay"],["SEPA Direct Debit"]),
  country("ES","西班牙","EU","EUR",["PayPal","Bizum"],["SEPA Direct Debit"]),
  country("GB","英国","EU","GBP",["PayPal"],["Pay by Bank"]),
  country("CH","瑞士","EU","CHF",["TWINT"],["Pay by Bank"]),
  country("PL","波兰","EU","PLN",["BLIK"],["Przelewy24"]),
  country("SE","瑞典","EU","SEK",["Swish"],["Pay by Bank"]),
  country("NO","挪威","EU","NOK",["Vipps"],["Pay by Bank"]),
  country("DK","丹麦","EU","DKK",["MobilePay"],["Pay by Bank"]),
  country("AU","澳大利亚","OC","AUD",["PayPal"],["PayID","BPAY"],[],["eftpos"]),
  country("NZ","新西兰","OC","NZD",["PayPal"],["Account2Account"],[],["EFTPOS NZ"]),
  country("AE","阿联酋","ME","AED",[],["Aani"],["Aani"],["Jaywan"]),
  country("SA","沙特阿拉伯","ME","SAR",["stc pay"],[],[],["Mada"]),
  country("QA","卡塔尔","ME","QAR",[],[],[],["NAPS"]),
  country("BH","巴林","ME","BHD",["BenefitPay"],["Fawri+"],["Fawri+"],["BENEFIT"]),
  country("KW","科威特","ME","KWD",[],["KNET"],[],["KNET"]),
  country("OM","阿曼","ME","OMR",[],[],[],["OmanNet"]),
  country("BR","巴西","SA","BRL",["Mercado Pago","PicPay"],["Pix","Boleto"],["Pix"],["Elo","Hipercard"]),
  country("AR","阿根廷","SA","ARS",["Mercado Pago","MODO"],["Transferencias 3.0"],["Transferencias 3.0"]),
  country("CL","智利","SA","CLP",["Mercado Pago"],["Webpay Plus"]),
  country("CO","哥伦比亚","SA","COP",["Nequi","Daviplata"],["PSE","Bre-B"],["Bre-B"]),
  country("PE","秘鲁","SA","PEN",["Yape","Plin"],[],[]),
  country("UY","乌拉圭","SA","UYU",["Mercado Pago"],["Bank Transfer"]),
];
export const getCountry = (code: string) => GLOBAL_COUNTRIES.find(item => item.code === code);
export const CHANNEL_GROUPS = ["国际卡", "手机钱包", "跨境钱包", "本地钱包", "本地转账", "本地卡"] as const;
export type GlobalChannel = { key: string; name: string; mode: PaymentMode; group: typeof CHANNEL_GROUPS[number]; settlementCurrency: GlobalCurrency | null; underlying: string | null };
export function countryChannels(code: string, mode: PaymentMode | "ALL" = "ALL"): GlobalChannel[] {
  const c = getCountry(code);
  if (!c) return [];
  const rows: GlobalChannel[] = [];
  const add = (name: string, group: GlobalChannel["group"], modes: PaymentMode[], local = false, underlying: string | null = null) => {
    for (const m of modes) if ((mode === "ALL" || mode === m) && !rows.some(row => row.key === `${name} · ${m}`)) rows.push({ key: `${name} · ${m}`, name, mode: m, group, settlementCurrency: local ? c.currency : null, underlying });
  };
  for (const name of ["Visa","Mastercard","JCB","American Express"]) add(name,"国际卡",["ONLINE","POS"]);
  for (const name of ["Apple Pay","Google Pay"]) add(name,"手机钱包",["ONLINE","POS"],false,"Visa");
  for (const name of ["Alipay","Alipay+","WeChat Pay","云闪付"]) add(name,"跨境钱包",["ONLINE","POS"]);
  for (const name of c.wallets) add(name,"本地钱包",["ONLINE","POS"],true);
  for (const name of c.bankOnline) add(name,"本地转账",["ONLINE"],true);
  for (const name of c.bankPos) add(name,"本地转账",["POS"],true);
  for (const name of c.localCards) add(name,"本地卡", ["NETS","Interac","girocard","eftpos","EFTPOS NZ","NAPS","OmanNet","Octopus","EPS","Suica / PASMO"].includes(name) ? ["POS"] : ["ONLINE","POS"],true);
  return rows;
}
// Illustrative FX used only for reporting snapshots, never to derive fixed fees.
export const SAMPLE_FX_PER_SGD: Record<GlobalCurrency, number> = { SGD:1,USD:0.74,CNY:5.38,HKD:5.75,JPY:110,KRW:1000,TWD:24,MYR:3.3,PHP:43,IDR:12000,THB:25,VND:19000,CAD:1,MXN:15,EUR:0.7,GBP:0.58,CHF:0.65,PLN:3,SEK:8,NOK:8,DKK:5.2,AUD:1.1,NZD:1.2,AED:2.72,SAR:2.78,QAR:2.7,BHD:0.28,KWD:0.23,OMR:0.285,BRL:4,ARS:800,CLP:700,COP:3000,PEN:2.8,UYU:30 };
export const SAMPLE_FIXED_FEES: Record<GlobalCurrency, number> = { SGD:1,USD:0.5,CNY:2,HKD:5,JPY:30,KRW:500,TWD:10,MYR:1,PHP:10,IDR:2000,THB:5,VND:3000,CAD:0.5,MXN:3,EUR:0.3,GBP:0.2,CHF:0.3,PLN:1,SEK:2,NOK:2,DKK:2,AUD:0.3,NZD:0.3,AED:1,SAR:1,QAR:1,BHD:0.1,KWD:0.1,OMR:0.1,BRL:1,ARS:100,CLP:100,COP:500,PEN:0.5,UYU:5 };
export const currencyDecimals = (currency: string) => ["IDR","VND","JPY","KRW","CLP"].includes(currency) ? 0 : ["BHD","KWD","OMR"].includes(currency) ? 3 : 2;
export type SimulationPricing = { upstream: number; merchant: number; service: number; fixed: number; fx: number };
export function sampleChannelPricing(row: GlobalChannel, currency: GlobalCurrency) {
  const card = row.group === "国际卡" || row.group === "手机钱包";
  const upstream = row.group === "本地转账" ? 0.004 : row.group === "本地卡" ? 0.008 : card ? (row.mode === "POS" ? 0.018 : 0.024) + (row.name === "American Express" ? 0.006 : 0) : 0.015;
  return { upstream, merchant: upstream + 0.004, service: 0.003, fixed: SAMPLE_FIXED_FEES[currency], fx: 0.002, version: "global-v2" };
}
export function presetPricing(code: string, currency: GlobalCurrency, mode: PaymentMode | "ALL") {
  return Object.fromEntries(eligibleChannels(code, currency, mode).map(row => [row.key, sampleChannelPricing(row, currency)]));
}
export function simulationFees(amount: number, refundAmount: number, pricing: SimulationPricing) {
  const round = (value: number) => Math.round(value * 10000) / 10000;
  const fee = round(amount * pricing.merchant) + round(amount * pricing.service + pricing.fixed);
  const returned = refundAmount > 0 ? round(fee * refundAmount / amount) : 0;
  return { fee, returned, net: amount - fee - refundAmount + returned };
}
export function eligibleChannels(code: string, currency: GlobalCurrency, mode: PaymentMode | "ALL") {
  return countryChannels(code,mode).filter(row => !row.settlementCurrency || row.settlementCurrency === currency);
}
export function presetCounts(code: string, currency: GlobalCurrency, mode: PaymentMode | "ALL") {
  return Object.fromEntries(eligibleChannels(code,currency,mode).map(row => [row.key, 1]));
}
export function marketSnapshot(value: unknown) {
  const row = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const field = (key: string) => typeof row[key] === "string" ? row[key] : "";
  return { country: field("country_code"), region: field("region_code"), mode: field("terminal_type"), method: field("payment_method") || field("channel_code"), version: field("pricing_version"), fixedCurrency: field("fixed_fee_currency") || field("tx_currency") };
}
export function resolveReportCurrency(currencies: string[], selection: string | null, fallback = "SGD") {
  return selection && currencies.includes(selection) ? selection : currencies[0] ?? fallback;
}
export function rowsInCurrency<T>(rows: T[], currency: string, getCurrency: (row: T) => string) {
  return rows.filter(row => getCurrency(row) === currency);
}
