# App components
- The business board shows no onboarding statistics; application counts stay behind the admin-only getOnboardingStats aggregate so private application data never reaches the public demo.
- Platform checkout (agent page cashier) is admin-side only, fixed to the demo merchant, and pays via simulate_payment so fees and ledger writes stay in the database.
