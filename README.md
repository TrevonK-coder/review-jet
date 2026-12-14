# ReviewJet

Texts local-business customers a one-tap Google review link after a visit, from the business's own
Twilio account (no SMS markup). Sold by Glad To Build. Canada and US first.

- App: Vite + React + TypeScript + Tailwind, Supabase Auth and Postgres (RLS per business)
- Server: Vercel functions in `api/` (sending, Twilio webhooks, tracked review links)
- Schema: `supabase/migrations/`

Setup: [docs/SETUP.md](docs/SETUP.md). Texting rules: [docs/COMPLIANCE.md](docs/COMPLIANCE.md).

```bash
npm ci
npm run dev     # needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local
npm run build
npm run lint
```

Never commit `.env*` files, the Supabase service-role key, Twilio tokens or `RJ_ENCRYPTION_KEY`.
`api/_lib.js` uses `crypto.createDecipheriv` on purpose (AES-GCM for stored Twilio tokens); it is not
the March malware pattern.
