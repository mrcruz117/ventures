# Verification status of engine values

The official MUTCD site (mutcd.fhwa.dot.gov) is blocked from the build environment, so values were
cross-checked through search results. Each line says how far that got. Nothing here replaces a
read of the official Part 6 PDF and a review by a traffic control professional.

Checked 2026-12-11.

| Value | Status | Evidence |
|---|---|---|
| Taper formula L = WS²/60 (≤40 mph), L = WS (≥45 mph) | Consistent across sources; 11th ed. puts it in Table 6B-4 | FHWA Dec 2023 TA figure cross-references Table 6B-4 ([Portsmouth NH copy](https://portsmouthnh.gov/sites/default/files/2024-01/TA%203.pdf)) |
| Sign spacing letter codes A/B/C | 11th ed. Table 6B-1 | same figure; values 100/350/500/1000-1500-2640 **not yet confirmed** in a primary source |
| Device spacing ≤1.0×S taper, ≤2.0×S tangent | Confirmed | 2003 MUTCD 6F.58; CA MUTCD 2026 Ch. 6K ([Caltrans](https://dot.ca.gov/-/media/dot-media/programs/safety-programs/documents/ca-mutcd/2026/camutcd-2026-6k.pdf)) |
| Buffer lengths by speed (115…820 ft) | **Partly**: 20 mph 115 ft and 25 mph 155 ft match AASHTO stopping sight distance (TxDOT Table 4-23); the MUTCD table itself not seen | [TxDOT 4.11.1](https://www.txdot.gov/manuals/des/rdw/chapter-4--basic-design-criteria/4-11-sight-distance/4-11-1-stopping-sight-distance.html) |
| Taper criteria (merging ≥L, shifting ≥0.5L, shoulder ≥0.33L, one-lane two-way 50–100 ft, downstream 50–100 ft) | **Not yet confirmed** in 11th ed. text | — |
| TA-3, TA-10, TA-33 sign sets | **Not yet confirmed** | — |
| 11th ed. Revision 1 (effective 2026-03-05) Part 6 changes | **Unknown** | [Federal Register 2026-04365](https://www.federalregister.gov/documents/2026/03/05/2026-04365/national-standards-for-traffic-control-devices-the-manual-on-uniform-traffic-control-devices-for) |

| TA-28 sidewalk: R9-9 at closure ends, R9-11a/R9-11 at crossings, R9-10 for use-other-side | Sign roles confirmed (Delaware's copy of the MUTCD sign section) | [Delaware 6F.14](https://regulations.justia.com/states/delaware/title-2/2000/2400/2402/part-6/chapter-6f/section-6f-14) |
| Detectable barricade across closed sidewalk; top ≥32 in | Confirmed via state guidance | [Montana pedestrian TTC](https://ftp.mdt.mt.gov/other/webdata/external/const/wzsm/Pedestrian-Traffic-Control.pdf) |
| Pilot car: G20-4 PILOT CAR FOLLOW ME on top or rear of the vehicle, coordinated with flagging at each end (11th ed. Ch. 6E; 2009 ed. 6C.13 / 6F.58 said rear) | Confirmed via a reproduction of 11th ed. Part 6E and Delaware's adopted text | [Part 6E reproduction](https://roundabout-tech.github.io/mutcd-docs/part-6e-one-lane-two-way-traffic-control/), [Delaware 6C.13](https://regulations.justia.com/states/delaware/title-2/2000/2400/2402/part-6/chapter-6c/section-6c-13), [MnDOT pilot car](https://dot.state.mn.us/workzone/pilotcar.html) |
| Walkway 60 in; 48 in with 60 in passing space every 200 ft | 60 in from 11th ed. Fig. 6P-28 (town copy); 48 in fallback is MoDOT/Maine practice, **federal text not seen** | [Telluride copy of Fig. 6P-28](https://www.telluride-co.gov/DocumentCenter/View/14261/Figure-6P-28-Sidewalk-Detour-or-Diversion-TA-28), [MoDOT TA-28S](https://epg.modot.org/forms/general_files/TS/Typical_Applications/TA-28S.pdf) |
| TA-6: low-speed minor road only; remaining lane ≥10 ft to the device face (Sec. 6G.08 allows 9 ft for short-term low-volume work without big trucks); ROAD WORK AHEAD each approach, END ROAD WORK | Confirmed from the 2009 figure notes and long description (search excerpts); 9 ft option not offered by ConePlan | [Fig. 6H-6 long description](https://mutcd.fhwa.dot.gov/htm/2009/part6/fig6h_06_longdesc.htm), [Bridgeport copy of TA-6 notes](https://www.bridgeportct.gov/sites/default/files/2024-01/TA-6%20-%20Shoulder%20Work%20with%20Minor%20Encroachment.pdf), [Delaware 6G.08](https://regulations.justia.com/states/delaware/title-2/2000/2400/2402/part-6/chapter-6g/section-6g-08) |
| TA-18: "shall be used only for low-speed facilities having low traffic volumes"; worker-symbol sign at A; flashing lights/flags and TMA optional | Confirmed from the 2003 notes and 2003 R1 long description; 2009/11th-ed. sign legend **not seen**; ConePlan's 30 mph cap is our own conservative choice | [Fig. 6H-18 long description (2003 R1)](https://mutcd.fhwa.dot.gov/htm/2003r1r2/part6/fig6h-18_longdesc.htm), [2009 long description](https://mutcd.fhwa.dot.gov/htm/2009/part6/fig6h_18_longdesc.htm) |


## State manuals (web/states.js)

| Claim | Status | Source |
|---|---|---|
| CA, TX, MI, WI, MN, IN, DE publish their own MUTCD editions; TX 2025 edition effective Jan 18, 2026; CA 2014 edition with revisions in effect, new edition in draft | Search excerpts of secondary compilations; **check each state DOT page** | [roadsigns.com MUTCD by state](https://roadsigns.com/blogs/resources/mutcd-by-state), [NACTO](https://nacto.org/latest/the-11th-edition-of-the-mutcd-two-years-later/) |
| VA adopts a Virginia MUTCD | CTB workshop presentation, July 2025 | [Virginia CTB](https://ctb.virginia.gov/media/ctb/agendas-and-meeting-minutes/2025/07/pres/mutcd-adoption-ctb-workshop-presentation-2025-07-08.pdf) |
| CO: national 11th ed. + Colorado State Supplement | Commission resolution Dec 2025 | [CDOT resolution](https://www.codot.gov/about/transportation-commission/documents-and-resolutions/commission-materials/2025-supporting-documents/12_december_2025/december-2025-approved-resolutions/tc_res_20251203_mutcd-and-colorado-state-supplement-11th-edition-dec-2025.pdf), [CO supplement](https://www.codot.gov/safety/traffic-safety/assets/documents/mutcd/colorado-supplement-mutcd_final-12302025.pdf) |
| NY: national MUTCD + New York State Supplement | NYC DOT general permit conditions require both | [NYC DOT general conditions](https://www.nyc.gov/html/dot/html/infrastructure/permits_gencond.shtml) |
| OR: national 11th ed. + Oregon Supplement | Proposed rule seen; **final adoption not confirmed** | [ODOT notice](https://www.oregon.gov/odot/Get-Involved/OAR%20folders/2025-NOPR/734-020-0005_MUTCD_NoticeFilingTrackedChanges.pdf) |
| GA: national MUTCD 11th ed. as is (GDOT chief engineer memo, June 2024); OH: national + Ohio supplement | NACTO's count (secondary); **state DOT pages not seen** | [NACTO](https://nacto.org/latest/the-11th-edition-of-the-mutcd-two-years-later/) |
| AZ: national + Arizona Supplement (Jan 2026); IL: national + Illinois Supplement (Feb 2026) | Third-party compilations only; **check ADOT / IDOT** | [roadsigns.com](https://roadsigns.com/blogs/resources/mutcd-by-state), [mutcd.fyi](https://www.mutcd.fyi/11r1/) |
| WA: national 11th ed. adopted by reference in WAC 468-95 with state modifications, including a temporary sign spacing table (468-95-300) and Part 6 changes to -310 | Official: WSDOT Traffic Manual and flagging manual, WAC text | [WSDOT Traffic Manual ch. 5](https://wsdot.wa.gov/publications/manuals/fulltext/m51-02/chapter5.pdf), [WAC 468-95](https://app.leg.wa.gov/WAC/default.aspx?cite=468-95&full=true&pdf=true), [WSR 25-20-055](https://lawfilesext.leg.wa.gov/law/wsrpdf/2025/20/25-20-055.pdf) |
| PA: national 11th ed. adopted in 67 Pa. Code Ch. 212, effective Jan 17, 2026; work zones in Pub 213 | Official: PA Bulletin notice and PennDOT presentation | [PA Bulletin](https://www.pacodeandbulletin.gov/Display/pabull?file=/secure/pabulletin/data/vol56/56-3/89.html), [PennDOT MUTCD 11th ed.](https://gis.penndot.pa.gov/BPR_PDF_FILES/Documents/LTAP/other/MUTCD_11th_Edition.pdf), [Pub 213](https://www.pa.gov/content/dam/copapwp-pagov/en/penndot/documents/public/pubsforms/publications/pub%20213.pdf) |
| FL: national 11th ed. adopted by Rule 14-15.010 (FDOT's MUTCD page says current = 11th ed. with Rev. 1); effective date differs between sources (1/1/2025, 1/28/2025, "proposed Jan 2026"), so ConePlan states no date | Official: FDOT page + rule text | [FDOT MUTCD page](https://fdot.gov/traffic/trafficservices/manual-on-uniform-traffic-control-devices), [Rule 14-15.010](https://www.flrules.org/gateway/ruleNo.asp?id=14-15.010), [FDOT presentation](https://fdotwww.blob.core.windows.net/sitefinity/docs/default-source/design/training/transportationsymposium/2025-october/29-08-lewis-gibbs-mutcd.pdf) |
| TN: national 11th ed.; TDOT projects conform from the 5/8/2026 letting; Tennessee Supplement covers signs. Rule 1680-03-01-.02 copies online still name the 2009 edition | Official: TDOT traffic memoranda | [TM 2512](https://www.tn.gov/content/dam/tn/tdot/traffic-engineering/sigstd/TM%202512%20Signed.pdf), [TM 2602](https://www.tn.gov/content/dam/tn/tdot/traffic-engineering/TM%202602%20signed.pdf) |
| MA: national 11th ed. + Massachusetts Amendments (Jan 2026), adopted by MassDOT Policy Directive P-26-003 (Mar 2, 2026) | Official: MassDOT | [P-26-003](https://www.mass.gov/doc/p-26-003-massachusetts-amendments-to-the-11th-edition-of-the-manual-on-uniform-traffic-control-devices), [MA Amendments 2026](https://www.mass.gov/doc/massachusetts-amendments-to-the-11th-edition-of-the-manual-on-uniform-traffic-control-devices-2026) |
| MD: own manual, MdMUTCD 2011; SHA reviewing it against the 11th ed. (Aug 2024 plan); no updated edition found | Official: SHA pages | [SHA MdMUTCD 2011](https://roads.maryland.gov/mdotsha/pages/Index.aspx?PageId=835), [SHA 11th ed. review](https://cav.mdot.maryland.gov/wp-content/uploads/2024/08/MUTCD-Review-_-Adoption-11th-Edition-MKim.pdf) |
| NJ: national MUTCD by reference (N.J.A.C. 16:27-3.1, "as amended and supplemented"); edition in force not confirmed, so ConePlan names none | Rule text (Justia/Cornell copies) | [N.J.A.C. 16:27-3.1](https://regulations.justia.com/states/new-jersey/title-16/chapter-27/subchapter-3/section-16-27-3-1), [16:27-2.1](https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-16-27-2-1) |
| SC: national 11th ed., ED-19 dated Sept 16, 2025, effective Jan 1, 2026, replaces 2009 ed. | Official: SCDOT directive (via search excerpt) | [SCDOT ED-19](https://www.scdot.org/content/dam/scdot-legacy/business/pdf/engineering-directives/ED-19.pdf) |
| MO: EPG traffic articles serve as MoDOT's MUTCD, updated for the 11th ed.; EPG 616 is Part 6; applies to all work in MoDOT ROW | Official: MoDOT EPG (via search excerpt) | [EPG 616](https://epg.modot.org/index.php/Category:616_Temporary_Traffic_Control), [EPG 900](https://epg.modot.org/index.php/Category:900_TRAFFIC_CONTROL) |
| NC: no adopted supplement confirmed | Left generic in ConePlan | — |
| All other states | Not listed; plan shows a generic "check your state DOT" line | FHWA state info page (blocked here): mutcd.fhwa.dot.gov/resources/state_info |

To finish: allow the host `mutcd.fhwa.dot.gov` (and `www.in.gov` for Indiana's 11th-ed. Part 6
copy) in the environment, then read Part 6 and close every "not yet confirmed" line.

## Spanish crew summary (web/es.js)

| Claim | Status | Source |
|---|---|---|
| Terms: transición (taper), espacio de protección (buffer space), área de trabajo (work area), transición final (downstream taper), conos o tambores, abanderados (flaggers), pies | **Not reviewed by a native speaker.** "Abanderado" appears in Spanish flagger handbooks (KDOT, NCSU/ARTBA); "espacio de protección" appears near "buffer space" in an OSHA-grant Spanish TTC guide (search excerpt only); "transición" is the usual word but unconfirmed. Each row also prints the English term, and every number and sign code matches the English plan (tested). Marked "beta" in the form. | [ARTBA clearinghouse: Manual de Abanderados](https://workzonesafety.org/publication/flaggers-handbook-manual-de-abanderados-y-banderilleros/), [KDOT flagger handbook](https://ksdot.gov/home/showpublisheddocument/1539/638736535566470000) |

To finish: have a bilingual crew lead read one printed plan with the box checked (5 minutes).
