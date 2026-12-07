# Roadmap
- [x] Localize simulation validation with actionable Chinese field messages, invalid-field highlighting/focus and safe-parse generation; existing merchants expose only missing required profile/bank fields for completion instead of trapping append flows. 54 targeted tests passed; 827px live preview verified blank-company/UEN messages, focus, valid 25-order preview and no runtime errors or writes.
- [x] Add channel group switches; closed groups excluded from totals, pricing validation and generated orders, with retained inputs on reopening. 58 tests passed; 827px generation/export/reload confirmed only 3 GrabPay orders, invalid closed-group pricing skipped; 390px switches/collapse/reopen verified with no overflow. Private synthetic validation merchant remains isolated.
- [x] Editable isolated per-channel ONLINE/POS pricing and local-currency fixed fees; HK/JP/KR/TW added to requested SEA selector. 48 tests passed; 827px HK/JPY creation, partial refunds, export/reload and 390px HK zero-fixed-fee append verified. Old fee snapshots retained; private synthetic validation merchants remain isolated, no real payments.
- [x] Global isolated simulations: six regions/34 countries, country/currency eligibility, online/POS exact counts, versioned sample pricing, preserved refunds/append and professional exports. 56 tests passed; six-region presets, 574px mobile Brazil POS creation/refund/refresh/exports, Kuwait ONLINE append and 3-decimal exports, BRL/KWD separation and 1440px board/preview verified. Fees remain illustrative, not provider quotations; verification merchants remain private synthetic datasets.
- [x] Extend isolated simulations with multiple merchant creation/append, exact per-channel counts and preset refunds; desktop and 574px mobile creation, full/partial refunds, merchant switching, append, refresh and SGD/USD separation verified; 24 regression tests passed. Private synthetic datasets remain isolated; original demo orders remain 48.
- [x] Use business-style identifiers and export fields without simulation labels; downloaded transaction/refund CSVs checked for exact channel counts, refund/order links and absence of generated simulation labels. Refund fee/net columns preserve four-decimal calculation precision; board excluded four refunded orders and showed eight eligible payments; pending reconciliation verified at 4244.875 SGD. Synthetic verification merchants remain in isolated storage only.
- [x] Replace the immediate lightning payment with a merchant/contact/bank/date/amount/channel editor and deterministic batch preview; no data is written before generation is authorized.
- [x] Create independent simulated merchants with capability-protected profiles, bank accounts, dated orders and pending balances; merchant/platform switching and refresh readback verified on desktop and 574px mobile with SGD/HKD, five channels, 45 passing tests; original demo orders remained 48. Synthetic datasets do not execute real settlement, withdrawals or upstream payments.
- [x] Unify FX preview, split details and merchant pricing with the shared content-sized floating panel; 22 regression tests passed. Desktop/tablet FX edits, pricing previews, history, merchant-code confirmation and closing verified without writes. Split details now use the same panel but currently have no mounted page entry, so live interaction remains unavailable.
- [x] Consolidate merchant API settings into a bottom-company-menu developer center with API credentials/IP allowlist and Webhook settings/delivery-log tabs; 22 navigation/access tests passed. Desktop verified menu entry, tab switching, local demo URL save confirmation, retained tab state, payload dialog and platform isolation; no overflow/runtime errors. Real API/Webhook service remains unconnected.
- [x] Add platform onboarding flow with automatic private application mapping, persisted backend mapping rules and authorized review-to-activation; 43 tests passed, temporary verified applicant submitted through portal, administrator read mapped snapshot, confirmed activation and reloaded ACTIVE state in onboarding and merchant lists. Non-admin private reads denied; upstream connectivity remains blocked on provider documentation/credentials.
- [x] Add reusable administrator-only callback verification and AI event/field analysis in upstream settings; 33 tests passed, temporary signed-in administrator verified RSA sample, real AI payment classification and tampered-amount rejection; anonymous submissions disabled, no runtime errors. HMAC real credential and provider-specific signing rules remain unconfigured until upstream documentation is supplied.
- [x] Add platform sidebar backend settings for upstream credentials, reserved callbacks, onboarding mapping and demonstrable communication logs; 20 navigation/permission tests passed, desktop save confirmation, IP removal, sample retry and overflow checks passed. Real upstream activation waits for provider documentation and server-held credentials.
- [x] Remove standalone sidebar settings/API entries and retain the upper/lower divider; 1826×1275 desktop check opened API through the bottom company menu with no runtime errors, seven navigation tests passed.
- [x] Move merchant company identity to sidebar header/footer, restore merchant information below the company heading, and add bottom settings while preserving access checks; desktop navigation/account menu and platform isolation verified, eight tests passed.
- [x] Restore transaction table card corner clipping and visible, subtle column resize handles; 1826×1275 and 1440×900 desktop checks confirmed 230→300px drag, detail expansion/collapse, no runtime errors and three passing order tests.
- [x] Separate expanded merchant order details from adjacent transactions with a selected-row tint, framed detail panel and scoped top/bottom rules; expand/switch/collapse verified at 1826×1275 and 1440×900, three order tests passed.
- [x] Contain the left navigation in a crystal-white floating panel; agent board and merchant menu switching verified at 1826×1275/1440×900 with no overflow or runtime errors; six navigation tests passed.
- [x] Apply the selected crystal-white palette, crisp card/side edges and clearer text; merchant/platform navigation and 1826×1275/1440×900 desktop views verified, seven navigation tests passed.
- [x] Brighten desktop surfaces, clarify dashboard card outlines and enlarge sidebar text to 16px; merchant/agent navigation, matching highlight bounds, sampled spring overshoot, reduced motion and 1826×1275/1440×900 layouts verified; seven regression tests passed.
- [x] Apply reference-style mist sidebar, white capsule selection and lower/spaced menu placement; neutral content colors and merchant/platform navigation verified at 1975×1275, seven regression tests passed.
- [x] Remove sidebar group captions and apply the selected maritime/indigo semantic palette throughout merchant, platform, login and registration surfaces; desktop appearance/menu switching verified at 1975×1275, six navigation tests passed.
- [x] Replace floating/centered sidebar with integrated edge-aligned desktop navigation; merchant/platform menu clicks and active states verified at 1975×1275 and 1440×900, six navigation regression tests passed.
- [x] Restyle desktop sidebar with vertically balanced business groups, clearer active states and existing fund-flow disclosure; merchant/platform navigation verified at 1975×1275, seven regression tests passed.
- [x] Add persistent bank accounts with separate add/edit actions, confirmed deletion, and coordinated desktop account list/details; desktop save, edit, cancellation, deletion and reload readback verified.
- [x] Open development demo pages without login or manager/subaccount setup; keep real private data protected; unsigned-in local registration and document readback verified.
- [x] Support five files each for business proof, premises photos and bank statements; signed-in submission of 15 files, owner-page readback and mobile layout verified.
- [x] Singapore schema + demo data, TwinPay brand, GST split, outlet filter
- [x] Merchant Dashboard: black balance card (SGD/USD), pending/frozen cards, quick actions, 7-day POS vs online area chart, channel donut, latest 5 tx → split drawer
- [x] Wise-style FX & payout drawer (60s lock, writes withdrawal_orders, available → frozen)
- [x] Transactions center: outlet/terminal/status filters, CSV export, split-flow drawer
- [x] Transactions page rebuilt per WishPay screenshot: advanced filters, 6 stat cards, 13 columns, refund request dialog
- [x] KYC & Outlets page + new merchant application form (PENDING)
- [x] Agent console: profit overview, merchants & pricing drawer, T+1 settlement & payout simulator
- [x] Add combined percentage + fixed service fee configuration and verify payment deductions, merchant net, agent profit, projections, refunds and exports.
- [ ] Persist private API credentials/settings with sign-in and owner-only access.
- [ ] Build signed sandbox order/query/refund APIs, replay protection and request logs.
- [ ] Verify configuration and sandbox payment/refund flows end-to-end.
- [ ] Connect production payments and external callbacks (waiting for upstream documentation and merchant authorization).
- [x] Agent business board (KPIs, 14-day trend, channels, top merchants).
- [x] Fee save safety: change diff + type merchant code; API page: RESET to regenerate key, confirm IP removal and webhook changes.
- [x] Fee inputs hand-typed only (no spinner arrows) across rate fields and projections.

- [x] Link merchant registration, expandable company/contact/documents, and per-merchant fee history.
- [x] Move merchant information/API to account menu with owner-only access.
- [x] Persist merchant subaccounts and platform member permissions with checkbox settings.
- [x] Make uploaded onboarding documents non-deletable.
- [x] Configure confirmed-email platform administrator assignment.
- [ ] Activate formal platform administrator only when moving beyond the current open development demo (deferred by user).
- [x] Adjust bank/company navigation, remove merchant child-account entry, separate platform header, and add welcome/login with registration entry; desktop/mobile navigation verified.
- [x] Unify login/registration with verified email and instrument login attempts, registration start, submission and completion; 20 tests passed, four event schemas validated.
- [x] Repair existing submit_merchant_application_details ambiguous document alias (SQLSTATE 42702); function recreated with a distinct alias in migration 0020 and re-applied in 0021.
- [x] Keep 法人 / 董事护照 (director passport) as an independent onboarding document among 8 categories, with 简体/EN labels.
- [x] Verify successful application submission/readback end-to-end with a signed-in test email account; 15 files saved and displayed on the owner's information page.
- [ ] Verify formal email-link delivery and return sign-in when login is re-enabled (deferred during development).

## Private-bank visual reconstruction
- [x] Unify seamless canvas, ceramic surfaces, capsule controls and borderless tables throughout existing screens; desktop views verified at 1826×1275 and 1440×900.
- [x] Rebuild the funded merchant overview with SGD/USD selection and six latest real transactions.
- [x] Verify 500 SGD Alipay+ simulation, balance readback and desktop navigation; net 485 SGD persisted and appeared after refresh.
- [ ] Apply remaining four-page specifications (waiting for the message truncated after Transactions).

## Agent pages follow-up
- [x] Complete agent financial overview and per-order snapshot comparison without dropping combined service fees; mixed-currency reporting tests added.
- [x] Complete merchant UEN/phone/KYC list, existing approval RPC and safe dynamic pricing preview; illustrative 2.2%/2.5% and monthly 300+300 verified without overwriting saved fees. Approval RPC initialization inspected; no existing pending demo merchant was available for activation testing.
- [x] Verify demo T+1 settlement and payout receipt control loops with database and UI readback; four pending orders cleared, 1,942.50 SGD released, 10 SGD demo withdrawal confirmed and frozen balance returned to zero; 65 tests passed.

## Authentication portal refresh
- [x] Replace login with wide desktop brand/FX visual and Microsoft YaHei typography; desktop 1826×1275 and 1440×900 verified.
- [x] Add password login, verified-email private merchant intake, password recovery and demo entry; real password login, PENDING owner readback, idempotent submission and anonymous read rejection verified.
- [x] Show authentication portal on signed-out home and add dock logout; merchant/agent demo round trips verified; 71 tests passed.
- [ ] Verify actual recovery email delivery and code-to-new-password flow (requires receiving the test email; privileged link minting is prohibited).
