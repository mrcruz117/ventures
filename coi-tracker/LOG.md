# Log (newest first)

## 2026-12-11 · Iteration 1: plan + working MVP

Shipped
- PLAN.md: problem, competitors with sourced prices (TrustLayer free <=50 vendors, Certificial
  $49, Certo $29, myCOI quote-only), $0 / $29 pricing, no-sales-call distribution, risks, roadmap.
- MVP app (Node 22 + built-in SQLite + pdfjs): signup/login, requirements, vendors, PDF upload with
  extraction from text layer and fillable-form fields, human review form, compliance status
  (expired / non-compliant / expiring / compliant / missing) with reasons, renewal / deficiency /
  request email drafts (mailto + copy), certificate history + PDF download, CSV export.
- Optional AI extraction behind `ANTHROPIC_API_KEY` + `AI_MODEL`; falls back silently.
- Stripe Checkout + billing portal + signed webhook; free mode (all unlocked) without keys.
- SEO pages: free COI checker (upload PDF, no signup), COI request letter generator, "How to read
  an ACORD 25" guide with sources; sitemap, robots, canonical.
- Tests: 22 unit/API tests (`npm test`), Playwright e2e at 1280px and 390px (`npm run e2e`), all pass.

Next
- Vendor upload link (no-login page where a sub uploads their renewed COI).
- Expiration digest email (needs an email provider; draft-only until MC sets one up).
- Per-project requirements; endorsement attachments.
- More SEO: COI tracking spreadsheet template (CSV download), "additional insured vs certificate
  holder" explainer, "waiver of subrogation" explainer (sourced only).
- Harden parser against real ACORD 25 variants (multi-line rows, limits in thousands, page 2).
- Move vendor dialog's certificate section above the vendor form for existing vendors.
