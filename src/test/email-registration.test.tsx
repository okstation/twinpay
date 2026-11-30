import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RegistrationAccess } from "@/components/app/RegistrationAccess";
import { ApplicationForm } from "@/components/app/ApplicationForm";

const mocks = vi.hoisted(() => ({ otp: vi.fn(), submit: vi.fn(), getUser: vi.fn(), getSession: vi.fn(), track: vi.fn(), development: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInWithOtp: mocks.otp, getUser: mocks.getUser, getSession: mocks.getSession } } }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.submit }));
vi.mock("@/lib/merchant-application.functions", () => ({ submitMerchantDetails: {} }));
vi.mock("@/lib/development-mode", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/development-mode")>(), get DEVELOPMENT_MODE() { return mocks.development; } }));
vi.mock("@/lib/merchant-queries", () => ({ CURRENT_MERCHANT_CODE: "DEMO", merchantDashboardQuery: () => ({ queryKey: ["demo-baseline"], queryFn: async () => ({ merchant: { id: "demo", merchant_name: "Demo Merchant" } }) }) }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock("@/lib/i18n", () => ({ useI18n: () => ({ t: (key: string) => key, lang: "zh-Hans" }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
function mount(element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.development = false;
  window.__lovableEvents = { track: mocks.track };
  mocks.otp.mockResolvedValue({ error: null });
  mocks.getUser.mockResolvedValue({ data: { user: null } });
});
afterEach(() => { cleanup(); delete window.__lovableEvents; });
describe("Email-only access", () => {
  it("logs in through email without silently creating an account", async () => {
    mount(<RegistrationAccess welcome accountType="agent" />);
    fireEvent.change(screen.getByLabelText("主管理邮箱"), { target: { value: "Admin@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "发送登录链接" }));
    await waitFor(() => expect(mocks.otp).toHaveBeenCalledWith({ email: "admin@example.test", options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/login` } }));
    expect(mocks.track).toHaveBeenCalledWith("project.login_attempt", { account_type: "agent", method: "email_link" });
  });
  it("registers through verified email and allows account creation", async () => {
    mount(<RegistrationAccess />);
    fireEvent.change(screen.getByLabelText("主管理邮箱"), { target: { value: "merchant@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "验证邮箱并注册" }));
    await waitFor(() => expect(mocks.otp).toHaveBeenCalledWith({ email: "merchant@example.test", options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/register` } }));
    expect(mocks.track).not.toHaveBeenCalledWith("project.registration_completed", expect.anything());
  });
  it("counts registration start once when email is first filled", () => {
    mount(<ApplicationForm />);
    const email = screen.getByLabelText("主管理邮箱");
    fireEvent.change(email, { target: { value: "m@example.test" } });
    fireEvent.change(email, { target: { value: "merchant@example.test" } });
    expect(mocks.track.mock.calls.filter(([event]) => event === "project.registration_started")).toHaveLength(1);
  });
});
describe("Application funnel", () => {
  async function fill() {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "test-user", email: "merchant@example.test" } } });
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "test-user", email: "merchant@example.test" } } } });
    mount(<ApplicationForm />);
    await waitFor(() => expect(screen.getByLabelText("companyName", { exact: false })).toBeEnabled());
    for (const [id, value] of Object.entries({ name: "Example Pte Ltd", uen: "202419882K", phone: "91234567", contact_name: "Test Merchant", contact_email: "merchant@example.test", registered_address: "10 Test Street Singapore" })) {
      const input = document.getElementById(id);
      if (!input) throw new Error(`Missing field ${id}`);
      fireEvent.change(input, { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "modePOS" }));
    fireEvent.click(screen.getByRole("button", { name: /^submit$/ }));
  }
  it("records completion only after the application is saved", async () => {
    mocks.submit.mockResolvedValue("M-TEST");
    await fill();
    await waitFor(() => expect(mocks.track).toHaveBeenCalledWith("project.registration_completed", { method: "email" }));
    expect(mocks.track).toHaveBeenCalledWith("project.registration_submitted", { result: "success", document_count: 0 });
  });
  it("records failed submission without a completion", async () => {
    mocks.submit.mockRejectedValue(new Error("Submission failed"));
    await fill();
    await waitFor(() => expect(mocks.track).toHaveBeenCalledWith("project.registration_submitted", { result: "failed", document_count: 0 }));
    expect(mocks.track.mock.calls.some(([event]) => event === "project.registration_completed")).toBe(false);
  });
});

describe("Development registration", () => {
  it("allows unsigned-in registration, keeps it local and never records real completion", async () => {
    mocks.development = true;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(<QueryClientProvider client={client}><ApplicationForm /></QueryClientProvider>);
    for (const [id, value] of Object.entries({ name: "Demo Trading Pte Ltd", uen: "202419882K", phone: "91234567", contact_name: "Demo Contact", contact_email: "demo@example.test", registered_address: "10 Demo Street Singapore" })) {
      const input = document.getElementById(id);
      if (!input) throw new Error(`Missing field ${id}`);
      expect(input).toBeEnabled();
      fireEvent.change(input, { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "modePOS" }));
    fireEvent.click(screen.getByRole("button", { name: /^submit$/ }));
    await waitFor(() => expect(client.getQueryData<{ merchant_name: string }[]>(["development-applications"])?.[0]?.merchant_name).toBe("Demo Trading Pte Ltd"));
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.otp).not.toHaveBeenCalled();
    expect(mocks.track).not.toHaveBeenCalledWith("project.registration_completed", expect.anything());
  });
});
