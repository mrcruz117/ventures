# CrewTalk — plan

Working name: **CrewTalk** (weekly bilingual toolbox talks + phone sign-in log). Name is a placeholder until a domain is checked (see NEEDS-YOU.md).

## Problem

Small trade contractors (2–30 people: roofers, electricians, landscapers, concrete, framers) are expected to hold regular safety meetings and prove it:

- **Federal OSHA** requires the employer to "instruct each employee in the recognition and avoidance of unsafe conditions" (29 CFR 1926.21(b)(2)) and to deliver required training "in a manner employees can understand" — in a language they understand if they don't speak English (OSHA policy memo, Apr 28 2010). Federal OSHA does not name a "weekly toolbox talk" rule, but a signed talk log is the cheapest evidence a small contractor has that instruction happened.
- **California** (Title 8 §1509(e)): supervisors must hold "toolbox" or "tailgate" safety meetings with their crews **at least every 10 working days**.
- **Washington** (WAC 296-155-110): crew leader–crew safety meetings at the start of each job and **at least weekly**, tailored to the operation, with **minutes kept one year**.
- GCs and insurers increasingly ask subs for toolbox-talk records at prequalification and after incidents.

What small crews actually do: download a generic PDF, read it aloud in English to a crew that is partly Spanish-speaking, pass around a clipboard, lose the clipboard. The talk rarely matches the week's work (a ladder talk the week they're trenching).

## Competitors (Dec 2026, from public pages; verify before quoting)

| Product | What | Price |
|---|---|---|
| SafetyCulture | general inspections + talks | ~$24–29/seat/mo |
| Sitemate | forms incl. toolbox talks | from ~$28.80/user/mo |
| Contractor Foreman | full PM suite | $49–332/mo |
| Sitesafetyhub | safety program | $39–99/mo flat |
| Toolbox Monday | one emailed talk/week, no sign-in | $29/mo |
| ToolboxTalk AI | AI video talks EN/ES, QR sign-in | $39–49/mo |
| OSHAFLIX | EN/ES talk videos app | $59.99/mo |
| Etsy/Payhip PDF packs | 52 bilingual talks, one-time | ~$19 one-time |
| Free: OSHA, Cal/OSHA "Tailgate/Toolbox Topics", NC DOL Spanish reviews, insurer libraries | generic PDFs | free |

Gap: per-seat pricing punishes crews where most workers never log in; PDF packs have no records; full suites are overkill. Nobody cheap does *tailored-to-this-week + bilingual side by side + signed phone roster + audit PDF* as one flow.

## Product

1. **Pick this week's work** (trade + checkboxes: ladders, roof edge, trenching, power tools, hot weather, cutting concrete…). We recommend the best-matching talk from a curated, OSHA-cited library, skipping ones the crew had recently.
2. **Talk** shown English and Spanish (crew member toggles on their phone; printable side-by-side for the tailgate). Every key point cites the OSHA standard or publication it came from.
3. **Optional AI tailoring** (env key): adds a "this week on our job" intro and site-specific questions in both languages around the curated talk. It never replaces the cited facts. Without a key, the curated talk is used as-is.
4. **Sign-in**: QR/link for the meeting; each worker opens it on their phone, reads, types name, signs with a finger. Paper fallback: printable sign-in sheet.
5. **Records**: per-meeting audit page (talk, date, job site, leader, signatures, times), print-to-PDF, CSV export of all meetings.

No per-seat pricing: workers never need accounts.

## Pricing

- **Free**: full talk library (public, SEO), print any talk, 1 job site, last 4 meetings visible.
- **Crew — $24/mo per company** (or $240/yr): unlimited meetings and job sites, foreman links (each crew runs its own talks, owner sees all), full records history + CSV, AI tailoring.
- Stripe Checkout coded; disabled (everything unlocked) until `STRIPE_SECRET_KEY` is set.

$24 is under every per-seat tool for a 3+ person crew and roughly the price of the email-only Toolbox Monday, with records included.

## Distribution (no sales calls)

1. **SEO library**: one static page per talk in English and one in Spanish ("toolbox talk ladder safety", "charla de seguridad escaleras"), plus topic index pages ("toolbox talk topics for roofers"). Each page: free printable talk + "get the sign-in log" CTA.
2. **Printable sheet as the hook**: free printable talk includes a footer "Sign in on your phone: crewtalk…" — the artifact travels to job sites.
3. Later: "This week's talk" email (seasonal: heat in summer, cold/ice in winter), Spanish-language content where competition is thin, and listing in insurer/GC sub-onboarding resource lists (needs MC).

## Risks

- **Accuracy/liability**: wrong safety content is the worst failure. Mitigation: curated talks only cite OSHA primary sources; unit tests require every talk to have sources on osha.gov/ecfr/state sites; AI only adds framing; disclaimer that talks supplement, not replace, required training and a competent person. MC should get a safety pro to review (NEEDS-YOU).
- **Spanish quality**: written by me; needs a native speaker in construction to review (NEEDS-YOU).
- **Signature validity**: a typed name + finger signature + timestamp is evidence of attendance, not a legal e-signature product. Don't claim more.
- **Competition from free**: free PDFs are good enough for many. We win on records + bilingual + tailoring, not content alone.
- **Willingness to pay**: unproven. First goal is 10 paying companies.

## Roadmap

- v0 (now): library (14 talks EN/ES, cited), recommender, meetings, phone sign-in with signature, records/print/CSV, Stripe coded, AI tailoring behind key, static SEO pages, tests.
- v1: more talks (40+, seasonal), job-site list, foreman role with its own link, weekly reminder email, per-company logo on print.
- v2: talk scheduling calendar, multi-language beyond ES (Portuguese, Vietnamese), GC view of subs' records.
