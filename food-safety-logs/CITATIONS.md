# Citation audit

Every Food Code section the app or the SEO pages cite, and how it was checked. A test
(`test/citations.test.js`) fails if code cites a section that is not listed here.

**Edition.** The app cites the **FDA Food Code 2022**. FDA published a **2026 edition on 2026-09-17**
([FDA announcement](https://www.fda.gov/food/hfp-constituent-updates/fda-releases-2026-food-code),
[summary of changes](https://www.fda.gov/food/fda-food-code/summary-changes-2026-fda-food-code)).
Per FDA's summary and secondary coverage, the 2026 changes (double gloving, written illness policy,
food defense definitions, an alternative refrigerator cooling method in §3-501.15, a 75°F minimum for
"other" chemical sanitizers in a new ¶4-501.114(E), disinfection, refillable containers) do not change
the holding, cooking, reheating, cooling, date-marking or TPHC numbers. **Not yet verified against the
2026 text itself** (fda.gov is not reachable from the build environment). Until it is, pages say
"Food Code 2022" plus a note about 2026. Many states still enforce 2017 or 2022.

**Method (2026-12-12).** fda.gov was blocked, so model text was checked through official state adoptions
that reproduce it (Washington WAC 246-215, Delaware/Virginia/Minnesota on law.cornell.edu, Wisconsin
ATCP 55, Connecticut DPH's 2022 Food Code guide) and 40 CFR 180.940.

| Section | Used for | Status |
|---|---|---|
| 3-501.16(A)(1) | Hot holding ≥135°F; 130°F for roasts per 3-401.11(B) or reheated per 3-403.11(E) | Confirmed |
| 3-501.16(A)(2) | Cold holding ≤41°F | Confirmed |
| 3-501.14(A)(1),(A)(2),(B) | Cooling 135→70°F in 2 h, →41°F in 6 h total; ambient ingredients →41°F in 4 h | Confirmed |
| 3-501.15 | Cooling methods (guide) | Confirmed (2026 adds a method) |
| 3-401.11(A)(1) | 145°F 15 s: eggs for immediate service, fish, meat (incl. pork) | Confirmed |
| 3-401.11(A)(2) | 155°F 17 s (table: 145°F 3 min, 150°F 1 min, 158°F <1 s) | Confirmed |
| 3-401.11(A)(3) | 165°F <1 s: poultry, wild game, stuffed foods, stuffing | Confirmed |
| 3-401.11(B) | Whole roasts table (referenced only) | Confirmed (referenced) |
| 3-401.12 | Microwave 165°F, stand covered 2 min | Confirmed |
| 3-401.13 | Plant foods for hot holding 135°F | Confirmed |
| 3-403.11(A),(C),(D),(E) | Reheat 165°F 15 s (A), reached within 2 h (D); commercial RTE 135°F (C); roasts (E) | **Fixed**: "within 2 hours" was cited as (A); it is (D) |
| 3-501.11 | Frozen food maintained frozen | Confirmed |
| 3-202.11(A)–(F) | Receiving temperatures and no temperature abuse | Confirmed |
| 3-202.15 | Package integrity | Confirmed |
| 4-501.114(A),(B),(C) | Chlorine table, iodine, quat | Confirmed |
| 7-204.11 | Sanitizer criteria → 40 CFR 180.940 (200 ppm chlorine max); 180.2020 also allowed | Confirmed |
| 4-501.111 | Manual hot-water sanitizing ≥171°F | Confirmed |
| 4-703.11(A) | Hot-water immersion ≥30 s | **Fixed**: paragraph letter added (A) |
| 4-203.11(B) | Fahrenheit food thermometers ±2°F | **Fixed**: was cited as (A) |
| 4-203.12 | Ambient air/water thermometers ±3°F | **Fixed**: was cited as 4-203.11(B) |
| 4-502.11 | Calibration per manufacturer | Confirmed |
| 4-302.12 | Thermometers provided; thin probe (B) | Confirmed |
| 4-302.14 | Sanitizer test kit | Confirmed |
| 3-501.19(A)–(D) | TPHC: written procedures, 4 h, 6 h cold ≤70°F; (D) HSP can't use time for raw eggs | **Fixed**: (D) wording narrowed to raw eggs |
| 3-501.17(A)–(C) | Date marking: 7 days, day 1; opened commercial food; combined foods | Confirmed; (B) wording tightened (day opened = day 1; use-by only if set for food safety) |
| 3-501.18 | Discard past date | Confirmed |
| 2-102.11, 2-102.12, 2-103.11, 2-201.11 | Knowledge, CFPM, PIC duties, employee health (guides) | Confirmed (subjects) |
| 3-201.11, 3-301.11, 3-302.11, 3-304.14, 3-603.11 | Approved source, hands, separation, wiping cloths, consumer advisory (guides) | Confirmed (subjects) |
| 5-205.11, 6-301.11, 6-301.12 | Handwashing sink use, soap, hand drying (guides) | Confirmed (subjects) |
| 6-301.14 | Handwashing signage at sinks used by food employees | Confirmed (WA WAC 246-215-06320 adoption) |
| 5-202.12 | Handwashing sink tempered water via mixing valve | **Edition-dependent**: 100°F in older text (WA WAC 246-215-05210); newer editions reported at 85°F (secondary source). Guide states both and says to ask the local department. Not verified against FDA text. |
| 8-201.13 | When a HACCP plan is required (guide) | Confirmed (subject) |
| — | Freezer 0°F: USDA FSIS recommendation, not Food Code | Confirmed, labelled as USDA |

## Open items
- §2-301.12 handwashing procedure timing ("20 seconds") could not be verified; not used anywhere.
- Read the 2026 Food Code text and confirm section numbers and values; then switch `EDITION`.
- §3-501.14 "missed stage 1 → reheat to 165°F and restart" is common guidance (FDA Annex / state fact
  sheets), not code text. Pages already say "common practice, ask your inspector".
