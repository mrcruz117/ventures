# Accessibility audit agent: thesis

## Problem
B2B software companies selling to governments, universities and large enterprises keep getting the same procurement question: "Send us your VPAT." A VPAT (an Accessibility Conformance Report, ACR) is a criterion-by-criterion statement of how the product meets WCAG 2.2 A/AA.

Producing an honest one means a person manually tests 55 criteria across the product with a keyboard, screen reader, zoom and spacing overrides. Consultants charge **$5k–25k per report and take 2–6 weeks**. Small vendors either stall the deal or send a VPAT they wrote themselves that says "Supports" everywhere.

The pressure is rising on a fixed date. The DOJ's Title II rule makes state and local government web content (third-party software they use included) meet WCAG 2.1 AA by **April 26, 2027** for entities serving 50k+ people, and April 26, 2028 for smaller ones (Federal Register 2026-07663). Every county, city, school district and state university will be asking its software vendors for proof.

## What we sell
An agent that does the manual testing itself, not just the automated scan:
- **Keyboard**: it tabs through every page and detects traps, invisible focus, focus hidden under sticky headers, elements reachable only by mouse, navigation on focus, and broken skip links.
- **Rendering**: it re-renders at 320px (400% zoom), at 200% text and with WCAG text-spacing overrides, and finds exactly which element breaks.
- **Hover and gestures**: it hovers tooltips and menus, tries Escape and moving onto the content, and reads event listeners to find drag- and gesture-only widgets.
- **Comparison**: it checks navigation order and link naming across pages, and compares visible labels with accessible names.
- **Static rules**: it runs axe-core for the rules that can be checked without operating the page.

The output is a finished report:
- prioritised fixes, each with a screenshot of the failing element boxed in red and the nearest passing colour for every contrast failure;
- a VPAT 2.5-style conformance table;
- a short "a person must confirm" list for the criteria that depend on meaning, such as whether alt text is accurate.

## Why it wins
- **Competitors** mostly stop at automated rules, which cover roughly a third of WCAG.
  - Deque, Siteimprove and similar tools are enterprise-priced scanners.
  - Overlay vendors (AccessiBe and the like) are distrusted by the disability community, and the FTC has acted against them.
  - VPAT-writing tools (for example accessible.org's AI VPAT generator) fill a template from an audit you already paid someone to do.
- **The gap**: nobody sells the manual-test layer as software at a price a 20-person SaaS company can pay this quarter.
- **Built today**: 25 of 55 criteria are tested by operating the page (keyboard, zoom, spacing, hover, dialogs, motion sampling), not just by axe rules. Logged-in apps, re-test diffs and an optional AI judgement pass for the meaning-level criteria also work.
- **Proof**: 63 tests plant known bugs and assert the agent catches each one, with zero false failures on the fixed version. An independent reviewer acting as a certified auditor found 15 problems with an earlier version; each is now a regression test. A run on a real retailer's homepage found 6 failing criteria, now being verified independently. The auto-fix pass takes the Ledgerly demo from 12 failing criteria to 1, and two popular open-source Bootstrap dashboards it was not built around from 8 to 3 and 5 to 2, with the brand colours kept (`demo/sb-admin-before-after.jpg`, `demo/sb-admin-7-before-after.jpg`).

## Price
- **Audit + draft ACR**: $1,500 for up to 25 pages. The same scope costs about $8k from a consultant.
- **Continuous**: $299/month re-tests every release and keeps the ACR current, which is what procurement asks for at renewal.
- **Human sign-off add-on**: a certified auditor (IAAP CPACC/WAS) reviews the "to confirm" items and signs the report, $900. This is a partner, not us.

## Buyer and channel
- **Buyer**: heads of product or engineering at B2B SaaS companies with 10–200 people and public-sector or education customers.
- **Trigger**: a procurement questionnaire or an RFP that asks for a VPAT.
- **Reach**:
  - a free one-page scan (enter a URL, get the top 5 failures with screenshots);
  - SEO on "VPAT template", "how to fill out a VPAT", "WCAG 2.2 checklist";
  - GovTech vendor communities.

## Risks
- **Liability**: an ACR is the vendor's own legal statement. We sell a draft plus evidence and say so on every page, and offer the human sign-off add-on.
- **Bot protection**: real sites block headless browsers (target.com returned 429). Customers point us at staging or allow our crawler; logged-in apps need a test account (supported).
- **Judgement criteria**: about 15 criteria still need meaning-level judgement (alt-text accuracy, heading quality, error messages). A vision-language model can draft these, which needs an LLM API key (see NEEDS-YOU).
- **Incumbents moving down-market**: Deque could ship this. Our edge is speed and price for small vendors, plus the evidence quality in the report.

## Backups from the same research pass
1. **No Surprises Act arbitration for small out-of-network specialty groups.**
   - An agent finds eligible underpaid claims and runs the negotiation and federal arbitration.
   - Providers win 85–88% of decisions, and the 2026 rule cut the filing fee to $15.
   - It would take 10–12% of the amount recovered.
   - It needs HIPAA handling and carries litigation risk.
2. **CAM audits for small multi-site commercial tenants.**
   - An agent rebuilds the landlord's year-end reconciliation from the lease and files the objection.
   - It would take 25% of the credits recovered.
   - Demand is seasonal (March–May).
