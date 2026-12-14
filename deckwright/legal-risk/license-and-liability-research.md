# Deckwright: unlicensed-engineering risk and other legal exposure

Researched 2026-12-14 from published sources only. No one was contacted.
**Not legal advice.** This is homework for a lawyer, who has to confirm every point before launch.
Confidence tags: **[High]** read in the statute or primary source itself · **[Med]** primary source via search excerpt or secondary summary · **[Low]** inference or thin sourcing.

---

## 1. Bottom line

- **Manageable, not a wall, in most states.** Many state licensing laws exempt plans for one- and two-family homes and their accessory structures, and the IRC deck tables exist so decks can be built without an engineer. **[Med]**
- **Florida is the real problem, and it's our home state.** Florida's architecture law exempts 1–2 family homes (481.229(1)(b)), but its engineering law (471.003) has **no residential exemption** **[High]**. Structural design for FL homes is treated as PE work, and Martin and Orange counties require PE- or RA-sealed deck plans (see `../permit-checklist-review.md`). A Miami company selling structural plans with no PE is the most exposed version of this business.
- **Wording matters as much as the product.** Texas's private-dwelling exemption only holds if "a representation that engineering services have been or will be offered to the public is not made or implied" (Tex. Occ. Code 1001.056(a)) **[High]**. "Engineered", "designed by", "structural design", "guaranteed to pass" are the words that turn a document service into an engineering offer.
- **"Permit-ready" on the current site header is a consumer-protection risk** (deceptive claim if a county bounces the set), and in Florida it's flatly untrue.
- **Strongest precedent in our favor:** Simpson Strong-Tie's free Deck Planner already lets anyone "design your deck, print out your permit submittal pages and materials lists, and go" (strongtie.com/deckplanner) **[High]**. I found no board action against it, or against stock-plan sellers that sell unstamped plans with disclaimers. Absence of evidence, not proof. **[Low–Med]**

## 2. Change now (product and site)

1. **Florida:** don't sell the $79 set as a permit set to FL addresses. Options: (a) block FL at checkout until a PE partner exists; (b) sell it only as a labeled "pre-engineering draft for your engineer" at a different price; (c) PE-review-and-seal upgrade. Today's app already warns FL buyers (`app/index.html` line ~204), but still sells. Recommend (a) until the lawyer answers Q1–Q3.
2. **Header copy** `Permit-ready deck plans` (`app/index.html:88`) → something like "Deck plans drawn to the IRC prescriptive tables, formatted for your permit application." Never promise approval.
3. **Title block:** `Permit plan set` + `DESIGN BASIS 2021 IRC R507, prescriptive` (`app/sheets.js:49,56`). Keep "prescriptive". Add a sheet note: "Prepared from the prescriptive provisions of IRC R507 from information supplied by the owner. Not an engineered design. Not prepared or sealed by a licensed engineer or architect. Owner and permit official to verify local amendments, loads and site conditions."
4. **Words to avoid** anywhere (site, ads, sheets, emails): engineer/engineering/engineered, structural design, architect/architectural, "designed by experts", "code-certified", "guaranteed approval", "stamped". Use: plans, drawings, prescriptive tables, plan set, drafting.
5. **Refusals stay hard:** outside-the-tables → "hire a licensed engineer". This is what keeps us inside the CA-style "conventional framing" exemptions (see §3).
6. **Show the user they made the choices:** inputs are the owner's (size, height, species, snow load); the tool applies published tables. This supports the "owner's own property" exemptions (FL 471.003(2)(a) **[High]**) and the "drafting service, not design" framing.
7. **No sale in states/areas we can't support:** Texas windstorm (TDI) counties, high-wind/HVHZ, coastal, seismic D+ multi-story (see §3), NY/NJ/NV-type professional-review states until checked.

## 3. State law: how practice is defined, and the exemptions

| State | What the law says | Deck read | Conf. |
|---|---|---|---|
| **Florida** | Engineering = planning/design of works affecting safety of life, health or property (471.005(7)). Exemptions in 471.003(2): owner improving own property; contractors in limited cases; **no 1–2 family exemption**. Architecture exemption for 1–2 family homes and appurtenant outbuildings regardless of cost: 481.229(1)(b). Palm Coast's building dept: architectural work on 1–2 family needs no professional, **structural design needs a PE or RA**. Counties (Martin, Orange) require sealed deck plans; Okaloosa only over 60in height; Charlotte accepts "drawing in compliance with a Florida approved prescriptive method". | **Riskiest.** Plan sets with structural sizing for FL decks look like engineering under FL law unless a lawyer sees a path via the owner exemption or prescriptive-method acceptance. Local practice varies by county. | High (statute), Med (local) |
| **Texas** | Private dwelling exempt from licensing (Occ. Code 1001.056(a)(2)(A)) **only if no representation that engineering services are offered to the public**. Exemption does not cover windstorm-certification design or IRC-noncompliant slabs on expansive soil (1001.056(c)). | **Safe-ish if wording is clean.** Avoid TDI windstorm counties. | High |
| **California** | B&P 5537 (architects) and 6737.1 (engineers): anyone may prepare plans for single-family woodframe ≤2 stories + basement, and garages/structures appurtenant. If any portion departs from conventional framing tables, the building official must require that portion by a licensed RA/PE. LA: conventional framing not allowed over 1 story in SDC D0–E. | **Safe** for in-table decks. The table limit is literally the legal limit, which matches our refuse-outside-tables rule. | High (statute), Med (LA) |
| **New York** | Educ. Law 7209(7)(b)/7307(5): seal not required for residence buildings ≤1,500 sq ft GFA (porches etc. excluded). Bickerton v. Town of Preble (2021) read it to reach residential accessory uses. Counties (e.g. Warren) warn stamps can be required regardless. | **Medium.** Depends on house size and local reading. | Med |
| NJ, NV, parts of IL | Houseplans.com tells stock-plan buyers these require review by a local professional. | **Treat as medium-high** until checked. | Low |
| Other states | Not reviewed one by one. Pattern from stock-plan sellers and NCEES-style acts: most have small-residential exemptions, mostly in architecture acts; engineering-act exemptions vary. | Lawyer or a 50-state survey needed. | Low |

Also relevant:
- Florida permits "may not be withheld in cases involving the exceptions and exemptions set out in s. 471.003" (471.037(2), 2003 text). **[Med]**
- No board opinion found saying "applying IRC prescriptive tables is not the practice of engineering". Idaho's board guidance treats prescriptive methods and engineering as separate tracks but doesn't say it outright. **[Low]**
- NC's code office ruled DCA 6 can't be used as a prescriptive deck method under the NC code (uses Appendix M lateral support instead). **Product point:** state codes amend R507; NC needs its own table set or a block. **[Med]**

## 4. Enforcement against plan sellers, software, design tools

- **Nothing found** against stock-plan sellers, deck design software or online plan generators in any state. Searched FBPE final orders and general sources. **[Med that none is prominent; Low that none exists]**
- What FBPE actually prosecutes: forged/borrowed seals, plans filed under a PE's title block without seal, people offering engineering services. Fines $1,000–$5,000 per order (Taylor 2026, Sotelo 2022, AA Masters 2017, Bowen 2016). A 2026 bill (CS/HB 839) adds escalating fines for repeat unlicensed engineering; signing status not confirmed. **[Med]**
- Texas TBPE sanctions: cease-and-desist plus ~$3,000 for unlicensed practice; up to $5,000 later stages (secondary source). **[Low–Med]**
- Board tools are cease-and-desist, citations, administrative fines, injunction, and in some states misdemeanor charges. A first contact is usually a C&D, not a lawsuit. **[Med]**
- Free-speech backstop: *Järlström v. Aldridge*, 366 F. Supp. 3d 1205 (D. Or. 2018): Oregon's title restrictions on the word "engineer" were overbroad; but the court upheld the **practice** laws as applied. So speech doctrine protects how we describe ourselves somewhat, not selling actual design. **[Med]**
- Closest analog in another licensed field: LegalZoom v. NC State Bar (2015 consent judgment, 2015 NCBC 96): interactive document software was deemed outside "practice of law" on conditions (disclosures, consumer protections), later codified in a registration statute. A path regulators accept for software that fills in professional templates. **[Med]**

## 5. How established sellers position and disclaim

- **Houseplans.net:** plans "do not come stamped"; designed to national codes, not local; buyer should contact builder, local engineer, building officials. **[Med]**
- **Architectural Designs:** not stamped; if your building department requires one, hire an architect/engineer; coastal, seismic, high-wind, heavy snow may need a structural engineer; sales final, single-structure license. **[Med]**
- **Don Gardner:** disclaims responsibility for code compliance; "determining and complying with all applicable codes is your responsibility." **[Med]**
- **Trex planner outputs:** estimate only, "should not be used as a construction drawing for the deck substructure"; check with your architect, engineer, contractor or building official; no responsibility for damages. **[Med]** (Trex goes further than we can, since our whole value is the construction drawing.)
- **Simpson Strong-Tie Deck Planner:** explicitly produces "permit submittal pages"; its landing page carries no engineer disclaimer (terms of use not reviewed). **[High for page text]**
- **Fiverr deck drafters:** sell "permit-ready deck blueprints"; one says stamping only in Florida; "does not guarantee permit approval". **[Med]** Shows the market already sells unstamped permit drawings openly.

Takeaway: the industry norm is (1) not stamped, (2) buyer verifies local code, (3) engineer needed for anything unusual, (4) no approval guarantee, (5) final sale / limited license.

## 6. Other exposures

**Deck collapse / injury.** The big-ticket risk. Decks fail and people get hurt.
- *Negligence* (most likely theory): plaintiff says our plan was wrong. Defenses: owner chose inputs, permit review, inspection, builder's workmanship (most real failures are ledger attachment, flashing rot and missing connectors at build time). **[Low–Med, general tort law]**
- *Strict product liability:* is a generated plan a "product"? *Winter v. G.P. Putnam's Sons* (9th Cir. 1991): information in a book is not a product. But courts treated aviation charts as products (*Aetna v. Jeppesen*, 9th Cir. 1981; *Saloomey v. Jeppesen*, 2d Cir. 1983) **[Med on citations; holdings not read]**. A machine-generated plan for a specific deck looks more like a Jeppesen chart than a book. Lawyer question.
- Third parties (guests on the deck) aren't bound by our terms; disclaimers don't stop their claims. Insurance is the real protection.
**Consumer protection.** FTC Act §5 and state UDAP (FL FDUTPA 501.204): "permit-ready", "code compliant", "guaranteed" claims that fail = deceptive-practice exposure, plus refund chargebacks. Clear claims and a refund policy for bounced permits defuse this. **[Med, general]**
**Terms.** Normal in this business: limited license for one structure at one address; no stamp; buyer verifies local amendments; no approval guarantee; limitation of liability to price paid; disclaimer of implied warranties; arbitration + class waiver; governing law. Enforceability of liability caps for personal injury is limited in many states. **[Low–Med]**
**Entity and insurance.** LLC or corp (FL), separate bank account, no personal guarantees. Insurance to price with a broker: general liability, **tech E&O / professional liability** (many E&O carriers exclude engineering services, which is exactly the question to ask), and product liability if a lawyer thinks plans are products. **[Low, general practice]**
**If we add a PE partner (FL seal upgrade):** a FL company that "offers" engineering through a PE generally needs a Certificate of Authorization (FL 471.023) **[Low, not read this round]**. Structure it so the PE contracts with the buyer directly, or get the C of A.

## 7. What I couldn't confirm

- Current official text of FL 481.229 (read via secondary sites) and whether CS/HB 839 became law.
- Whether any board has ever acted against a plan generator; I found none.
- Whether "applying prescriptive tables" is exempt practice in Florida specifically. No opinion found either way.
- Simpson's and Trex's full terms of use.
- 46 states not reviewed individually.
- Product-vs-service treatment of building plans in any court.

## 8. Questions for the lawyer (priority order)

1. In Florida, does selling deck plans sized from the FBC-R/IRC prescriptive deck tables, from owner-entered inputs, count as practicing engineering under ch. 471? Does the owner's-property exemption (471.003(2)(a)) cover a homeowner who uses our tool?
2. As a Florida-based company, are we "practicing in Florida" when we sell plans for decks in other states? Which state's board has jurisdiction?
3. If we offer a PE-sealed upgrade, does the company need a Certificate of Authorization, or can the PE contract with the buyer directly?
4. Review the site copy, title block and sheet notes (attached sections 2–3): does anything "represent or imply" engineering services (Tex. 1001.056 standard)?
5. Which states should we exclude or restrict at launch? Is CA/TX/most-of-the-country safe with clean wording?
6. Is a generated plan a "product" for strict liability? How does that change entity, terms and insurance?
7. Which insurance (GL, tech E&O, product) and limits, and will carriers cover a plan generator, or exclude it as engineering?
8. Terms of sale: will a liability cap, arbitration and class waiver hold for homeowners, and what can't be disclaimed for third-party injuries?
9. Refund promise if a permit office bounces the set: good idea, and how to word it so it isn't a guarantee?
10. Would getting a voluntary advisory opinion from FBPE (or TBPE) help or hurt?

## Sources
- FL 471.003: https://m.flsenate.gov/statutes/471.003
- FL 471.005: https://m.flsenate.gov/statutes/471.005
- FL 481.229 (secondary): https://syfert.com/florida/statutes/0481.229.html , https://www.legalfix.com/statutes/state-codes/florida/title-xxxii/chapter-481/part-i/section-481-229
- FL 471.037 (2003): https://law.justia.com/codes/florida/2003/TitleXXXII/chapter471/471_037.html
- Palm Coast signed/sealed list: https://docs.palmcoastgov.com/departments/building/permitting/documents-required-to-be-signed-and-sealed.pdf
- Broward BORA advisory: https://www.broward.org:443/CodeAppeals/Documents/Advisory%20Opinion%20-%20Conflict%20of%20Laws%20%28Preemption%29.pdf
- Charlotte County deck permits: https://www.charlottecountyfl.gov/departments/community-development/building-construction/permits/residential-permits/residential-deck.stml
- Miami Shores deck requirements: https://msvfl.gov/media/Building/Forms/MSV 2023 Deck, Trellis _ Pergolas Permit Requirements.pdf
- FBPE final orders: https://fbpe.org/taylor-james-e/ , https://fbpe.org/?p=52040 , https://fbpe.org/?p=40963 , https://fbpe.org/?p=58028
- FL CS/HB 839 analysis: https://flsenate.gov/Session/Bill/2026/839/Analyses/h0839z.IPA.PDF
- TX 1001.056: https://texas.public.law/statutes/tex._occ._code_section_1001.056
- TX board discipline (secondary): https://landllawgroup.com/insights/texas-engineering-board-discipline/
- CA B&P 5537: https://law.justia.com/codes/california/code-bpc/division-3/chapter-3/article-3/section-5537 ; 6737.1: https://california.public.law/codes/ca_bus_and_prof_code_section_6737.1
- LA DBS stamped plans policy: https://dbs.lacity.gov/sites/default/files/efs/forms/pc17/IB-P-BC-2023-073-Policy-4-Stamped-Plans.pdf
- NY: https://law.justia.com/codes/new-york/2015/edn/title-8/article-147/7307/ ; https://www.nycourts.gov/reporter/3dseries/2021/2021_21137.htm ; https://www.op.nysed.gov/professions/architecture/professional-practice/when-an-architect's-seal-and-signature-are-not-required
- NC DCA 6 ruling: https://ncosfm.gov/residential/am-prescriptive-design-deck/open
- Idaho PE guidance: https://dopl.idaho.gov/wp-content/uploads/2026/07/IPELS-Professional-Engineering-Guidance-Document-2026-01-23.pdf
- Järlström v. Aldridge: https://law.justia.com/cases/federal/district-courts/oregon/ordce/3:2017cv00652/131427/93
- LegalZoom consent judgment: https://www.nccourts.gov/assets/documents/opinions/2015_NCBC_96.pdf
- Winter v. Putnam: https://law.justia.com/cases/federal/appellate-courts/F2/938/1033/294363
- Product-liability note citing Jeppesen: https://core.ac.uk/download/73962087.pdf
- Houseplans.net: https://houseplans.net/about-our-plans/ ; Architectural Designs: https://www.architecturaldesigns.com/terms-and-conditions ; Don Gardner: https://dongardner.com/pages/house-plans-copyright-information ; Houseplans.com: https://www.houseplans.com/plan/print/37777
- Simpson Deck Planner: https://strongtie.com/deckplanner ; Trex plan docs: https://images.trex.com/is/content/trexcompany/Trex 10x10 Blueprintpdf
- Fiverr deck drafting examples: https://fiverr.com/donald_design9/design-permit-ready-deck-blueprints-and-framing-layouts
