# CertCheck: COI tracking for small contractors and property managers

Working name: **CertCheck** (placeholder; domain not checked or bought, see NEEDS-YOU.md).

## Problem

A general contractor or property manager has to hold a current certificate of insurance (COI)
from every subcontractor and vendor before they work, check that limits and endorsements meet the
contract, and re-collect it when the policy renews. Small shops do this with a spreadsheet and an
inbox. The failure mode is an expired or short certificate discovered after a claim.

Facts that shape the product (sources below):

- The ACORD 25 is the standard US certificate of liability insurance. It summarizes coverage as of
  its issue date and states that it "confers no rights upon the certificate holder"; it does not
  amend the policy. [S6][S7][S8]
- The ADDL INSD / SUBR WVD boxes say whether additional-insured status and a waiver of subrogation
  apply, but a "Y" box is not the endorsement. Reviewers are told to ask for the endorsements
  (additional insured, primary & non-contributory, waiver of subrogation) themselves. [S7][S8][S9]
- An expired certificate, or a policy cancelled mid-job, is treated as about as bad as having none,
  so expiry dates must be calendared and chased early. [S11][S12]

So the product must (1) read the dates and limits off the certificate, (2) compare them to the
company's own requirements, (3) surface what is expired, expiring or short, and (4) make chasing
the vendor fast. It must also say plainly that a certificate is evidence, not coverage, and prompt
for endorsements rather than pretend the checkbox settles it.

## Competitors and price points (checked 2026-12-11)

| Product | Public price | Notes |
|---|---|---|
| myCOI | Quote only [S2][S3]; one listing claims from $1,500/mo (unverified) [S4] | Enterprise-oriented, demo-led |
| TrustLayer | Free "Starter" up to 50 vendors; paid tiers quote-only [S5] | Strongest threat at the low end |
| Certificial | Free basic, $49 professional (per directory listing) [S1] | |
| Certo | From $29/mo (per Slashdot listing) [S1] | |
| BCS | Advertises ~$0.95/vendor/mo on its own comparison page [S5] | |
| Billy, Jones, SmartCompliance, PINS, Docutrax | Mostly quote/demo | Construction-focused, sales-led |

Takeaway: the "cheap" slot is not empty. TrustLayer's free tier and Certificial/Certo at $29-49
exist. We cannot win on "there is no cheap tool". We can win on: no demo, no vendor portal the subs
must sign up for, works on the PDFs already in your inbox, instant value before signup (free tools),
flat price with no per-vendor math, and export anytime.

## Product (built as of 2026-12-12, late morning)

Buyers: small GCs/remodelers (primary), property/HOA managers (/for/property-managers), small
commercial landlords tracking tenants (/for/landlords). See LAUNCH.md for who pays and outreach.

1. Requirements: company default plus per-project/per-property sets (GL occurrence/aggregate, auto,
   umbrella, WC E.L., additional insured, waiver of subrogation, warning window).
2. Certificates: upload a PDF (text layer + fillable fields; optional AI pass behind a key), always
   reviewed by a person; or type it in; import from CSV; forward by email (off until configured).
   Uploads from outside (vendor link, email) stay pending until someone on the account reviews them.
   Old/future-dated certificates flagged. Endorsement PDFs (AI / WOS / P&NC) stored per vendor.
3. Dashboard: status with reasons, attention chips, onboarding, duplicate suggestions, bulk actions,
   merge, printable report, CSV export, sample data, keyboard shortcuts.
4. Chasing: request / renewal / fix-it emails in English or Spanish (mailto or copy; lease wording
   for tenants), chase list with "copy all", requested dates, repeat-request nudges, pending-upload
   awareness, and a no-login bilingual vendor upload page that also takes endorsements. Vendors are
   never emailed by us.
5. Accounts: owner + members via invite links (Pro: 3 users), owner transfer, activity log, password
   change, account deletion (cancels Stripe first), PDF retention, weekly owner summary email (off
   until configured), no-signup demo (throwaway, 24 h, capped).
6. Free tools: COI checker (reads the PDF in the browser), letter generator (EN/ES), tracking
   spreadsheet template, 8 sourced guides/landing pages.
7. Operations: Stripe (off without keys), rate limits, CSP, accessibility and hostile-data browser
   tests, /healthz, online backup + restore drill, stats CLI, DEPLOY.md, GO-LIVE.md.

Stack: Node 22 (built-in `node:sqlite`, `http`), pdfjs-dist for parsing, no framework. One process,
one SQLite file, runs on a $5 VPS or any container host.

## Pricing

- **Free**: up to 5 vendors/tenants, 1 user, all features except AI extraction and teammates.
- **Pro $29/mo**: unlimited vendors, up to 3 users, AI-assisted reading.

Flat and cheap on purpose: the buyer is an owner/office manager paying by card without a procurement
process. Stripe Checkout is coded; with no Stripe keys the app runs in free mode with no limits
(self-host / demo). Open questions for interviews: yearly price, per-project pricing, whether
agents would pay for a white-label version (LAUNCH.md "Change").

## Distribution (no sales calls)

1. Free tools that answer real searches, each linking into the app:
   - COI checker: enter what the certificate says vs. what you require, get a pass/fail list.
   - COI request / renewal email generator (people search for request letter templates [S10][S11]).
   - "How to read an ACORD 25" guide with sources.
   - Next: COI expiration tracking spreadsheet template (CSV), state-specific pages only with sources.
2. Directory listings (Capterra/GetApp/G2/AlternativeTo) since buyers compare there [S1][S3].
   Needs MC's accounts.
3. Contractor forums/subreddits: answer COI questions with the free tools. Needs MC.
4. Partnerships with independent insurance agents who field COI requests all day. Later.

## Risks

- **Crowded low end** (TrustLayer free tier). Mitigation: speed to value, no-signup tools, flat price.
- **Extraction accuracy.** Real ACORD 25s vary (scans, flattened PDFs). Mitigation: human review
  step always; AI fallback; never auto-mark compliant without dates present.
- **Liability perception.** We must not imply a certificate proves coverage. Copy says "the
  certificate shows" and nudges for endorsements.
- **ACORD form copyright.** We do not ship or reproduce the ACORD form; we only read certificates
  users upload. Test fixtures are synthetic look-alikes.
- **Email deliverability / spam** if we ever send mail. v1 drafts only.

## Roadmap

Built: everything in "Product" above, plus free tools (COI checker, request letter generator,
tracking spreadsheet template) and sourced guides (reading an ACORD 25, holder vs additional
insured, waiver of subrogation, primary & non-contributory, expiration tracking, ACORD 25/27/28).

Next, in order, and mostly gated on MC (NEEDS-YOU.md):
1. Real ACORD 25 samples from first users → tune the parser (biggest product risk).
2. Deploy + domain + Stripe → first paying users from LAUNCH.md outreach.
3. Email provider → switch on the built weekly owner summary and forward-by-email intake
   (GO-LIVE.md §5). Automatic vendor reminders stay out unless users ask for them.
4. Whatever the first ten users say (LAUNCH.md go / change / stop).

## Sources

- [S1] Search results incl. Capterra/GetApp/Slashdot listings (Certificial tiers, Certo from $29),
  Vertikal RMS 2026 pricing guide: https://vertikalrms.com/article/how-much-does-coi-tracking-software-cost-2025-pricing-guide/ ,
  https://slashdot.org/software/p/Certo/
- [S2] G2, myCOI pricing: https://www.g2.com/products/mycoi/pricing
- [S3] SaaSWorthy, myCOI pricing (custom quote): https://www.saasworthy.com/product/mycoi-software/pricing
- [S4] AlternativeTo, myCOI: https://alternativeto.net/software/mycoi/about
- [S5] TrustLayer plans: https://www.trustlayer.io/plans ; BCS vs TrustLayer: https://www.getbcs.com/bcs-vs-trustlayer
- [S6] NYC DDC sample ACORD 25: https://www.nyc.gov/assets/ddc/downloads/not-for-profit/New2/67%20-%20Acord%2025%20Certificate%20of%20Liability%20Insurance.pdf
- [S7] Wellesley College, how to read and review certificates with ACORD forms: https://www1.wellesley.edu/sites/default/files/assets/certificates_how_to_read_and_review_with_acord_forms.pdf
- [S8] Billy, ACORD 25 explained box by box: https://billyforinsurance.com/resources/acord-25-explained/
- [S9] IA Magazine, ACORD 25 additional insured and waiver of subrogation: https://www.iamagazine.com/?p=33593
- [S10] Billy, how to request a COI from a subcontractor: https://billyforinsurance.com/resources/how-to-request-coi-from-subcontractor/
- [S11] The CO Letter, before your subcontractor starts work: https://thecoletter.beehiiv.com/p/before-your-subcontractor-starts-work
- [S12] Wisconsin UW System risk management, vendor certificates: https://www.wisconsin.edu/risk-management/manual/vendor-certificates/appendix-1/

Prices are as shown on third-party listings on the date above; confirm before quoting publicly.
