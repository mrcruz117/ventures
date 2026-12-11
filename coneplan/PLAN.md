# ConePlan — plan

## The problem
Plumbers, landscapers, tree crews, utility subs, sign installers, movers and event organizers
regularly need to block a lane or shoulder. Most cities require a **traffic control plan (TCP)**
with the right-of-way or street-use permit. These businesses are not traffic engineers. Today they:
- pay a traffic control company or engineer $100–500 per plan and wait days, or
- copy a MUTCD figure badly and get the permit kicked back, or
- skip the permit.

Existing software (RapidPlan, Road Manager, ~$45–50/month, CAD-like) is built for traffic
control professionals who draw plans every day. The occasional user doesn't want a subscription
or a drawing tool. They want to answer a few questions and get a correct PDF.

## The product
Answer six questions (road type, speed limit, lane width, what you're closing, how long, flaggers?).
ConePlan picks the matching MUTCD typical application, computes every distance
(taper lengths, buffer, sign spacing, cone spacing), draws the layout with dimensions, lists the
equipment to bring, and prints a permit-ready PDF.

The math is deterministic, taken from MUTCD Part 6 tables, and shown with its source on the
plan, so a reviewer can check it.

## Business model
- Free: build and preview any plan (watermarked).
- **$29 per plan** PDF (no subscription). Pay-per-use matches occasional need.
- Later: **$39/month** unlimited for companies doing several a month, saved company info/logo.
- Later: marketplace: "need a stamped plan or a crew to set it up?" → referral fees to local
  traffic control companies (the Bob's Barricades of each metro).

Goal: 1,000 plans/month ≈ $29k/mo. A first milestone: 10 paid plans.

## Distribution (no sales calls needed)
1. SEO: one page per city permit ("Traffic control plan for a [City] right-of-way permit") and per
   job type ("lane closure plan for a driveway apron"). People search exactly this.
2. Free calculators (taper length, cone spacing, buffer length) that rank on their own and link in.
3. Traffic control rental companies: they get asked for plans constantly; give them a referral
   link / white label.

## Risks
- **Safety and liability.** The plan must be right. Every number cites its MUTCD table; the PDF says
  the user is responsible for site conditions and local requirements; some jurisdictions require a
  certified technician's or engineer's signature (we say so, and later route those to partners).
- State MUTCD supplements differ (e.g. CA, TX, FL). Start with federal MUTCD typicals; add states.
- Demand is unproven. Cheapest test: launch the free calculator + paid PDF and watch whether
  strangers pay.

## Roadmap
1. Engine + single-page app, print to PDF. ← now
2. Watermark + Stripe Checkout for the clean PDF (needs owner's Stripe account).
3. Deploy on a domain; free calculator pages; first city SEO pages.
4. Map mode: place the layout on the real street.
5. More typical applications, state supplements, company accounts.
