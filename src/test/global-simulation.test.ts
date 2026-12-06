import { describe, expect, it } from "vitest";
import { GLOBAL_REGIONS, GLOBAL_COUNTRIES, getCountry, eligibleChannels, countryChannels, presetCounts, sampleChannelPricing, presetPricing, simulationFees, currencyDecimals, rowsInCurrency, resolveReportCurrency } from "@/lib/global-regions";
import { previewSimulation, simulationDraftSchema, type SimulationDraft } from "@/lib/simulation-batch";
const base: SimulationDraft = {
 merchantName:"Global Merchant",merchantCode:"GLOBAL",uen:"REG123",contactName:"Owner",phone:"+15555555555",email:"merchant@example.com",bankName:"Bank",accountName:"Merchant",accountNo:"123456789",swift:"",currency:"USD",country:"US",paymentMode:"ONLINE",amountMode:"fixed",amountMin:500,amountMax:500,count:3,from:"2026-12-01",to:"2026-12-06",channels:["Visa · ONLINE","Mastercard · ONLINE"],channelCounts:{"Visa · ONLINE":2,"Mastercard · ONLINE":1},refundCount:1,refundPercent:25,refundReason:"订单取消",
};
const now = new Date("2026-12-06T13:00:00Z");
describe("全球独立收款规则",()=>{
 it("覆盖东南亚、北美、欧洲、澳洲、中东与南美",()=>{
  expect(GLOBAL_REGIONS.map(r=>r.id)).toEqual(["SEA","NA","EU","OC","ME","SA"]);
  expect(new Set(GLOBAL_COUNTRIES.map(c=>c.region))).toEqual(new Set(["SEA","NA","EU","OC","ME","SA"]));
 });
 it.each([["SG","SGD"],["US","USD"],["CA","CAD"],["MX","MXN"],["DE","EUR"],["GB","GBP"],["AU","AUD"],["NZ","NZD"],["AE","AED"],["SA","SAR"],["BR","BRL"],["CO","COP"]])("%s 默认收款币种为 %s",(code,currency)=>{expect(getCountry(code)?.currency).toBe(currency);});
 it("按国家推荐本地钱包，不串地区",()=>{
  expect(countryChannels("PH").some(r=>r.name==="GCash")).toBe(true);
  expect(countryChannels("BR").some(r=>r.name==="Pix")).toBe(true);
  expect(countryChannels("AE").some(r=>r.name==="BenefitPay")).toBe(false);
  expect(countryChannels("BH").some(r=>r.name==="BenefitPay")).toBe(true);
 });
 it("科威特KNET线上路径不重复且使用单一费率",()=>{const rows=countryChannels("KW","ONLINE").filter(r=>r.name==="KNET");expect(rows).toHaveLength(1);expect(rows[0]?.group).toBe("本地转账");});
 it("线上和POS笔数独立，退款按录入比例联动",()=>{
  const rows=previewSimulation({...base,paymentMode:"ALL",channels:["Visa · ONLINE","Visa · POS"],channelCounts:{"Visa · ONLINE":2,"Visa · POS":1}},42,now);
  expect(rows.filter(r=>r.mode==="ONLINE")).toHaveLength(2);
  expect(rows.filter(r=>r.mode==="POS")).toHaveLength(1);
  expect(rows.find(r=>r.refundAmount>0)?.refundAmount).toBe(125);
  expect(rows.every(r=>r.country==="US")).toBe(true);
 });
 it("全球输入必须提供渠道笔数",()=>{const {channelCounts,...input}=base;expect(()=>previewSimulation(input,42,now)).toThrow();});
 it("线上模式拒绝POS渠道",()=>{expect(()=>previewSimulation({...base,channels:["Visa · POS"],channelCounts:{"Visa · POS":3}},42,now)).toThrow();});
 it("本地钱包要求本币，切换跨境币种保留国际卡与手机钱包",()=>{
  expect(eligibleChannels("PH","USD","ALL").some(r=>r.name==="GCash")).toBe(false);
  expect(eligibleChannels("PH","PHP","ALL").some(r=>r.name==="GCash")).toBe(true);
  expect(eligibleChannels("PH","USD","ALL").some(r=>r.name==="Apple Pay")).toBe(true);
 });
 it("跨境币种不能强制生成本地钱包订单",()=>{expect(()=>previewSimulation({...base,country:"PH",channels:["GCash · ONLINE"],channelCounts:{"GCash · ONLINE":3}},42,now)).toThrow();});
 it("六区域预设均可生成稳定预览",()=>{
  for(const code of ["SG","US","DE","AU","AE","BR"]){const c=getCountry(code);if(!c) throw new Error(code);const counts=presetCounts(code,c.currency,"ALL");const input={...base,country:code,currency:c.currency,paymentMode:"ALL" as const,channels:Object.keys(counts),channelCounts:counts,count:Object.keys(counts).length};expect(previewSimulation(input,42,now)).toHaveLength(Object.keys(counts).length);}
 });
 it("默认单笔手续费以收款币种计价，不再锚定SGD换算",()=>{
  const row=countryChannels("SG").find(r=>r.key==="Visa · ONLINE");if(!row)throw new Error("Missing Visa");
  expect(sampleChannelPricing(row,"SGD")).toMatchObject({upstream:0.024,merchant:0.028,service:0.003,fixed:1,fx:0.002});
  expect(sampleChannelPricing(row,"USD").fixed).toBe(0.5);
  expect(sampleChannelPricing(row,"HKD").fixed).toBe(5);
  expect(sampleChannelPricing(row,"JPY").fixed).toBe(30);
  expect(sampleChannelPricing(row,"KRW").fixed).toBe(500);
  expect(sampleChannelPricing(row,"TWD").fixed).toBe(10);
 });
 it("Apple Pay不叠加另一份卡组织费用",()=>{
  const rows=countryChannels("US");const apple=rows.find(r=>r.key==="Apple Pay · ONLINE");const visa=rows.find(r=>r.key==="Visa · ONLINE");if(!apple||!visa)throw new Error("Missing card");expect(sampleChannelPricing(apple,"USD")).toEqual(sampleChannelPricing(visa,"USD"));
 });
 it("科威特收款与部分退款保留3位小数",()=>{
  const rows=previewSimulation({...base,country:"KW",currency:"KWD",amountMin:10.123,amountMax:10.123},42,now);expect(rows[0]?.amount).toBe(10.123);expect(rows.find(r=>r.refundAmount>0)?.refundAmount).toBe(2.531);
 });
 it("越南盾不接受小数收款金额",()=>{expect(()=>previewSimulation({...base,country:"VN",currency:"VND",amountMin:500.1},42,now)).toThrow();});
 it.each([["HK","HKD"],["JP","JPY"],["KR","KRW"],["TW","TWD"]] as const)("%s在东南亚选择组且默认币种为%s",(code,currency)=>{
  expect(getCountry(code)).toMatchObject({region:"SEA",currency});
  const counts=presetCounts(code,currency,"ALL");
  expect(previewSimulation({...base,country:code,currency,paymentMode:"ALL",channels:Object.keys(counts),channelCounts:counts,count:Object.keys(counts).length},42,now)).toHaveLength(Object.keys(counts).length);
 });
 it("线上和POS可以各自手输费率与固定费，并按原手续费比例退款",()=>{
  const pricing=presetPricing("HK","HKD","ALL");
  pricing["Visa · ONLINE"]={upstream:0.01,merchant:0.025,service:0.005,fixed:8,fx:0.002,version:"global-v2"};
  pricing["Visa · POS"]={upstream:0.008,merchant:0.015,service:0.003,fixed:2,fx:0.002,version:"global-v2"};
  const input={...base,country:"HK",currency:"HKD" as const,paymentMode:"ALL" as const,channels:["Visa · ONLINE","Visa · POS"],channelCounts:{"Visa · ONLINE":2,"Visa · POS":1},channelPricing:pricing};
  expect(simulationDraftSchema.safeParse(input).success).toBe(true);
  const online=pricing["Visa · ONLINE"];const pos=pricing["Visa · POS"];
  if(!online || !pos) throw new Error("Missing Visa pricing");
  expect(simulationFees(1000,250,online)).toEqual({fee:38,returned:9.5,net:721.5});
  expect(simulationFees(1000,0,pos).fee).toBe(20);
 });
 it("零单笔手续费可保存",()=>{const pricing=presetPricing("US","USD","ONLINE");const visa=pricing["Visa · ONLINE"];if(!visa)throw new Error("Missing Visa");visa.fixed=0;expect(simulationDraftSchema.safeParse({...base,channelPricing:pricing}).success).toBe(true);});
 it.each([NaN,-1,Infinity])("非法单笔费%s不能预览生成",fixed=>{const pricing=presetPricing("US","USD","ONLINE");const visa=pricing["Visa · ONLINE"];if(!visa)throw new Error("Missing Visa");visa.fixed=fixed;expect(simulationDraftSchema.safeParse({...base,channelPricing:pricing}).success).toBe(false);});
 it.each(["JPY","KRW"] as const)("%s收款与单笔费不接受小数",currency=>{expect(currencyDecimals(currency)).toBe(0);const country=currency==="JPY"?"JP":"KR";const pricing=presetPricing(country,currency,"ONLINE");const visa=pricing["Visa · ONLINE"];if(!visa)throw new Error("Missing Visa");visa.fixed=30.5;expect(simulationDraftSchema.safeParse({...base,country,currency,channelPricing:pricing}).success).toBe(false);expect(()=>previewSimulation({...base,country,currency,amountMin:500.5},42,now)).toThrow();});
 it("不同币种分别核对，不将PHP与USD混加",()=>{
  const rows=[{currency:"PHP",amount:500},{currency:"USD",amount:100}];
  expect(rowsInCurrency(rows,"PHP",r=>r.currency).reduce((s,r)=>s+r.amount,0)).toBe(500);
  expect(resolveReportCurrency(["PHP","USD"],"USD")).toBe("USD");
  expect(resolveReportCurrency(["BRL"],"USD")).toBe("BRL");
 });
});
