# ReviewJet setup

ReviewJet is a Vite React app plus a few Vercel functions in `api/`. Data and sign-in live in the
shared Glad To Build Supabase project. Each client business brings its own Twilio account.

## 1. Database (Supabase)

1. Read `supabase/migrations/20261214090000_reviewjet_core.sql`. It creates only `rj_*` tables and
   functions, and updates the two shared sign-up triggers (`ts_check_invite`, `ts_create_profile`)
   so ReviewJet clients can sign up without becoming TrendSync members.
2. Apply it in the Supabase SQL editor (or with the Supabase CLI).
3. Make yourself the ReviewJet admin, once, in the SQL editor:
   `insert into public.rj_admins (user_id) select id from auth.users where email = '<your email>';`
4. Supabase → Authentication → URL configuration: add the ReviewJet domain to Redirect URLs
   (for example `https://reviewjet.gladtobuild.tech/**`).

## 2. Vercel

Create a Vercel project from this repo (framework Vite, build `npm run build`, output `dist`) and
add these environment variables. Enter the secret ones yourself; never commit them.

| Name | Where | Secret |
|---|---|---|
| `VITE_SUPABASE_URL` | Production + Preview | no |
| `VITE_SUPABASE_ANON_KEY` | Production + Preview | no (public anon key) |
| `SUPABASE_URL` | Production + Preview | no |
| `SUPABASE_SERVICE_ROLE_KEY` | Production + Preview | **yes** (server functions only) |
| `RJ_ENCRYPTION_KEY` | Production + Preview | **yes**: 32 random bytes, base64. Make one with `openssl rand -base64 32`. Never change it after clients connect Twilio, or they must reconnect. |
| `RJ_PUBLIC_URL` | Production (and Preview with that preview's URL) | no: the exact public URL, e.g. `https://reviewjet.gladtobuild.tech` |
| `CRON_SECRET` | Production | **yes**: any long random string. Vercel sends it to the daily follow-up job; without it the job refuses to run. |
| `RJ_AUTO_FOLLOWUPS` | Production | no: set to `on` to let the daily job send follow-ups (11 AM Toronto, after each business's quiet hours). Leave unset to keep follow-ups manual. |
| `VITE_RJ_ASSISTANT` | Production + Preview | no: set to `on` only if you keep the Gemini assistant and the privacy policy names Google as a processor. Hidden otherwise. |

`RJ_PUBLIC_URL` must match the address Twilio calls, or webhook signatures fail.

## 3. A client business

1. Sign in as the admin, then Settings → "Invite a client": owner email, business name, plan.
2. The owner opens the site, picks "Create your account" with that email, confirms the email, signs in.
3. They fill in Settings: business name, contact line (CASL), Google Place ID, time zone.
4. In their Twilio Console they create a Messaging Service, add their registered number to it, then in
   ReviewJet Settings paste Account SID, Auth Token and the Messaging Service SID. ReviewJet checks
   them with Twilio and stores the token encrypted. It is never shown again in the browser.
5. In Twilio, Messaging Service → Integration → "Send a webhook": incoming messages to
   `<RJ_PUBLIC_URL>/api/twilio-inbound`. Keep Advanced Opt-Out on, and check that its opt-out
   keywords include REVOKE and OPTOUT. ReviewJet itself also treats "OPT OUT" with a space as a stop.
   Status callbacks are set per message automatically (`/api/twilio-status`).

## How sending works

`POST /api/send` (signed-in member only) refuses to text when: the number opted out, Twilio isn't
connected, the contact line or Place ID is missing, implied consent is older than 2 years, it is
between 9 PM and 8 AM in the business's time zone, a review was already sent for this visit,
a follow-up is early (3 days) or repeated, or the business hit 300 texts in 24 hours.
The daily job `/api/cron-followups` sends the one follow-up for review requests 3 to 10 days old
with no tap, reply or opt-out, through the same checks.
Offers need the Pro plan, a returning client, and express consent, at most once every 30 days.

Every text ends with the business name, the contact line, and "Reply STOP to opt out".
Links are `<RJ_PUBLIC_URL>/r/<code>`; a tap is counted (no IP or user agent stored) and redirects to
`https://search.google.com/local/writereview?placeid=<Place ID>`.
