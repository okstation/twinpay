# App components
- The business board shows no onboarding statistics; application counts stay behind the admin-only getOnboardingStats aggregate so private application data never reaches the public demo.
- Platform checkout (agent page cashier) is admin-side only, fixed to the demo merchant, and pays via simulate_payment so fees and ledger writes stay in the database.
- Record detail panels open through FloatingPanel (content-sized floating card) instead of a full-height Sheet, so the page behind stays readable and no empty strip is left below the content.
