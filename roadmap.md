# Roadmap
- [x] Singapore schema + demo data, LionPay Split brand, GST split, outlet filter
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

- [ ] Link merchant registration, expandable company/contact/documents, and per-merchant fee history.
