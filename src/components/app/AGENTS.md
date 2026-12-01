# App components
- Business-board onboarding statistics come from the admin-only getOnboardingStats aggregate; non-admin demo viewers see a sign-in notice, so private application counts never reach the public demo.
- Platform checkout (agent page cashier) is admin-side only, fixed to the demo merchant, and pays via simulate_payment so fees and ledger writes stay in the database.
