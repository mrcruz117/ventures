# TempLog: food-safety logs on a phone, for one-location kitchens

Working name: **TempLog** (to be checked for trademark and domain conflicts; see NEEDS-YOU.md).

## Problem

Health inspectors expect small kitchens to show that they control time and temperature:
cooler temps, cooking and cooling temps, hot/cold holding and sanitizer strength, plus
what they did when something was out of range. Most independents, food trucks and caterers
do this on paper clipboards. Clipboards get skipped, filled in "from memory" at close,
lost or soaked, and the cooling log (the hardest one) is often left out entirely.
The 2-stage cooling rule is one of the most-cited violations because nobody is watching the clock.

Digital tools exist but are priced and built for chains:

| Product | Price (public listings, Dec 2026) | Notes |
|---|---|---|
| Jolt | ~$116/location/mo + setup fee | Full ops/checklist suite, sales-led |
| FoodDocs | ~$99–299/site/mo | HACCP plan builder, EU-first |
| ComplianceMate | quote; sensor-based | Hardware + subscription |
| ChefComply | from ~$60/mo | Closest small-kitchen competitor |
| FreshCheq, PassMyKitchen, BOHA! | quote / unclear | Mostly sales-led or hardware-led |
| Free iPhone apps | free / IAP | Single device, no shared team log, no inspector report |

Sources: get.jolt.com, capterra.com/p/146384/Jolt/pricing, fooddocs.com/pricing,
capterra.com/p/214198/FoodDocs/pricing, capterra.co.uk/software/1112317/ChefComply.
Prices vary by listing; treat as order-of-magnitude.

## Product

A web app (phone-first, installable PWA later) for one kitchen:

- **Staff log without accounts.** The owner signs up and gets a private "kitchen link"
  (bookmark/QR on the wall). Anyone with it logs on their own phone with their initials.
  No app store, no passwords for line cooks.
- **Log types:** cooler and freezer temps, hot and cold holding, cooking final temp
  (by food category), reheating, 2-stage cooling with live deadlines, sanitizer checks
  (chlorine / quat / iodine), and a cleaning checklist.
- **Instant pass/fail** against FDA Food Code 2022 limits, with the section number shown.
  An out-of-range reading cannot be saved without a corrective action.
- **Cooling tracker:** start a batch, see "must be ≤70°F by 3:42pm", "≤41°F by 7:42pm",
  and the dashboard flags overdue batches.
- **Inspection report:** any date range, printable (browser print → PDF) and CSV,
  showing every reading, who took it, failures and corrective actions.
- Every threshold is labelled "FDA Food Code 2022 §x — check your local health department",
  because states adopt different editions and amendments.

Out of scope for now: sensors/Bluetooth probes, HACCP plan authoring, multi-location rollups.

## Pricing

- **$19/month per location** (or $190/yr), unlimited staff and logs. 30-day free trial, no card.
- After the trial, data stays readable and exportable forever; only new logging needs a plan
  (never hold an inspection record hostage).
- Later: $29 "Plus" with SMS/email alerts for overdue cooling and missed checks.

At $19, 500 locations ≈ $9.5k MRR, which is the day-job-replacement target. Costs are a
single small VM + SQLite + Stripe fees (~3%).

## Distribution (no sales calls)

1. **Free printable logs** (SEO + lead magnet): food temperature log, cooler/freezer log,
   cooling log (2-stage), hot holding log, sanitizer log, cleaning checklist. Each page is
   a clean printable sheet with the limits and citations printed on it, and a
   "do this on your phone instead" CTA.
2. **Reference pages** for high-intent searches: "safe holding temperatures",
   "FDA cooling requirements 2 stage", "minimum internal cooking temperatures",
   "sanitizer concentration chlorine ppm". These pages are what owners look up right
   before or after an inspection.
3. **Food truck / cottage / caterer communities** (forums, subreddits, Facebook groups):
   MC posts the free logs, no pitching. (Needs MC; listed in NEEDS-YOU.)
4. Later: a "share with inspector" read-only link that becomes word-of-mouth.

## Risks

- **Regulatory correctness.** Wrong limits are worse than no app. Mitigation: one rules
  file with citations, tests for each limit, explicit "check your local health department".
  Local codes vary (some states still on older editions). Owners can tighten limits per location
  but not loosen them (decided after an independent review, 2026-12-12).
- **Low willingness to pay.** Paper is free. The bet is that the cooling tracker and
  inspection report save real pain. Validate with free-log downloads → trial signups.
- **Staff adoption.** Mitigated by no-login kitchen link and a 3-tap log flow.
- **Liability.** Terms must say it's a record-keeping tool, not legal/food-safety advice.
  (Needs a lawyer-reviewed ToS eventually; NEEDS-YOU.)
- **Competition moving down-market.** Stay cheapest and simplest; SEO moat.

## Roadmap

1. MVP (this iteration): accounts, kitchen link, all log types, rules with citations,
   corrective actions, cooling tracker, report + CSV, Stripe Checkout (off without keys),
   printable logs and reference pages.
2. Per-location threshold overrides (local code), °C mode, receiving log.
3. Reminders: "cooler check not logged today", overdue cooling (email; SMS later).
4. Inspector share link; QR poster generator.
5. PWA offline queue for walk-ins with no signal.
6. Deploy (needs MC: host, domain, Stripe), Search Console, sitemap.
