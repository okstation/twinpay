<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Keep sidebar visual groups in SideNav while preserving dashboard-navigation ordering and existing access filtering, so presentation changes cannot alter navigation permissions.
- Render merchant account controls and the sole API navigation entry in SideNav's bottom company menu using dashboard merchant data and existing owner checks; keep a divider above the footer and TopNav's language/platform controls separate to avoid duplicated menus.
- Merchant/agent views and merchant pages live on `/` as search params (`view`, `page`, filters) so the floating dock stays mounted.
- Writes go through SECURITY DEFINER RPCs (`simulate_payment`, `create_withdrawal`, `submit_merchant_application`, `approve_merchant`, `update_fee_config`, `settle_t1`, `confirm_payouts`, `update_merchant_phone`, `update_settlement_bank`, `add_outlet`) that compute fees/FX server-side; tables are closed to clients (demo stage, no sign-in yet).
- Fee/FX/split math mirrored in `src/lib/fx.ts`, `src/lib/split.ts`, `src/lib/gst.ts` with tests in `src/test/`; keep them in sync with the SQL functions.
- Payment orders snapshot service rates, fixed fees and service amounts; use these snapshots for historical breakdowns and exports so pricing edits cannot recalculate past payments. Combined pricing saves through `update_fee_config_with_service`, preserving the legacy RPC signature for compatibility.
- Platform fees are treated as GST-inclusive (9%) when showing net fee vs GST.
- Full KYC registration lives on `/register`; the login portal has a verified-email initial intake (never inside the merchant dashboard); I18nProvider sits in `__root.tsx` so every route shares one language context.
- Refunds live in `refund_orders`; merchants request them via `create_refund` RPC (status PROCESSING). Fee returned pro-rata, net deducted = refund − fee; failed refunds deduct nothing. Order status (paid/refunding/partial/refunded) is derived client-side in `src/lib/orders.ts`.
- Fee config changes are audited by the `merchant_fee_configs_audit` trigger into `fee_config_change_logs` (operator = JWT email or demo label), so every save path is logged without client code.
- Demo data reads go through server functions in `src/lib/merchant-data.functions.ts` (admin client, merchant view locked to the demo merchant); business tables have no public read policies.
- Transactions order details use FloatingPanel with local selection state and a highlighted parent row, matching refund details without expanding the table or mixing merchant information with fee breakdowns.
- Registration extensions and KYC documents are owner/admin protected; public demo reads must exclude owned applications, because real contact and identity documents cannot enter the unauthenticated demo.
- Merchant information expands inline; fee history is fetched by merchant ID and opened inside that merchant's pricing drawer, to avoid cross-merchant history mixing.
- Private account settings use authenticated server functions and owner/admin-scoped reads; email grants live in a separate account_members table so child accounts cannot escalate roles.
- Development presentation bypasses navigation gates only; real private data and writes retain server authorization, and demo applications stay in the current browser's query cache.
- Uploaded onboarding documents are append-only in merchant records and have no client delete policy, preserving submitted evidence.
- Validate per-category document counts in the shared application schema and submission RPC, and key document lists by storage path so multiple files of one category remain distinct.
- Use z.guid for legacy merchant IDs rather than strict RFC UUID validation so existing demo identifiers remain valid.
- Signed-out `/` shows the authentication portal; explicit dashboard search parameters retain demo access, which never constitutes authentication.
- Normalize obsolete or cross-view dashboard pages through dashboard-navigation before rendering, keeping platform and merchant surfaces separate.
- Email-link access uses the existing Cloud Auth identity and requires verification; login never auto-creates accounts, while registration may create them.
- Product events fire directly in existing user-action/mutation handlers with closed, non-personal schemas; registration completion means the application was saved, not approved.
- Bank account management uses manage_settlement_bank_account with atomic add/edit/delete and an ordered accounts list inside settlement_bank; mirror its first account at the root to preserve existing payout readers, and restrict anonymous writes to the fixed unowned demo merchant.

- Use ceramic-app surface/shadow tokens and a card-surface floating sidebar with a semantic outline/shadow; contained navigation keeps desktop menus visually grouped without diffuse shadows.
- Animate the sidebar selection with a scoped Motion shared layout and reduced-motion support; keep navigation ordering and access filtering independent of animation.
- Keep the dock simulation request in payment-simulation with fixed demo inputs; database RPCs remain the only source of fee calculations and ledger writes.
- Overview trends use actual daily payment totals, not invented balance history.
- Agent reports normalize FX snapshots to SGD using original base rates and keep pending totals by currency to prevent invalid sums.

- Initial portal intake uses an authenticated SECURITY DEFINER RPC with verified email, owner locking and idempotent return; preserve private owner/admin read paths.
- Password recovery accepts Cloud recovery links/codes, never local OTPs; keep its public reset page outside demo access.
- Tablet install is manifest-only PWA (public/manifest.webmanifest + icons, no service worker) so previews never serve stale caches; phones remain unsupported.
- Below 1024px (tablet portrait) SideNav collapses to an icon rail and Bento rows stack, keeping navigation order and access filtering unchanged.
- Below 768px (phone PWA) SideNav renders inside a left Sheet opened from TopNav, a global styles.css media rule stacks page grids (except grid-cols-2) and scrolls tables, and FloatingPanel becomes a bottom card; one nav component keeps ordering and access filtering identical.
- Follow src/lib/AGENTS.md for callback analysis boundaries; keep verification and AI advice separate to prevent unsafe writes.
