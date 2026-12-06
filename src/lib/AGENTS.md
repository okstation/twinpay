# Callback analysis
- Keep callback inspection read-only and administrator-authorized on the server; demo navigation is not authentication.
- Verify original UTF-8 signing bytes with Web Crypto and server-held HMAC secrets or submitted public RSA keys; AI never decides cryptographic validity.
- Send only default-deny sanitized callback structures to the Gateway; consume typed streams fully and never automatically replay uncertain inference.
- Map owned merchant submissions through database triggers into private onboarding snapshots; save versioned mapping rules and review atomically in administrator RPCs so alternate screens cannot bypass completeness checks.
- Keep internal merchant activation separate from upstream connectivity; owned approvals never invent provider sub-merchant identifiers.
- Keep simulation channel counts and preset refunds server-validated, append atomically with capability checks, and calculate pro-rata fees in the isolated RPC; business-style export labels must never change live ledgers or merchant identity.
- Global simulation country/channel eligibility and versioned sample pricing are mirrored in global-regions and the private database preset catalog; only the isolated v3 RPC computes saved fees, refunds and pending balances, with country/mode/currency snapshots on each order.
