# Texting rules for Canada and the US (checklist for Glad To Build)

Not legal advice. Checked against Twilio and carrier guidance in December 2026; re-check before launch.

## Phone number: pick one per client

| Option | Texts to | Registration | Notes |
|---|---|---|---|
| **Toll-free number (recommended)** | Canada + US | Toll-Free Verification in Twilio | Twilio recommends short code or verified toll-free for A2P traffic to Canada. One process covers both countries. Since 17 Feb 2026 a business registration number is required (US: EIN; Canada: Business Number); sole proprietors go to manual review. Unverified numbers are blocked. |
| 10DLC local number | US (and Canada) | A2P 10DLC Brand + Campaign | Required for any US recipients. Canadian numbers bought on/after 26 Mar 2025 texting Canadians also need A2P or identity verification. |
| Short code | Canada + US | Carrier approval | 12 to 16 weeks in Canada. Overkill for one shop. |

Start registration early: approval can take days to weeks. Every submission needs:
- the business's legal name, address and BRN/EIN exactly as registered,
- a sample message (use the review request text from Settings, including the STOP line),
- proof of opt-in: the business's ReviewJet sign-up page `https://reviewjet.gladtobuild.tech/join/<business id>` (Settings → Customer sign-up link), plus a photo of the counter QR,
- privacy policy: `https://reviewjet.gladtobuild.tech/privacy` (says mobile numbers and SMS consent are not shared with third parties),
- SMS terms: `https://reviewjet.gladtobuild.tech/sms-terms`.

## Consent

- **Express** ("Yes, text me"): needed for offers and promotions. Record how and when (ReviewJet stores
  `consent`, `consent_note`, `consent_at`, and who logged it).
- **Implied** (CASL existing business relationship): a purchase in the last 2 years. ReviewJet allows
  review requests only, and blocks sending once 2 years pass without a visit.
- In the US, treat review requests as needing the customer's agreement to receive texts too (TCPA).
  Ask at checkout; that is the "express" option in ReviewJet.

## Every message

- Says who sent it (business name) and how to reach them (contact line: mailing address plus phone,
  email or website). ReviewJet adds both automatically and won't send without the contact line.
- Says how to stop: "Reply STOP to opt out." STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT, OPT OUT
  (with or without a space or hyphen), REVOKE and ARRET are honoured, in any case. This covers the
  FCC's standard list in effect from Nov 25, 2026.
- START or UNSTOP lifts an opt-out and nothing else: it never turns implied consent into express
  consent for offers. A plain "yes" is an ordinary reply.
- Sent in daytime only: ReviewJet blocks 9 PM to 8 AM in the business's time zone.

## Opt-outs

- Twilio Advanced Opt-Out blocks the number and sends the confirmation. ReviewJet records the opt-out
  per business (`rj_opt_outs`), so deleting and re-adding the customer keeps them opted out.
- Staff can also mark someone opted out by hand (the ⊘ button) when they ask in person.
- CASL requires honouring an unsubscribe within 10 business days; ReviewJet stops immediately.

## Not covered yet

- Recipients outside Canada/US (numbers must be +1).
- HELP auto-reply text is Twilio's default; set a custom one per Messaging Service if wanted.
- Quiet hours use the business's time zone, not each customer's.
