import { z } from "zod";

export const onboardingSources = ["merchant_name", "merchant_code", "uen_number", "contact_name", "contact_email", "contact_phone", "registered_address", "registration_region", "business_type", "business_website", "settlement_bank.bank_name", "settlement_bank.account_name", "settlement_bank.account_no", "application_documents"] as const;
export const mappingRuleSchema = z.object({
  source: z.enum(onboardingSources),
  target: z.string().min(1).max(64).regex(/^[a-z][a-z0-9_]*$/).refine(value => !["constructor", "prototype", "__proto__"].includes(value)),
  required: z.boolean(),
});
export const mappingRulesSchema = z.array(mappingRuleSchema).min(1).max(14)
  .refine(rules => new Set(rules.map(rule => rule.source)).size === rules.length)
  .refine(rules => new Set(rules.map(rule => rule.target)).size === rules.length);
export type MappingRule = z.infer<typeof mappingRuleSchema>;
export const defaultMappingRules: MappingRule[] = [
  { source: "merchant_name", target: "legal_entity_name", required: true },
  { source: "merchant_code", target: "merchant_reference", required: true },
  { source: "uen_number", target: "registration_number", required: false },
  { source: "contact_email", target: "contact_email", required: true },
  { source: "contact_phone", target: "contact_phone", required: true },
  { source: "registration_region", target: "registration_region", required: false },
  { source: "settlement_bank.bank_name", target: "settlement_bank_name", required: false },
  { source: "settlement_bank.account_no", target: "settlement_account_no", required: false },
  { source: "application_documents", target: "kyc_documents", required: false },
];

export const onboardingStates = ["NEEDS_INFO", "REVIEW", "ACTIVE", "REJECTED"] as const;
export type OnboardingState = typeof onboardingStates[number];
export function mapOnboarding(merchant: Record<string, unknown>, rules: MappingRule[]) {
  const payload: Record<string, unknown> = {};
  const missing: string[] = [];
  for (const rule of mappingRulesSchema.parse(rules)) {
    let value: unknown = merchant;
    for (const part of rule.source.split(".")) {
      value = value && typeof value === "object" && !Array.isArray(value) && part in value ? Reflect.get(value, part) : null;
    }
    const empty = value == null || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && value.length === 0) || (typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0);
    payload[rule.target] = empty ? null : value;
    if (rule.required && empty) missing.push(rule.source);
  }
  return { payload, missing, state: missing.length ? "NEEDS_INFO" as const : "REVIEW" as const };
}

export function canActivateOnboarding(state: OnboardingState, missing: string[], isAdmin: boolean) {
  return isAdmin && state === "REVIEW" && missing.length === 0;
}

export const onboardingCopy = {
  "zh-Hans": {
    title: "商户入驻流程", received: "资料提交", mapped: "进件规则映射", review: "人工审核", activation: "审核通过后激活", all: "全部", NEEDS_INFO: "待补资料", REVIEW: "待审核", ACTIVE: "已激活", REJECTED: "已退回", demo: "演示流程", private: "真实申请 · 管理员可见", noRows: "暂无匹配的入驻申请", signIn: "登录平台主管理员后可查看真实商户提交的资料；演示流程不读取私人申请。", refresh: "刷新", previous: "上一页", next: "下一页", details: "查看进件", mapping: "进件规则映射", missing: "缺少必填字段", ready: "必填映射已完成", version: "规则版本", source: "TwinPay 字段", target: "上游映射字段", required: "必填", saveRules: "保存进件规则", confirmRules: "确认更新进件规则？", rulesNote: "保存后，尚未完成审核的申请会自动按新规则重新映射；已激活与已退回的记录保留原快照。", rulesSaved: "进件规则已保存", rulesInvalid: "映射字段需为不重复的小写英文标识，来源字段不可重复。", approve: "审核通过并激活", reject: "退回申请", confirmApprove: "确认审核通过并激活？", confirmReject: "确认退回该申请？", confirmCode: "输入商户编号确认", confirmReview: "确认已核验公司资料、联系方式、文件及进件字段", note: "审核备注 / 退回原因", cancel: "取消", confirm: "确认", activated: "商户已在 TwinPay 激活", rejected: "申请已退回", failure: "操作未完成，请刷新后检查权限、申请状态和规则版本。", upstreamNote: "激活仅代表 TwinPay 内部审核通过；上游报送、通道开通与真实子商户号仍待机构接口接通。", mappedPayload: "进件报文快照 · 未发送上游", reviewedAt: "审核时间", receivedAt: "提交时间", demoLoad: "载入演示申请", demoName: "Marina Trade 演示商户", editRules: "管理进件规则", back: "返回申请列表", count: "份申请", forbidden: "仅已登录的平台主管理员可以保存进件规则或审核真实申请。", docs: "提交文件", fields: "企业与联系资料", unsaved: "当前为演示规则，未保存到正式配置", demoApproved: "演示商户已激活，未写入真实业务数据", demoRejected: "演示申请已退回", ruleSettings: "前往后台设置", remapped: "资料提交后自动映射，缺少必填项时保持待补资料；映射完成后进入人工审核。",
  },
  en: {
    title: "Merchant onboarding", received: "Submitted", mapped: "Rule mapping", review: "Human review", activation: "Activate after approval", all: "All", NEEDS_INFO: "Needs information", REVIEW: "Awaiting review", ACTIVE: "Activated", REJECTED: "Returned", demo: "Demo workflow", private: "Private applications · administrators", noRows: "No matching applications", signIn: "Sign in as a platform administrator to view real submissions. The demo never reads private applications.", refresh: "Refresh", previous: "Previous", next: "Next", details: "Review application", mapping: "Onboarding rule mapping", missing: "Missing required fields", ready: "Required mapping complete", version: "Rule version", source: "TwinPay field", target: "Upstream field", required: "Required", saveRules: "Save onboarding rules", confirmRules: "Update onboarding rules?", rulesNote: "Pending applications are remapped automatically after saving. Activated and returned applications retain their original snapshots.", rulesSaved: "Onboarding rules saved", rulesInvalid: "Targets must be unique lowercase identifiers; sources must not repeat.", approve: "Approve & activate", reject: "Return application", confirmApprove: "Approve and activate merchant?", confirmReject: "Return this application?", confirmCode: "Enter merchant reference to confirm", confirmReview: "I reviewed company details, contacts, documents and mapped fields", note: "Review note / return reason", cancel: "Cancel", confirm: "Confirm", activated: "Merchant activated in TwinPay", rejected: "Application returned", failure: "Action unavailable. Refresh and check permissions, application state and rule version.", upstreamNote: "Activation means internal TwinPay approval only. Upstream submission, channel activation and a real sub-merchant ID require the provider integration.", mappedPayload: "Mapped snapshot · not sent upstream", reviewedAt: "Reviewed", receivedAt: "Submitted", demoLoad: "Load demo application", demoName: "Marina Trade demo merchant", editRules: "Manage onboarding rules", back: "Back to applications", count: "applications", forbidden: "Saving rules and reviewing real applications require a signed-in platform administrator.", docs: "Documents", fields: "Company & contact details", unsaved: "Demo rules, not saved to production configuration", demoApproved: "Demo merchant activated; no real business data changed", demoRejected: "Demo application returned", ruleSettings: "Open backend settings", remapped: "Submissions map automatically. Missing required fields remain awaiting information; complete mapping enters human review.",
  },
} as const;