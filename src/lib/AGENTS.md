# Callback analysis
- Keep callback inspection read-only and administrator-authorized on the server; demo navigation is not authentication.
- Verify original UTF-8 signing bytes with Web Crypto and server-held HMAC secrets or submitted public RSA keys; AI never decides cryptographic validity.
- Send only default-deny sanitized callback structures to the Gateway; consume typed streams fully and never automatically replay uncertain inference.