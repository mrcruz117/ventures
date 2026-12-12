// State one-call rules. EVERY rule carries its sources, the date it was checked, and a status:
//   'excerpt'    - read in a search-result excerpt of an official or near-official page; the
//                  full official text could not be opened from the build environment yet.
//   'official'   - read in the full official statute/rule text (none yet; see NEEDS-YOU.md).
//   'conflict'   - sources disagree; the app uses the more cautious value and says so.
//   'unverified' - no acceptable source yet; the app does NOT compute anything from it.
//
// The dates printed on the actual ticket always win over anything computed here.

const CHECKED = '2026-12-11';

// No state's holiday list has been verified yet. To stay on the safe side for the waiting
// period, the app treats this broad set as non-working days (more holidays = a later legal
// start, never an earlier one). Ticket lives below are all calendar days, so they are not
// affected by the holiday list.
const CAUTIOUS_HOLIDAYS = {
  names: [
    'newYearsDay', 'mlkDay', 'presidentsDay', 'memorialDay', 'juneteenth', 'independenceDay',
    'laborDay', 'columbusDay', 'veteransDay', 'thanksgiving', 'dayAfterThanksgiving',
    'christmasEve', 'christmasDay',
  ],
  observe: 'federal',
  status: 'unverified',
  note: 'Holiday list not yet verified for this state. The calculator counts a broad set of holidays as non-working days, which can only make the estimated start later, not earlier.',
};

export const STATES = {
  CA: {
    code: 'CA',
    name: 'California',
    slug: 'california',
    center: 'USA North 811 (northern CA) / DigAlert - USA South (southern CA)',
    centerUrl: 'https://www.usanorth811.org/',
    tz: 'America/Los_Angeles',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify the regional notification center at least 2 working days before you dig, not counting the day you give notice.',
      sources: [
        { title: 'Cal. Gov. Code § 4216.2(b) (FindLaw copy)', url: 'https://codes.findlaw.com/ca/government-code/gov-sect-4216-2/' },
        { title: 'CSLB: Digging notifications', url: 'https://www.cslb.ca.gov/Consumers/Public_Works/Digging_Notifications/Failure_To_Contact.aspx' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 14, status: 'excerpt',
      text: 'Notice may be given no more than 14 calendar days before you dig.',
      sources: [{ title: 'Cal. Gov. Code § 4216.2(b) (FindLaw copy)', url: 'https://codes.findlaw.com/ca/government-code/gov-sect-4216-2/' }],
    },
    life: {
      kind: 'calendarDays', n: 28, from: 'issued', status: 'excerpt',
      text: 'A ticket is valid for 28 days from the date it is issued.',
      sources: [
        { title: 'Cal. Gov. Code § 4216.2 (FindLaw copy)', url: 'https://codes.findlaw.com/ca/government-code/gov-sect-4216-2/' },
        { title: 'USA North 811 guide (City of San Jose)', url: 'https://sanjoseca.gov/home/showpublisheddocument/33169/636771947971270000' },
      ],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'If work continues past 28 days, renew the ticket online or by calling 811 by the end of the 28th day. If a ticket expires while work is ongoing, stop digging and get a new ticket.',
      sources: [{ title: 'Cal. Gov. Code § 4216.2 (FindLaw copy)', url: 'https://codes.findlaw.com/ca/government-code/gov-sect-4216-2/' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Operators respond electronically to the notification center with the status of their obligations (Gov. Code § 4216.3). Check every operator on the ticket has responded before digging.',
      sources: [
        { title: 'Cal. Gov. Code § 4216 definitions (public.law copy)', url: 'https://california.public.law/codes/government_code_section_4216' },
        { title: 'USA North 811: Electronic positive response', url: 'https://usanorth811.org/electronic-response' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches on each side of the field marking. Inside it, find the exact location with hand tools before using power equipment (vacuum excavation allowed in some cases).',
      sources: [{ title: 'Cal. Gov. Code § 4216 definitions (public.law copy)', url: 'https://california.public.law/codes/government_code_section_4216' }],
    },
    conflicts: [],
  },

  FL: {
    code: 'FL',
    name: 'Florida',
    slug: 'florida',
    center: 'Sunshine 811',
    centerUrl: 'https://www.sunshine811.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify Sunshine 811 at least 2 full business days before digging (10 full business days for work beneath state waters).',
      sources: [{ title: 'Fla. Stat. § 556.105(1)(a) (flsenate.gov)', url: 'https://m.flsenate.gov/statutes/556.105' }],
      caveat: 'A 2024 bill (SB 708) proposed raising this to 3 full business days. Its outcome has not been confirmed yet.',
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.' , sources: [] },
    life: {
      kind: 'calendarDays', n: 30, from: 'notified', status: 'excerpt',
      text: 'Ticket information is valid for 30 calendar days after it is provided to the system.',
      sources: [
        { title: 'Fla. Stat. § 556.105 (flsenate.gov)', url: 'https://m.flsenate.gov/statutes/556.105' },
        { title: 'Sunshine 811: Excavator instructions', url: 'https://sunshine811.com/excavator-instructions' },
        { title: 'Sunshine 811: HPSI records (expiration = 30 calendar days after request)', url: 'https://sunshine811.com/hpsi-records-research' },
      ],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'No set renewal lead time was found. Excavators commonly renew when a job outlasts the 30-day ticket; Sunshine 811 asks excavators not to renew more than needed (e.g. because the first ticket was called in too early). Renew before day 30 if work continues.',
      sources: [{ title: 'Sunshine 811: A message to our members', url: 'https://sunshine811.com/news-blog/a-message-to-our-members' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Verify the system\'s positive responses before you dig. If a known facility is unmarked and no positive response came in, contact that operator.',
      sources: [
        { title: 'Fla. Stat. ch. 556 (flsenate.gov)', url: 'https://flsenate.gov/Laws/Statutes/2022/Chapter556/All' },
        { title: 'Sunshine 811: Member positive response', url: 'https://sunshine811.com/member-positive-response' },
        { title: 'Sunshine 811: About utility responses', url: 'https://sunshine811.com/about-responses' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches from the outer edge of either side of a marked facility. Inside it use hand digging, potholing, soft digging or vacuum methods; mechanized equipment must be supervised by the excavator.',
      sources: [{ title: 'Fla. Stat. § 556.102 / 556.105 (flsenate.gov)', url: 'https://flsenate.gov/Laws/Statutes/2022/Chapter556/All' }],
    },
    conflicts: [],
  },

  TX: {
    code: 'TX',
    name: 'Texas',
    slug: 'texas',
    center: 'Texas811 (also Lone Star 811)',
    centerUrl: 'https://www.texas811.org/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 48, status: 'excerpt',
      text: 'Wait 48 hours after notice before digging, excluding Saturdays, Sundays and legal holidays (Texas811 observes Texas state holidays).',
      sources: [
        { title: 'Texas811 / TxDOT presentation (2023)', url: 'https://www.txdot.gov/content/dam/docs/division/row/utility-week-2023/12-14-23/day3-am-2-tina-sanders-texas811-txdot.pdf' },
        { title: 'Tex. Util. Code § 251.151', url: 'https://statutes.capitol.texas.gov/Docs/UT/htm/UT.251.htm' },
      ],
      caveat: 'Bills in 2017 and 2025 proposed changing this window; current § 251.151 text not yet read in full.',
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 14, from: 'notified', status: 'conflict',
      text: 'The Railroad Commission rule for pipelines says a locate ticket lasts 14 days unless the excavator and operator agree otherwise. Sources disagree on whether that is 14 calendar or 14 working days; this tool uses 14 calendar days, the earlier date.',
      sources: [
        { title: '16 Tex. Admin. Code § 18.3 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-18-3' },
        { title: 'Texas Gas Service (2026): 14 calendar days', url: 'https://www.texasgasservice.com/blog/2026/tgs/811-day' },
        { title: 'RRC excavator brochure: 14 working days', url: 'https://rrc.texas.gov/media/bwciof3s/excavator-brochure-english.pdf' },
        { title: 'Texas PUC filing (2022): 14 working days under RRC rule 18.1', url: 'https://interchange.puc.texas.gov/Documents/52807_19_1202780.PDF' },
      ],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'If the work is not finished when the ticket expires, refresh it by giving notice again, for the area still to be dug.',
      sources: [{ title: '16 Tex. Admin. Code § 18.3 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-18-3' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Check positive response by ticket number on Texas811 before digging.',
      sources: [{ title: 'Texas811: Positive response', url: 'https://texas811.org/positive-response' }],
    },
    tolerance: {
      status: 'excerpt',
      text: 'For pipelines (Railroad Commission rule): half the pipe\'s nominal diameter plus at least 18 inches on either side of its outside edge. Texas811 notes the one-call law itself sets no zone, and industry best practice is 18 inches either side of the mark. Hand dig inside it.',
      sources: [
        { title: '16 Tex. Admin. Code § 18.2 definitions (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/texas/16-Tex-Admin-Code-SS-18-2' },
        { title: 'Texas811 FAQ', url: 'https://www.texas811.org/faq' },
      ],
    },
    conflicts: [
      'Ticket life: 14 calendar days (Texas Gas Service, 2026) vs 14 working days (RRC brochure, older Texas Gas Service page). The calculator uses the earlier, calendar-day date.',
      'A 2000 Attorney General opinion read the statute as requiring new notice if excavation does not start within 14 days of notice.',
    ],
  },

  GA: {
    code: 'GA',
    name: 'Georgia',
    slug: 'georgia',
    center: 'Georgia 811',
    centerUrl: 'https://www.georgia811.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'conflict',
      text: 'Georgia 811 says to submit requests no sooner than 3 business days before digging. An older (2019) copy of O.C.G.A. § 25-9-6 refers to 48 hours\' notice. This tool uses the longer 3-business-day wait.',
      sources: [
        { title: 'Georgia 811 FAQ', url: 'https://georgia811.com/?p=3343' },
        { title: 'O.C.G.A. § 25-9-6 (2019, Justia copy)', url: 'https://law.justia.com/codes/georgia/2019/title-25/chapter-9/section-25-9-6/' },
        { title: 'Georgia 811 Excavator Guide (2026): at least 3 business days', url: 'https://georgia811.com/wp-content/uploads/2026/02/2026-Excavator-Guide-English.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'businessDays', n: 10, status: 'excerpt',
      text: 'Submit requests no more than 10 business days before digging.',
      sources: [{ title: 'Georgia 811 FAQ', url: 'https://georgia811.com/?p=3343' }],
    },
    life: {
      kind: 'calendarDays', n: 30, from: 'notified', status: 'excerpt',
      text: 'A locate request expires after 30 calendar days (raised from 21 days for requests made on or after July 1, 2016).',
      sources: [
        { title: 'Georgia 811 FAQ', url: 'https://georgia811.com/?p=3343' },
        { title: 'O.C.G.A. § 25-9-6 (2021, Justia copy)', url: 'https://law.justia.com/codes/georgia/2021/title-25/chapter-9/section-25-9-6/' },
      ],
    },
    renew: {
      kind: 'businessDaysBefore', n: 3, status: 'excerpt',
      text: 'A request can be renewed 3 business days before its expiration date.',
      sources: [{ title: 'Georgia 811 FAQ', url: 'https://georgia811.com/?p=3343' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Member utilities must give positive response (the "all clear") before you dig. Check it in PRIS, the Positive Response Information System, or the free Georgia 811 app.',
      sources: [{ title: 'Georgia 811 FAQ', url: 'https://georgia811.com/?p=3343' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '18 inches on either side of the outer edge of the facility. Inside it use hand digging, potholing, soft digging, vacuum excavation or pneumatic hand tools; other mechanical methods only with the owner\'s approval.',
      sources: [{ title: 'Georgia 811: Heavy equipment users / FAQ', url: 'https://georgia811.com/heavy-equipment-users/' }],
    },
    conflicts: ['Notice period: 3 business days (Georgia 811) vs 48 hours (2019 statute copy). The calculator uses 3 business days.'],
  },

  NC: {
    code: 'NC',
    name: 'North Carolina',
    slug: 'north-carolina',
    center: 'NC811',
    centerUrl: 'https://nc811.org/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice no less than 3 full working days before the legal start date. The day notice is given, weekends and NC state holidays are not counted.',
      sources: [{ title: 'NC811 Remote Ticket Entry User Guide (2026)', url: 'https://nc811.org/wp-content/uploads/2026/03/Remote-Ticket-Entry-User-Guide.pdf' }],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 28, from: 'notified', status: 'excerpt',
      text: 'New excavation/demolition notices are valid for 28 calendar days, including the legal start date, weekends and holidays. (Older NC811 material said 15 working days; the July 2026 guide says 28 calendar days.) This tool counts the 28 days from the day you give notice, the earlier reading.',
      sources: [
        { title: 'NC811 Remote Ticket Entry User Guide (July 9, 2026)', url: 'https://nc811.org/wp-content/uploads/2026/07/July-9-2026-Updated-Remote-Ticket-Entry-User-Guide.pdf' },
        { title: 'N.C.G.S. § 87-122 (ncleg.gov)', url: 'https://ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_87/GS_87-122.html' },
      ],
    },
    renew: {
      kind: 'businessDaysBefore', n: 3, status: 'excerpt',
      text: 'For longer work, update the ticket no less than 3 full working days before the 28th calendar day, and keep doing so until the excavation is complete.',
      sources: [{ title: 'NC811 Remote Ticket Entry User Guide (July 9, 2026)', url: 'https://nc811.org/wp-content/uploads/2026/07/July-9-2026-Updated-Remote-Ticket-Entry-User-Guide.pdf' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Member facility owners respond to the request within the 3 full working days before the legal start date. Check responses before digging.',
      sources: [{ title: 'NC811 Remote Ticket Entry User Guide (July 2026)', url: 'https://nc811.org/wp-content/uploads/2026/07/July-9-2026-Updated-Remote-Ticket-Entry-User-Guide.pdf' }],
    },
    tolerance: { status: 'unverified', text: 'Not yet verified for North Carolina.', sources: [] },
    conflicts: [],
  },
  OH: {
    code: 'OH',
    name: 'Ohio',
    slug: 'ohio',
    center: 'OHIO811 (Ohio Utilities Protection Service)',
    centerUrl: 'https://oups.org/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Since House Bill 227 (effective June 9, 2026), utilities have at least 2 working days, not counting the day of notification, to mark before you dig. (Before that: at least 48 hours.)',
      sources: [
        { title: 'Ohio Rev. Code § 3781.29 (codes.ohio.gov, 6-9-2026)', url: 'https://codes.ohio.gov/ohio-revised-code/section-3781.29/6-9-2026' },
        { title: 'OHIO811: Understanding HB 227', url: 'https://oups.org/wp-content/uploads/2026/03/Understanding-HB-227_Summary-Outline_03182026.pdf' },
      ],
    },
    maxAdvance: {
      status: 'excerpt',
      text: 'HB 227 replaced the old "no more than 10 working days ahead" rule with a requirement to start work within 16 calendar days of notifying OHIO811.',
      sources: [{ title: 'OHIO811: Understanding HB 227', url: 'https://oups.org/wp-content/uploads/2026/03/Understanding-HB-227_Summary-Outline_03182026.pdf' }],
    },
    startWindow: {
      kind: 'calendarDays', n: 16, status: 'excerpt',
      text: 'Excavation must begin within 16 calendar days of notifying OHIO811, or you must notify again.',
      sources: [{ title: 'OHIO811 FAQ: When does an 811 ticket expire in Ohio?', url: 'https://oups.org/faq-items/when-does-an-811-ticket-expire-in-ohio/' }],
    },
    life: {
      kind: 'none', from: 'notified', status: 'excerpt',
      text: 'If excavation does not begin within 16 calendar days of notification, stop and notify OHIO811 again. Once work has started, the ticket stays good while the markings last; if markings are destroyed or removed before the project is done, the ticket is no longer valid and you must notify again (ORC 3781.31(B)).',
      sources: [
        { title: 'OHIO811 FAQ: When does an 811 ticket expire in Ohio?', url: 'https://oups.org/faq-items/when-does-an-811-ticket-expire-in-ohio/' },
        { title: 'Ohio Rev. Code § 3781.28 (codes.ohio.gov)', url: 'https://codes.ohio.gov/ohio-revised-code/section-3781.28' },
      ],
    },
    renew: {
      kind: 'none', status: 'excerpt',
      text: 'No fixed renewal date once work has started. Notify OHIO811 again if you miss the 16-day start window or if the markings are lost.',
      sources: [{ title: 'OHIO811 FAQ: When does an 811 ticket expire in Ohio?', url: 'https://oups.org/faq-items/when-does-an-811-ticket-expire-in-ohio/' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'OHIO811 runs a positive response system where utilities post the status of your ticket. Check it before digging; details on OHIO811\'s positive response page.',
      sources: [{ title: 'OHIO811: Positive response', url: 'https://oups.org/positive-response/' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '18 inches, per a 2017 federal summary of ORC 3781.29(D). Not yet confirmed against the current (2026) statute text.',
      sources: [{ title: 'PHMSA Ohio state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Ohio%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: ['Ohio\'s rules changed on June 9, 2026 (HB 227). Older guides still show the 48-hour / 10-working-day rules. This tool uses the 2026 rules.'],
  },

  AZ: {
    code: 'AZ',
    name: 'Arizona',
    slug: 'arizona',
    center: 'Arizona 811 (Blue Stake)',
    centerUrl: 'https://www.arizona811.com/',
    tz: 'America/Phoenix',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Operators must mark as promptly as practical, and no later than 2 working days after your request (10 working days for apartment and mobile home park landlords). This tool uses 2 working days, not counting the request day.',
      sources: [{ title: 'A.R.S. § 40-360.22 (azleg.gov)', url: 'https://azleg.gov/ars/40/00360-22.htm' }],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'workingDays', n: 15, from: 'marked', status: 'excerpt',
      text: 'Markings are valid for 15 working days from the date of marking. This tool counts from the day you call (which is on or before the marking date), so its date can only be early, never late.',
      sources: [
        { title: 'A.R.S. § 40-360.22 (azleg.gov)', url: 'https://azleg.gov/ars/40/00360-22.htm' },
        { title: 'PHMSA Arizona state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Arizona%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
      caveat: '2026 bill SB 1137 would add large-project rules; enactment not confirmed.',
    },
    renew: {
      kind: 'businessDaysBefore', n: 2, status: 'excerpt',
      text: 'If digging will run past the 15 working days, notify at least 2 working days before the marks expire.',
      sources: [{ title: 'A.R.S. § 40-360.22 (azleg.gov)', url: 'https://azleg.gov/ars/40/00360-22.htm' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'You may not begin excavating until every facility is located and marked, or you are told marking is unnecessary (A.R.S. § 40-360.22). Responses are exchanged through Arizona 811\'s interactive positive response system. Fines up to $5,000 per violation.',
      sources: [
        { title: 'Arizona Corporation Commission: Underground facilities law', url: 'https://www.azcc.gov/safety/pipeline/underground-facilities-law' },
        { title: 'A.R.S. § 40-360.21 definitions (azleg.gov)', url: 'https://www.azleg.gov/ars/40/00360-21.htm' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches or less from a facility marked with stakes or paint.',
      sources: [
        { title: 'A.R.S. § 40-360.21 definitions (azleg.gov)', url: 'https://azleg.gov/ars/40/00360-21.htm' },
        { title: 'PHMSA Arizona state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Arizona%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    conflicts: [],
  },

  PA: {
    code: 'PA',
    name: 'Pennsylvania',
    slug: 'pennsylvania',
    center: 'Pennsylvania One Call (PA811)',
    centerUrl: 'https://www.pa1call.org/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Routine notice must be at least 3 and no more than 10 business days before excavation (complex projects: at least 10 business days). This tool does not count the day you call.',
      sources: [
        { title: '73 P.S. § 180 (Act 287), FindLaw copy', url: 'https://codes.findlaw.com/pa/title-73-ps-trade-and-commerce/pa-st-sect-73-180/' },
        { title: 'PennDOT: PA One Call information', url: 'https://www.penndot.gov/ProjectAndPrograms/RoadDesignEnvironment/RoadDesign/Right-ofWayandUtilities/UtilityRelocation/Documents/PA-One-Call-Information.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'businessDays', n: 10, status: 'excerpt',
      text: 'No more than 10 business days before excavation for routine work.',
      sources: [{ title: '73 P.S. § 180 (Act 287), FindLaw copy', url: 'https://codes.findlaw.com/pa/title-73-ps-trade-and-commerce/pa-st-sect-73-180/' }],
    },
    life: {
      kind: 'none', status: 'excerpt',
      text: 'The law sets no fixed ticket life, and you do not have to re-notify every 10 days. If markings are compromised, re-notify and wait another 3 working days.',
      sources: [
        { title: 'PA Dept. of Labor & Industry: Underground utility line protection FAQ', url: 'https://www.dli.pa.gov/Individuals/Labor-Management-Relations/llc/Pages/Underground-Utility-Line-Protection-FAQs.aspx' },
        { title: 'PHMSA Pennsylvania state law summary (2017)', url: 'https://primis.phmsa.dot.gov/Comm/StateDamagePrevention/State%20DP%20Law%20Summary/Pennsylvania%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
      caveat: 'Act 287 was amended in 2017 (Act 50) and 2024 (Act 127); current text not yet read in full.',
    },
    renew: {
      kind: 'none', status: 'excerpt',
      text: 'No scheduled renewal. Re-notify if marks are destroyed or compromised, then wait 3 more working days.',
      sources: [{ title: 'PA Dept. of Labor & Industry FAQ', url: 'https://www.dli.pa.gov/Individuals/Labor-Management-Relations/llc/Pages/Underground-Utility-Line-Protection-FAQs.aspx' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Facility owners answer through PA One Call\'s KARL system with one of 7 response codes; PA One Call faxes or phones you the tally. You can check a ticket\'s responses any time by calling KARL at 1-800-222-6470. A "999" (no response) is a violation by the owner, not a clear.',
      sources: [
        { title: 'PA Dept. of Labor & Industry FAQ', url: 'https://www.dli.pa.gov/Individuals/Labor-Management-Relations/llc/Pages/Underground-Utility-Line-Protection-FAQs.aspx' },
        { title: 'PA PUC: PA One Call safety update (2025)', url: 'https://www.puc.pa.gov/media/3607/3_kigerpaonecall_pucsafety_update_9-2025.pdf' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (per a 2017 federal summary of Act 287).',
      sources: [{ title: 'PHMSA Pennsylvania state law summary (2017)', url: 'https://primis.phmsa.dot.gov/Comm/StateDamagePrevention/State%20DP%20Law%20Summary/Pennsylvania%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },
  IL: {
    code: 'IL',
    name: 'Illinois',
    slug: 'illinois',
    center: 'JULIE (outside Chicago) / Chicago 811 (city of Chicago)',
    centerUrl: 'https://www.illinois1call.com/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 48, status: 'excerpt',
      text: 'Notify at least 48 hours, and no more than 14 calendar days, before you start. This tool does not count weekends or holidays toward the 48 hours, which can only make the start later.',
      sources: [
        { title: 'Illinois Commerce Commission: Call 811 before digging', url: 'https://www2.illinois.gov/IISNews/23114-ICC_Reminds_Illinoisans_Call_811_before_Digging.pdf' },
        { title: '220 ILCS 50 (Justia copy)', url: 'https://law.justia.com/codes/illinois/chapter-220/act-220-ilcs-50/' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 14, status: 'excerpt',
      text: 'No more than 14 calendar days before the start of excavation.',
      sources: [{ title: 'Illinois Commerce Commission: Call 811 before digging', url: 'https://www2.illinois.gov/IISNews/23114-ICC_Reminds_Illinoisans_Call_811_before_Digging.pdf' }],
    },
    startWindow: {
      kind: 'calendarDays', n: 14, status: 'excerpt',
      text: 'The project must begin within 14 calendar days of the call.',
      sources: [{ title: 'Illinois Commerce Commission: Call 811 before digging', url: 'https://www2.illinois.gov/IISNews/23114-ICC_Reminds_Illinoisans_Call_811_before_Digging.pdf' }],
    },
    life: {
      kind: 'calendarDays', n: 28, from: 'notified', status: 'excerpt',
      text: 'A locate request has a 28-day life. Marks stay valid for the life of the ticket or until they can no longer be seen.',
      sources: [
        { title: 'Illinois Commerce Commission: Call 811 before digging', url: 'https://www2.illinois.gov/IISNews/23114-ICC_Reminds_Illinoisans_Call_811_before_Digging.pdf' },
        { title: 'PHMSA Illinois state law summary (2017)', url: 'https://primis.phmsa.dot.gov/Comm/StateDamagePrevention/State%20DP%20Law%20Summary/Illinois%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'If the project will run past 28 calendar days, give a subsequent notice, which gives another 28 days.',
      sources: [{ title: '220 ILCS 50 (2005 Justia copy)', url: 'https://law.justia.com/codes/illinois/2005/chapter23/1286.html' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Since January 1, 2026, you must confirm through JULIE\'s positive response system, before digging, that every utility on the notice has posted a status. If one has not responded, you may proceed only after making a "no show" or "incomplete" request through JULIE.',
      sources: [{ title: 'Illinois Public Act 103-0614 (ilga.gov)', url: 'https://ilga.gov/ftp/Public%20Acts/103/103-0614.htm' }],
    },
    tolerance: { status: 'unverified', text: 'Not yet verified for Illinois.', sources: [] },
    conflicts: [],
  },

  NY: {
    code: 'NY',
    name: 'New York',
    slug: 'new-york',
    center: 'UDig NY (upstate) / 811 NYC & Long Island',
    centerUrl: 'https://udigny.org/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Place a location request at least 2 working days, and no more than 10 working days, before excavation starts (weekends and holidays not counted).',
      sources: [
        { title: 'UDig NY Excavator Manual (2024)', url: 'https://udigny.org/wp-content/uploads/2022/03/ExcavatorManual_English_2024web.pdf' },
        { title: 'NY PSC: 16 NYCRR Part 753 booklet (2025)', url: 'https://dps.ny.gov/system/files/documents/2025/06/ss753-booklet-2025.05.09-update.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 working days before excavation starts.',
      sources: [{ title: 'UDig NY Excavator Manual (2024)', url: 'https://udigny.org/wp-content/uploads/2022/03/ExcavatorManual_English_2024web.pdf' }],
    },
    startWindow: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'Work must begin within 10 working days or the request is no longer valid; past the start date you need a new location request. (This tool counts the 10 days from your call, skipping weekends only, so its date is never late.)',
      sources: [
        { title: 'NYC DDC Damage Prevention Seminar (2024)', url: 'https://www.nyc.gov/assets/ddc/downloads/publications/2024DamagePreventionSeminar.pdf' },
        { title: 'UDig NY Excavator Manual (2024)', url: 'https://udigny.org/wp-content/uploads/2022/03/ExcavatorManual_English_2024web.pdf' },
      ],
    },
    life: {
      kind: 'none', status: 'excerpt',
      text: 'Once work has started, preserve and maintain the marks (16 NYCRR 753-3.5); there is no fixed expiry date in the sources found. If the start is postponed so that more than 10 working days pass after the lines were marked, submit a new request.',
      sources: [
        { title: '811 NYC & Long Island: postponed or expired tickets', url: 'https://newyork-811.com/?p=16917' },
        { title: 'PHMSA New York state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/New%20York%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    renew: {
      kind: 'none', status: 'excerpt',
      text: 'Notify the one-call center again if the excavation is postponed more than 10 working days (Part 753-3.1(d)(2)) or if marks are lost.',
      sources: [{ title: '811 NYC & Long Island: postponed or expired tickets', url: 'https://newyork-811.com/?p=16917' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Utilities post a status to your ticket. If you get no email or fax response, check the ticket\'s status (811 NYC & Long Island: Ticket Check, 877-811-7701, or managetickets.com) before starting.',
      sources: [{ title: '811 NYC & Long Island: positive response', url: 'https://newyork-811.com/?p=17173' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (per a 2017 federal summary of 16 NYCRR 753). Not yet confirmed in the current rule text.',
      sources: [{ title: 'PHMSA New York state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/New%20York%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  MI: {
    code: 'MI',
    name: 'Michigan',
    slug: 'michigan',
    center: 'MISS DIG 811',
    centerUrl: 'https://www.missdig811.org/',
    tz: 'America/Detroit',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 72, status: 'excerpt',
      text: 'The law requires a dig notice at least 72 hours, and no more than 14 calendar days, before excavation; MISS DIG describes a normal ticket as marked within 3 business days. This tool counts 72 hours on working days only (weekends and holidays skipped).',
      sources: [
        { title: 'MISS DIG Act, 2013 PA 174 (legislature.mi.gov)', url: 'https://www.legislature.mi.gov/documents/mcl/archive/2026/September/mcl-Act-174-of-2013.pdf' },
        { title: 'MISS DIG 811: Homeowners introduction', url: 'https://www.missdig811.org/homeowners/introduction.html' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 14, status: 'excerpt',
      text: 'No more than 14 calendar days before the start of excavation.',
      sources: [{ title: 'MISS DIG Act, 2013 PA 174 (legislature.mi.gov)', url: 'https://www.legislature.mi.gov/documents/mcl/archive/2026/September/mcl-Act-174-of-2013.pdf' }],
    },
    startWindow: {
      kind: 'calendarDays', n: 14, from: 'legalStart', status: 'excerpt',
      text: 'Excavation must begin within 14 calendar days of the dig start date on the ticket, or you need a new ticket. (This tool counts from the earliest legal start, which is never later than the date on the ticket.)',
      sources: [{ title: 'MISS DIG 811: Homeowners introduction', url: 'https://www.missdig811.org/homeowners/introduction.html' }],
    },
    life: {
      kind: 'calendarDays', n: 21, from: 'startDate', status: 'excerpt',
      text: 'A ticket is valid for 21 days from the start date on the ticket (180 days if the notice says the work will take longer than 21 days). This tool counts from your call date, which is on or before the start date, so its date can only be early.',
      sources: [{ title: 'MISS DIG Act, 2013 PA 174 (legislature.mi.gov)', url: 'https://www.legislature.mi.gov/documents/mcl/archive/2026/September/mcl-Act-174-of-2013.pdf' }],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'No extension: if work will continue past 21 days, submit a new ticket before it expires. Work on an expired ticket is treated as if no ticket had been placed. Larger jobs should use a Project 180-Day ticket.',
      sources: [
        { title: 'MISS DIG 811: FAQ', url: 'https://www.missdig811.org/get-started/i-want-to-dig/faq.html' },
        { title: 'MISS DIG 811: Ticket types (2024)', url: 'https://missdig811.org/cm/dpl/downloads/content/1091/Ticket_Types_7-24-2024.pdf' },
      ],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Use the positive response system to see whether every facility owner on the ticket has responded. For any "Has Not Responded" or "Not Complete", ask MISS DIG for help before digging near those lines.',
      sources: [{ title: 'MISS DIG Act, 2013 PA 174 (legislature.mi.gov)', url: 'https://www.legislature.mi.gov/documents/mcl/archive/2026/September/mcl-Act-174-of-2013.pdf' }],
    },
    tolerance: {
      status: 'excerpt',
      text: 'Michigan uses a "caution zone": 48 inches on either side of the marks. More than 4 feet from the marks is a safe zone where power equipment may be used without exposing the line.',
      sources: [
        { title: 'MISS DIG Act, 2013 PA 174 (legislature.mi.gov)', url: 'https://www.legislature.mi.gov/documents/mcl/archive/2026/September/mcl-Act-174-of-2013.pdf' },
        { title: 'MISS DIG 811: Homeowners introduction', url: 'https://www.missdig811.org/homeowners/introduction.html' },
      ],
    },
    conflicts: [],
  },

  VA: {
    code: 'VA',
    name: 'Virginia',
    slug: 'virginia',
    center: 'Virginia 811',
    centerUrl: 'https://va811.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Virginia 811 advises requesting your ticket at least 3 working days before you plan to dig. (The statute section itself has not been read yet.)',
      sources: [{ title: 'Virginia 811: Excavator FAQ', url: 'https://va811.com/excavators/questions-from-excavators/' }],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'workingDays', n: 15, from: 'notified', status: 'excerpt',
      text: 'A notice is valid for 15 working days from 7:00 a.m. on the next working day after the request, or 15 working days after a scheduled excavation date given to the center, whichever is later. This tool counts weekdays only (holidays not skipped), so its date is never late.',
      sources: [{ title: 'Va. Code § 56-265.17 (law.lis.virginia.gov)', url: 'https://law.lis.virginia.gov/vacode/title56/chapter10.3/section56-265.17/' }],
    },
    renew: {
      kind: 'businessDaysBefore', n: 3, status: 'excerpt',
      text: 'If the job will take longer than 15 working days, contact VA811 3 working days before expiration and request an Update ticket; it extends the ticket another 15 working days (the update may get a new ticket number). Excavating on an expired ticket violates Virginia law. Faded marks: ask for a Remark.',
      sources: [
        { title: 'Virginia 811: Excavator FAQ', url: 'https://va811.com/excavators/questions-from-excavators/' },
        { title: 'Virginia 811: Ticket types (2026)', url: 'https://va811.com/wp-content/uploads/2026/05/Ticket-Types-5-15-26.pdf' },
      ],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'No excavation may begin before you review and heed the positive response marking status of the area (Va. Code § 56-265.24(A)). Check at VA811.com, by calling 811, or the SCC positive response line 1-800-552-3120. If you find unmarked lines the system doesn\'t show, don\'t start: call 811 and request a Three Hour Notice.',
      sources: [
        { title: 'Va. Code § 56-265.24 (law.lis.virginia.gov)', url: 'https://law.lis.virginia.gov/vacode/title56/section56-265.24/' },
        { title: 'Virginia SCC: Positive Response System', url: 'https://scc.virginia.gov/pages/Positive-Response-System' },
        { title: '20VAC5-309-180 (law.lis.virginia.gov)', url: 'https://law.lis.virginia.gov/admincode/title20/agency5/chapter309/section180/' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '2 feet (24 inches) on either side of the marked location of the line.',
      sources: [
        { title: 'Va. Code § 56-265.24 (law.lis.virginia.gov)', url: 'https://law.lis.virginia.gov/vacode/title56/chapter10.3' },
        { title: 'PHMSA Virginia state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Virginia%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    conflicts: [],
  },

  WA: {
    code: 'WA',
    name: 'Washington',
    slug: 'washington',
    center: 'Washington 811 (state info: Utilities and Transportation Commission)',
    centerUrl: 'https://www.utc.wa.gov/node/158',
    tz: 'America/Los_Angeles',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify the one-number locator service at least 2 business days, and no more than 10 business days, before the scheduled work. Operators have 2 business days to locate.',
      sources: [{ title: 'RCW 19.122.030 (app.leg.wa.gov)', url: 'https://app.leg.wa.gov/RCW/default.aspx?cite=19.122.030' }],
    },
    maxAdvance: {
      kind: 'businessDays', n: 10, status: 'excerpt',
      text: 'No more than 10 business days before the scheduled work.',
      sources: [{ title: 'RCW 19.122.030 (app.leg.wa.gov)', url: 'https://app.leg.wa.gov/RCW/default.aspx?cite=19.122.030' }],
    },
    life: {
      kind: 'calendarDays', n: 45, from: 'notified', status: 'excerpt',
      text: 'Utility markings expire 45 calendar days from the date you notified the locator service (or when the project ends, if sooner).',
      sources: [{ title: 'RCW 19.122.030 (app.leg.wa.gov)', url: 'https://app.leg.wa.gov/RCW/default.aspx?cite=19.122.030' }],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'Keep the marks maintained for up to 45 days; after that, request a new locate (additional notice to the one-number locator service) before digging further.',
      sources: [
        { title: 'WA UTC: Changes to dig law take effect July 27 (2025)', url: 'https://www.utc.wa.gov/news/2025/changes-washington-dig-law-take-effect-july-27' },
        { title: 'RCW 19.122.030', url: 'https://lawfilesext.leg.wa.gov/Law/RCW/RCW%20%2019%20%20TITLE/RCW%20%2019%20.122%20%20CHAPTER/RCW%20%2019%20.122%20.030.htm' },
      ],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Since January 1, 2026, you may not start excavating until you have received a positive response from every operator with facilities in the notice area. Before notifying, mark the dig boundary with white lining (or white pin flags) and give the work-to-begin date in the notice.',
      sources: [
        { title: 'RCW 19.122.030 (lawfilesext.leg.wa.gov)', url: 'https://lawfilesext.leg.wa.gov/Law/RCW/RCW%20%2019%20%20TITLE/RCW%20%2019%20.122%20%20CHAPTER/RCW%20%2019%20.122%20.030.htm' },
        { title: 'WA UTC: Changes to dig law take effect July 27 (2025)', url: 'https://www.utc.wa.gov/news/2025/changes-washington-dig-law-take-effect-july-27' },
      ],
    },
    tolerance: { status: 'unverified', text: 'Not yet verified for Washington.', sources: [] },
    conflicts: [],
  },
  CO: {
    code: 'CO',
    name: 'Colorado',
    slug: 'colorado',
    center: 'Colorado 811',
    centerUrl: 'https://www.colorado811.org/',
    tz: 'America/Denver',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'conflict',
      text: 'The statute requires notice at least 2 business days before digging, not counting the day of notice. Colorado 811\'s excavator page says 3 business days. This tool uses 3.',
      sources: [
        { title: 'Colorado 811: Professional excavators', url: 'https://www.colorado811.org/professional-excavators' },
        { title: 'Colorado 811: Excavators', url: 'https://www.colorado811.org/excavators/' },
        { title: 'PHMSA Colorado state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Colorado%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 30, from: 'notified', status: 'excerpt',
      text: 'Locate marks are valid for 30 days (from the ticket\'s due date) or until they are no longer visible, whichever comes first. This tool counts from your call date, which is earlier.',
      sources: [
        { title: 'Colorado OPS: Best practices for locating and marking', url: 'https://ops.colorado.gov/sites/ops/files/documents/BestPracticeLocatingMarking_0.pdf' },
        { title: 'Denver Water: Locate lines before digging', url: 'https://www.denverwater.org/contractors/construction-information/locate-lines-before-digging' },
      ],
    },
    renew: {
      kind: 'businessDaysBefore', n: 2, status: 'excerpt',
      text: 'For longer projects, request an update or new ticket at least 2 business days before the marks expire.',
      sources: [{ title: 'Denver Water: Locate lines before digging', url: 'https://www.denverwater.org/contractors/construction-information/locate-lines-before-digging' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Start digging only once your online ticket shows a Positive Response status and you have checked that all physical marks are complete. After the "locate by" date, review the positive responses before excavating, and keep them on site to compare with the marks.',
      sources: [
        { title: 'Colorado 811: Before you dig', url: 'https://www.colorado811.org/professional-excavators/before-you-dig' },
        { title: 'Denver Water: Locate lines before digging', url: 'https://www.denverwater.org/contractors/construction-information/locate-lines-before-digging' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '18 inches from the marks in every direction (C.R.S. § 9-1.5-103(4)(c)(I)); dig only by hand inside it.',
      sources: [
        { title: 'Colorado 811: What you need to know', url: 'https://colorado811.org/residential-digging/what-you-need-to-know' },
        { title: 'PHMSA Colorado state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Colorado%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    conflicts: ['Notice period: 2 business days (statute, per federal summary) vs 3 business days (Colorado 811 excavator page). The calculator uses 3.'],
  },

  NJ: {
    code: 'NJ',
    name: 'New Jersey',
    slug: 'new-jersey',
    center: 'New Jersey One Call (811)',
    centerUrl: 'https://www.nj1-call.org/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify the One-Call center at least 3 business days, and no more than 10 business days, before you start.',
      sources: [{ title: 'N.J.A.C. 14:2-3.1 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-14-2-3-1' }],
    },
    maxAdvance: {
      kind: 'businessDays', n: 10, status: 'excerpt',
      text: 'No more than 10 business days before beginning.',
      sources: [{ title: 'N.J.A.C. 14:2-3.1 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-14-2-3-1' }],
    },
    startWindow: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'If work does not start within 10 business days of the notice, the notice is no longer valid.',
      sources: [{ title: 'N.J.A.C. 14:2-3.1 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-14-2-3-1' }],
    },
    life: {
      kind: 'workingDays', n: 45, from: 'notified', status: 'excerpt',
      text: 'For work started within 10 business days, the notice stays valid for 45 business days from the notification, as long as you maintain the markout. (Older versions of the rule said 30 business days.) This tool counts weekdays only, so its date is never late.',
      sources: [
        { title: 'N.J.A.C. 14:2-3.1 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-14-2-3-1' },
        { title: 'NJ BPU: One Call rules, chapter 2 (2021)', url: 'https://nj.gov/bpu/pdf/rules/Chapter%202%20One%20Call%20Rules%2010.28.21%20Clean%20Version.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified. Give a new notice before the 45 business days run out if work continues.', sources: [] },
    positiveResponse: {
      status: 'excerpt',
      text: 'Operators must give an electronic positive response to the One-Call system within 3 business days of the notice (N.J.A.C. 14:2-4.2, amended 2022). Check the responses on your ticket before digging.',
      sources: [{ title: 'N.J.A.C. 14:2-4.2 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-14-2-4-2' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (per a 2017 federal summary citing N.J.S. 48:2-80 and 48:2-82).',
      sources: [{ title: 'PHMSA New Jersey state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/New%20Jersey%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  IN: {
    code: 'IN',
    name: 'Indiana',
    slug: 'indiana',
    center: 'Indiana 811',
    centerUrl: 'https://indiana811.org/',
    tz: 'America/Indiana/Indianapolis',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, startTime: '07:00', status: 'excerpt',
      text: 'Operators have 2 full working days after your notice (not counting Saturdays, Sundays and legal holidays) to mark, with the deadline at 7:00 a.m. on the next working day. Since January 1, 2025 you may start sooner if every operator has positively responded that it is marked or clear.',
      sources: [
        { title: '170 IAC 5-5 (Indiana Utility Regulatory Commission)', url: 'https://secure.in.gov/iurc/files/IAC-170-Rule-5-5.pdf' },
        { title: 'Indiana 811: Law change, January 2025', url: 'https://indiana811.org/wp-content/uploads/2024/10/Website-Law-Change-Jan.-2025.pdf' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 20, from: 'notified', lastDay: 'nthDayAfter', status: 'excerpt',
      text: 'A ticket expires at 11:59 p.m. (Indianapolis time) 20 calendar days after the date the notice was submitted (170 IAC 5-5-1.3).',
      sources: [
        { title: '170 IAC 5-5 (Indiana Utility Regulatory Commission)', url: 'https://secure.in.gov/iurc/files/IAC-170-Rule-5-5.pdf' },
        { title: 'Indiana 811: IURC rule changes for excavators', url: 'https://indiana811.org/wp-content/uploads/2023/09/IURC-Rule-Making-Changes-to-811-for-excavator.pdf' },
      ],
    },
    renew: {
      kind: 'businessDaysBefore', n: 2, status: 'excerpt',
      text: 'If digging won\'t finish before expiration, create an extension (marks still visible) or a remark at least 2 full working days before the ticket expires.',
      sources: [
        { title: 'Indiana 811: Exactix Pro quick reference (2024)', url: 'https://indiana811.org/wp-content/uploads/2024/02/IN-Exactix-Pro-Quick-Reference-Guide-01-2024.pdf' },
        { title: 'Indiana 811: FAQs for pros', url: 'https://indiana811.org/pros/faqs-pros/' },
      ],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Operators report through positive response that the area is marked or clear. If all of them have, you may start before the 2 working days are up.',
      sources: [{ title: 'Indiana 811: Law change, January 2025', url: 'https://indiana811.org/wp-content/uploads/2024/10/Website-Law-Change-Jan.-2025.pdf' }],
    },
    tolerance: {
      status: 'excerpt',
      text: 'Since January 1, 2025 (HB 1122): the width of the facility plus at least 2 feet on each side.',
      sources: [{ title: 'Indiana HB 1122 (2024), enrolled', url: 'https://legiscan.com/IN/text/HB1122/id/2943185/Indiana-2024-HB1122-Enrolled.pdf' }],
    },
    conflicts: [],
  },

  TN: {
    code: 'TN',
    name: 'Tennessee',
    slug: 'tennessee',
    center: 'Tennessee 811',
    centerUrl: 'https://www.tenn811.com/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 3 working days, and no more than 10 full working days, before excavating (Tennessee 811: 72 hours, excluding weekends and holidays).',
      sources: [
        { title: 'Tenn. Code § 65-31-106 (2019, Justia copy)', url: 'https://law.justia.com/codes/tennessee/2019/title-65/chapter-31/section-65-31-106/' },
        { title: 'Tennessee 811: Excavators', url: 'https://www.tenn811.com/excavators' },
      ],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 full working days before excavating.',
      sources: [{ title: 'Tenn. Code § 65-31-106 (2019, Justia copy)', url: 'https://law.justia.com/codes/tennessee/2019/title-65/chapter-31/section-65-31-106/' }],
    },
    life: {
      kind: 'calendarDays', n: 15, from: 'legalStart', status: 'excerpt',
      text: 'A normal ticket is valid for 15 calendar days after the legal start date. This tool counts the legal start date as day 1, the earlier reading.',
      sources: [
        { title: 'Tennessee 811: FAQ', url: 'https://www.tenn811.com/faq' },
        { title: 'Tennessee 811: Ticket types (2024)', url: 'https://irp.cdn-website.com/a09c07bd/files/uploaded/TN811+Ticket+Types+2024.pdf' },
      ],
    },
    renew: {
      kind: 'businessDaysBefore', n: 3, status: 'excerpt',
      text: 'If the job will run past 15 days, request an update 3 working days before the ticket expires.',
      sources: [{ title: 'Tennessee 811: FAQ', url: 'https://www.tenn811.com/faq' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'You can dig once every utility on the ticket has responded through Positive Response, or your legal start date and time has arrived. Compare response codes to the marks on site. If not all utilities have responded after 3 working days, or you see signs of unmarked lines, the law requires a 2nd Notice through 811 (calling the utility directly does not count).',
      sources: [{ title: 'Tennessee 811: Positive response information', url: 'https://tenn811.com/positive-response' }],
    },
    tolerance: {
      status: 'excerpt',
      text: 'The width of the buried facility plus 2 feet (24 inches) on each side. Use reasonable care inside it.',
      sources: [
        { title: 'Tennessee 811: FAQ', url: 'https://www.tenn811.com/faq' },
        { title: 'PHMSA Tennessee state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Tennessee%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    conflicts: [],
  },

  MO: {
    code: 'MO',
    name: 'Missouri',
    slug: 'missouri',
    center: 'Missouri One Call System',
    centerUrl: 'https://www.mo1call.com/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'conflict',
      text: 'Missouri One Call\'s excavator manual and MoDOT say at least 3 working days (and no more than 10) before digging; a 2017 federal summary of the statute says 2 working days. The 2 working days begin at midnight after the center receives the request. This tool uses 3.',
      sources: [
        { title: 'Missouri One Call System: Excavator manual', url: 'https://issuu.com/missourionecallsystem/docs/excavmanual' },
        { title: 'MoDOT Engineering Policy Guide: Missouri One Call System', url: 'https://epg.modot.org/index.php/Category:142_Missouri_One_Call_System' },
        { title: 'PHMSA Missouri state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Missouri%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 working days before digging.',
      sources: [{ title: 'Missouri One Call System: Excavator manual', url: 'https://issuu.com/missourionecallsystem/docs/excavmanual' }],
    },
    startWindow: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'If you cannot begin within 10 working days as described in the request, make a relocate request before you begin.',
      sources: [{ title: 'RSMo 319.026 (revisor.mo.gov)', url: 'https://revisor.mo.gov/main/OneSection.aspx?section=319.026' }],
    },
    life: {
      kind: 'none', status: 'excerpt',
      text: 'The statute does not set a ticket life (per the 2017 federal summary). Start within 10 working days, and re-request if marks are lost.',
      sources: [{ title: 'PHMSA Missouri state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Missouri%20State_DP_Law_Summary_%2020170807.pdf' }],
      caveat: 'A 2025 bill (SB 133) proposed replacing parts of chapter 319; enactment not confirmed.',
    },
    renew: { kind: 'none', status: 'unverified', text: 'Not yet verified.', sources: [] },
    positiveResponse: {
      status: 'excerpt',
      text: 'The law does not require operators to contact the excavator, but you must call again if an operator has not responded (per a 2017 federal summary).',
      sources: [{ title: 'PHMSA Missouri state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Missouri%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (per a 2017 federal summary citing RSMo 319.015(1)).',
      sources: [{ title: 'PHMSA Missouri state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Missouri%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: ['Notice period: 3 working days (Missouri One Call manual, MoDOT) vs 2 working days (2017 federal summary). The calculator uses 3.'],
  },
  MN: {
    code: 'MN',
    name: 'Minnesota',
    slug: 'minnesota',
    center: 'Gopher State One Call',
    centerUrl: 'https://www.gopherstateonecall.org/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify at least 48 hours before digging, excluding the day of notification, Saturdays, Sundays and holidays, and no more than 14 calendar days before. Jobs one mile or longer need an on-site "Meet" ticket first (since Aug. 1, 2024).',
      sources: [
        { title: 'Minn. Stat. § 216D.04 (2025, revisor.mn.gov)', url: 'https://www.revisor.mn.gov/statutes/?id=216D.04' },
        { title: 'MN DPS Office of Pipeline Safety: Alert Notice 01-2026', url: 'https://dps.mn.gov/divisions/ops/pipeline-operators/policies/alert-notices/al-01-2026' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 14, status: 'excerpt',
      text: 'No more than 14 calendar days before beginning.',
      sources: [{ title: 'Minn. Stat. § 216D.04 (2025, revisor.mn.gov)', url: 'https://www.revisor.mn.gov/statutes/?id=216D.04' }],
    },
    life: {
      kind: 'calendarDays', n: 14, from: 'legalStart', status: 'excerpt',
      text: 'A notice is valid for 14 calendar days from the start time stated on the notice. This tool counts from the earliest legal start (never later than the stated start), with that day as day 1.',
      sources: [{ title: 'Minn. Stat. § 216D.04 subd. 1(c) (revisor.mn.gov)', url: 'https://www.revisor.mn.gov/statutes/?id=216D.04' }],
    },
    renew: {
      kind: 'businessDaysBefore', n: 2, status: 'excerpt',
      text: 'If work continues past expiration, serve an additional notice at least 48 hours (excluding weekends and holidays) before the original notice expires. Longer validity (up to 6 months) is possible by arrangement with the operators.',
      sources: [{ title: 'Minn. Stat. § 216D.04 subd. 1(c) (revisor.mn.gov)', url: 'https://www.revisor.mn.gov/statutes/?id=216D.04' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Since August 1, 2026, operators must send an electronic positive response through Gopher State One Call. Check GSOC\'s Positive Response site before digging to see whether each utility has responded or visited the site.',
      sources: [
        { title: 'MN DPS Office of Pipeline Safety: Alert Notice 02-2026', url: 'https://dps.mn.gov/divisions/ops/pipeline-operators/policies/alert-notices/al-02-2026' },
        { title: 'League of Minnesota Cities: notice from Gopher State One Call', url: 'https://www.lmc.org/news-publications/publications/city-spot/minnesota-facility-operators/' },
        { title: 'Gopher State One Call: How GSOC works', url: 'https://www.gopherstateonecall.org/13-homeowners/24-how-gsoc-works' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (per a 2017 federal summary citing § 216D.04 subd. 3). Not yet confirmed in the current text.',
      sources: [{ title: 'PHMSA Minnesota state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Minnesota%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  WI: {
    code: 'WI',
    name: 'Wisconsin',
    slug: 'wisconsin',
    center: 'Diggers Hotline',
    centerUrl: 'https://www.diggershotline.com/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 3 working days (not Saturdays, Sundays or legal holidays) before non-emergency digging.',
      sources: [
        { title: 'Wis. Stat. § 182.0175 (docs.legis.wisconsin.gov)', url: 'https://docs.legis.wisconsin.gov/statutes/statutes/182/0175/2?up=1' },
        { title: 'PSC of Wisconsin: Diggers Hotline', url: 'https://psc.wi.gov/Pages/ForConsumers/DiggersHotline.aspx' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    startWindow: {
      kind: 'calendarDays', n: 10, from: 'legalStart', status: 'excerpt',
      text: 'If work does not start within 10 calendar days of the scheduled start date, give a new 3-day notice. This tool counts from the earliest legal start, with that day as day 1.',
      sources: [
        { title: 'Diggers Hotline field manual (2021)', url: 'https://www.diggershotline.com/assets/uploads/2023/08/FIELD-MANUAL%20-%20SEPT%202021.pdf' },
        { title: 'PHMSA Wisconsin state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Wisconsin%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    life: {
      kind: 'none', status: 'excerpt',
      text: 'Once work has started, the ticket stays good while work continues. If work is interrupted for more than 10 calendar days, give a new 3-day notice.',
      sources: [{ title: 'Diggers Hotline field manual (2021)', url: 'https://www.diggershotline.com/assets/uploads/2023/08/FIELD-MANUAL%20-%20SEPT%202021.pdf' }],
    },
    renew: {
      kind: 'none', status: 'excerpt',
      text: 'Re-notify if work stops for more than 10 calendar days. A relocate filed after a ticket expires is treated as a new ticket.',
      sources: [{ title: 'Diggers Hotline field manual (2021)', url: 'https://www.diggershotline.com/assets/uploads/2023/08/FIELD-MANUAL%20-%20SEPT%202021.pdf' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Positive response is a voluntary program: locators that participate post the field status of the marks to your ticket (shown in ticket details and in emails if you give an email address). "Not Participating" or "No Response" does not mean clear; check the marks on site.',
      sources: [{ title: 'Diggers Hotline: Positive response info', url: 'https://www.diggershotline.com/positive-response-info' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '18 inches on each side of a marked facility.',
      sources: [
        { title: 'PSC of Wisconsin: Natural gas excavator safety', url: 'https://psc.wi.gov/Pages/ServiceType/Energy/PipelineSafety/NaturalGasExcavatorSafety.aspx' },
        { title: 'PHMSA Wisconsin state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Wisconsin%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    conflicts: [],
  },

  MA: {
    code: 'MA',
    name: 'Massachusetts',
    slug: 'massachusetts',
    center: 'Dig Safe',
    centerUrl: 'https://www.digsafe.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 72, status: 'excerpt',
      text: 'Contact Dig Safe at least 72 business hours before excavating; Saturdays, Sundays and holidays are not counted (G.L. c. 82, § 40A).',
      sources: [{ title: 'Mass.gov: About Dig Safe', url: 'https://www.mass.gov/guides/about-dig-safe' }],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 30, from: 'notified', status: 'conflict',
      text: 'Mass.gov and Dig Safe say a ticket is valid for 30 days. A 2017 federal summary says the ticket does not expire while digging is continuous. This tool uses 30 days.',
      sources: [
        { title: 'Mass.gov: About Dig Safe', url: 'https://www.mass.gov/guides/about-dig-safe' },
        { title: 'Dig Safe: FAQs', url: 'https://www.digsafe.com/faqs' },
        { title: 'PHMSA Massachusetts state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Massachusetts%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified. Get a new ticket before 30 days run out if work continues.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Massachusetts.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches.',
      sources: [
        { title: 'Mass.gov: About Dig Safe', url: 'https://www.mass.gov/guides/about-dig-safe' },
        { title: 'PHMSA Massachusetts state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Massachusetts%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    conflicts: ['Ticket life: 30 days (Mass.gov, Dig Safe) vs no expiry during continuous digging (2017 federal summary). The calculator uses 30 days.'],
  },

  MD: {
    code: 'MD',
    name: 'Maryland',
    slug: 'maryland',
    center: 'Miss Utility (Maryland)',
    centerUrl: 'https://www.missutility.net/maryland/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Select a start work date no sooner than 3 business days, and no later than 12 business days, after the ticket is made.',
      sources: [
        { title: 'Md. Code, Public Utilities § 12-124 (2026, mgaleg.maryland.gov)', url: 'https://mgaleg.maryland.gov/2026RS/Statute_Web/gpu/12-124.pdf' },
        { title: 'Miss Utility: Maryland', url: 'https://www.missutility.net/maryland/' },
      ],
    },
    maxAdvance: {
      kind: 'businessDays', n: 12, status: 'excerpt',
      text: 'The start work date can be no later than 12 business days after the ticket is made.',
      sources: [{ title: 'Md. Code, Public Utilities § 12-124 (2026)', url: 'https://mgaleg.maryland.gov/2026RS/Statute_Web/gpu/12-124.pdf' }],
    },
    life: {
      kind: 'workingDays', n: 12, from: 'legalStart', status: 'excerpt',
      text: 'A ticket is valid for 12 business days after the selected start work date. This tool counts from the earliest legal start, which is never later than the date you select.',
      sources: [
        { title: 'Md. Code, Public Utilities § 12-124 (2026)', url: 'https://mgaleg.maryland.gov/2026RS/Statute_Web/gpu/12-124.pdf' },
        { title: 'Miss Utility: Maryland', url: 'https://www.missutility.net/maryland/' },
      ],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'Get a new ticket before the 12 business days run out if work continues. Once a ticket expires it is locked: it can no longer be updated or used for a discrepancy report, and digging on it is a violation.',
      sources: [
        { title: 'Miss Utility: Maryland', url: 'https://www.missutility.net/maryland/' },
        { title: 'Md. Code, Public Utilities § 12-125 (2026)', url: 'https://mgaleg.maryland.gov/2026RS/Statute_Web/gpu/12-125.pdf' },
      ],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Within 2 business days after the ticket reaches them, or before the selected start date, each owner must mark its facilities or respond through the one-call system.',
      sources: [{ title: 'Md. Code, Public Utilities § 12-125 (2026)', url: 'https://mgaleg.maryland.gov/2026RS/Statute_Web/gpu/12-125.pdf' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (per a 2017 federal summary citing § 12-126(b)(1)).',
      sources: [{ title: 'PHMSA Maryland state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Maryland%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  SC: {
    code: 'SC',
    name: 'South Carolina',
    slug: 'south-carolina',
    center: 'SC811',
    centerUrl: 'https://sc811.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'excerpt',
      text: 'Locators have 3 full working days to mark, not counting the day the request is submitted, weekends or holidays.',
      sources: [
        { title: 'SC811 Excavator Manual (2026)', url: 'https://sc811.com/wp-content/uploads/2026/05/Excavator-Manual-2026.pdf' },
        { title: 'S.C. Code Title 58 ch. 36 (scstatehouse.gov)', url: 'https://scstatehouse.gov/code/t58c036.php' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'workingDays', n: 15, from: 'legalStart', countBaseDay: true, status: 'excerpt',
      text: 'A normal locate request is valid for 15 working days from its start time. This tool counts the start day as day 1, the earlier reading.',
      sources: [
        { title: 'SC811 Excavator Manual (2026)', url: 'https://sc811.com/wp-content/uploads/2026/05/Excavator-Manual-2026.pdf' },
        { title: 'PHMSA South Carolina state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/South%20Carolina%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified. Get a new ticket before 15 working days run out if work continues.', sources: [] },
    positiveResponse: {
      status: 'excerpt',
      text: 'Before beginning work you must check Positive Response to verify that every facility operator has responded (in Exactix or on SC811\'s site).',
      sources: [
        { title: 'SC811: Positive response', url: 'https://stats.sc811.com/pr' },
        { title: 'SC811 Excavator Web Tickets manual (2026)', url: 'https://sc811.com/wp-content/uploads/2026/07/Excavator-Web-Tickets-Manual_Update-5-2026-1.pdf' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: 'For a facility of known diameter: half the diameter plus 24 inches on each side (2012 Act text; current figure not yet confirmed). Subaqueous: 15 feet either side.',
      sources: [
        { title: 'SC811: State law (2012 Act)', url: 'https://sc811.com/wp-content/uploads/2024/07/State-law-2012-1.pdf' },
        { title: 'SC811 Excavator Manual (2026)', url: 'https://sc811.com/wp-content/uploads/2026/05/Excavator-Manual-2026.pdf' },
      ],
    },
    conflicts: [],
  },
  AL: {
    code: 'AL',
    name: 'Alabama',
    slug: 'alabama',
    center: 'Alabama 811',
    centerUrl: null,
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 2 full working days (not counting the day of notification), and no more than 10 working days, before the proposed start.',
      sources: [{ title: 'Ala. Code § 37-15-4 (2022, Justia copy)', url: 'https://law.justia.com/codes/alabama/2022/title-37/chapter-15/section-37-15-4/' }],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 working days before the proposed start of excavation.',
      sources: [{ title: 'Ala. Code § 37-15-4 (2022, Justia copy)', url: 'https://law.justia.com/codes/alabama/2022/title-37/chapter-15/section-37-15-4/' }],
    },
    life: {
      kind: 'workingDays', n: 20, from: 'legalStart', countBaseDay: true, status: 'excerpt',
      text: 'A notice is valid for 20 working days from the proposed starting date (30 working days for demolition), since January 1, 2020. Older summaries (2017) said 10. This tool counts the start day as day 1.',
      sources: [
        { title: 'Ala. Code § 37-15-4(d) (2020, Justia copy)', url: 'https://law.justia.com/codes/alabama/2020/title-37/chapter-15/section-37-15-4/' },
        { title: 'University of Alabama: locate procedures (notes the 2020 change)', url: 'https://constructionpublicinfo.ua.edu/wp-content/uploads/Front-End-Docs/Category-2-Contract-Requirements/Underground-Utilities-Locate-and-Pre-Excavation-Procedures.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Alabama.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (per a 2017 federal summary citing Ala. Code § 37-15-2(1)).',
      sources: [{ title: 'PHMSA Alabama state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Alabama%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  LA: {
    code: 'LA',
    name: 'Louisiana',
    slug: 'louisiana',
    center: 'Louisiana 811',
    centerUrl: 'https://www.laonecall.com/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 48, status: 'excerpt',
      text: 'Give notice at least 48 hours, and no more than 120 hours, before excavation, excluding weekends and holidays.',
      sources: [{ title: 'La. R.S. 40:1749.13 (legis.la.gov)', url: 'https://legis.la.gov/legis/Law.aspx?d=97829' }],
      caveat: 'A 2023 amendment removed the statute\'s list of holidays; which days count as holidays now is not confirmed.',
    },
    maxAdvance: {
      status: 'excerpt',
      text: 'No more than 120 hours (excluding weekends and holidays) before excavation.',
      sources: [{ title: 'La. R.S. 40:1749.13 (legis.la.gov)', url: 'https://legis.la.gov/legis/Law.aspx?d=97829' }],
    },
    startWindow: {
      kind: 'calendarDays', n: 5, from: 'legalStart', status: 'excerpt',
      text: 'Since August 1, 2023, work must start no more than 120 hours after the mark-by time. This tool counts 5 calendar days from the earliest legal start (that day as day 1), which is never later.',
      sources: [{ title: 'Louisiana HB 292 (2023) digest (legis.la.gov)', url: 'https://www.legis.la.gov/legis/ViewDocument.aspx?d=1336815' }],
    },
    life: {
      kind: 'calendarDays', n: 20, from: 'notified', status: 'excerpt',
      text: 'Ticket life of 20 days (30 for forestry or agricultural excavators), per a 2017 federal summary. May have changed with the 2023 amendments.',
      sources: [{ title: 'PHMSA Louisiana state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Louisiana%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Louisiana.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (per a 2017 federal summary).',
      sources: [{ title: 'PHMSA Louisiana state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Louisiana%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  KY: {
    code: 'KY',
    name: 'Kentucky',
    slug: 'kentucky',
    center: 'Kentucky 811',
    centerUrl: 'https://kentucky811.org/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 2 and no more than 10 working days before excavating (older text said "full business days").',
      sources: [
        { title: 'KRS 367.4911 (apps.legislature.ky.gov)', url: 'https://apps.legislature.ky.gov/LAW/STATUTES/statute.aspx?id=51780' },
        { title: 'KY PSC: Underground Facility Protection Act (2024)', url: 'https://psc.ky.gov/agencies/psc/industry/gas/Underground%20Facility%20Protection%20Act%202024.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 working days before excavating.',
      sources: [{ title: 'KRS 367.4911 (apps.legislature.ky.gov)', url: 'https://apps.legislature.ky.gov/LAW/STATUTES/statute.aspx?id=51780' }],
    },
    life: {
      kind: 'calendarDays', n: 21, from: 'notified', status: 'excerpt',
      text: 'Locate requests are valid for 21 calendar days from the day of the initial request.',
      sources: [{ title: 'KRS 367.4911 (Justia copy, 2015)', url: 'https://law.justia.com/codes/kentucky/2015/chapter-367/section-367.4911/' }],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Kentucky.', sources: [] },
    tolerance: {
      status: 'conflict',
      text: 'Older law: the width of the facility plus 18 inches (KRS 367.4903). The PSC\'s 2024 text defines the zone differently (a strip at least 4 feet wide). Treat the wider zone as the safe one until verified.',
      sources: [
        { title: 'PHMSA Kentucky state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Kentucky%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'KY PSC: Underground Facility Protection Act (2024)', url: 'https://psc.ky.gov/agencies/psc/industry/gas/Underground%20Facility%20Protection%20Act%202024.pdf' },
      ],
    },
    conflicts: ['Tolerance zone: width + 18 inches (older law) vs a strip at least 4 feet wide (PSC 2024 text).'],
  },

  OK: {
    code: 'OK',
    name: 'Oklahoma',
    slug: 'oklahoma',
    center: 'OKIE811',
    centerUrl: 'https://okie811.org/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 48, status: 'excerpt',
      text: 'Give notice no less than 48 hours (excluding Saturdays, Sundays and legal holidays) and no more than 10 days before excavating. On holidays the 48-hour clock starts the next business day.',
      sources: [
        { title: 'OKIE811 2026 Excavator Guide', url: 'https://okie811.org/wp-content/uploads/2026/07/2026-Excavator-Guide-Digital-.pdf' },
        { title: 'PHMSA Oklahoma state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Oklahoma%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 10, status: 'excerpt',
      text: 'No more than 10 days before excavating.',
      sources: [{ title: 'PHMSA Oklahoma state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Oklahoma%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    life: {
      kind: 'calendarDays', n: 14, from: 'legalStart', status: 'excerpt',
      text: 'A ticket expires 14 calendar days after the excavation start date (OKIE811 2025 and 2026 guides; some utilities say 14 business days, older material 10 business days). This tool counts the start date as day 1.',
      sources: [{ title: 'OKIE811 2026 Excavator Guide', url: 'https://okie811.org/wp-content/uploads/2026/07/2026-Excavator-Guide-Digital-.pdf' }],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'No digging after day 14 unless the ticket has been updated. If the marks are still visible you can report that (response code 14, "Extend") instead of asking for a re-mark.',
      sources: [
        { title: 'OKIE811 2026 Excavator Guide', url: 'https://okie811.org/wp-content/uploads/2026/07/2026-Excavator-Guide-Digital-.pdf' },
        { title: 'OKIE811 positive response codes (Nov 2024)', url: 'https://okie811.org/wp-content/uploads/2024/10/Positive-Response-Codes_with-Nov-1-2024-changes.pdf' },
      ],
      caveat: 'OKIE811 discussed extending ticket life from 14 to 30 days in May 2026; not adopted as far as found.',
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Positive response is mandatory in Oklahoma: begin excavating only after every company on the ticket has responded. Code 9 means no response came back during the ticket\'s life.',
      sources: [
        { title: 'OKIE811: Positive response', url: 'https://okie811.org/positive-response/' },
        { title: 'OKIE811 positive response codes (Nov 2024)', url: 'https://okie811.org/wp-content/uploads/2024/10/Positive-Response-Codes_with-Nov-1-2024-changes.pdf' },
      ],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (63 O.S. § 142.6(B), per a 2017 federal summary). OKIE811 advises hand digging within 2 feet either side of the marks.',
      sources: [
        { title: 'PHMSA Oklahoma state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Oklahoma%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'OKIE811 2026 Excavator Guide', url: 'https://okie811.org/wp-content/uploads/2026/07/2026-Excavator-Guide-Digital-.pdf' },
      ],
    },
    conflicts: [],
  },

  OR: {
    code: 'OR',
    name: 'Oregon',
    slug: 'oregon',
    center: 'Oregon Utility Notification Center (Dig Safely Oregon)',
    centerUrl: 'https://digsafelyoregon.com/',
    tz: 'America/Los_Angeles',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify the Center at least 2 full business days, and no more than 10 business days, before excavating. Operators mark within 2 full business days following the day of notice.',
      sources: [
        { title: 'OAR 952-001-0050 (Justia copy)', url: 'https://regulations.justia.com/states/oregon/chapter-952/division-1/section-952-001-0050' },
        { title: 'OAR 952-001-0070 (Justia copy)', url: 'https://regulations.justia.com/states/oregon/chapter-952/division-1/section-952-001-0070' },
      ],
    },
    maxAdvance: {
      kind: 'businessDays', n: 10, status: 'excerpt',
      text: 'No more than 10 business days before excavating.',
      sources: [{ title: 'OAR 952-001-0050 (Justia copy)', url: 'https://regulations.justia.com/states/oregon/chapter-952/division-1/section-952-001-0050' }],
    },
    life: {
      kind: 'calendarDays', n: 30, from: 'notified', status: 'excerpt',
      text: 'Ticket life is 30 calendar days after notice. The OUNC cut it from 45 days by amending OAR 952-001-0010(23); OUNC says the change took effect in 2026 and the deadline is printed on dig tickets.',
      sources: [
        { title: 'Dig Safely Oregon: rulemaking', url: 'https://digsafelyoregon.com/rulemaking/' },
        { title: 'Dig Safely Oregon: rulemaking packet (Oct 2024)', url: 'https://digsafelyoregon.com/wp-content/uploads/2025/02/Rulemaking-10.17.2024_NEW.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Oregon.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '24 inches surrounding the outside dimensions of all sides of the facility.',
      sources: [{ title: 'OAR 952-001-0010 definitions (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/oregon/Or-Admin-Code-SS-952-001-0010' }],
    },
    conflicts: [],
  },
  IA: {
    code: 'IA',
    name: 'Iowa',
    slug: 'iowa',
    center: 'Iowa One Call',
    centerUrl: 'https://iowaonecall.com/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 48, status: 'excerpt',
      text: 'Give notice at least 48 hours before excavation, excluding Saturdays, Sundays and legal holidays.',
      sources: [
        { title: 'Iowa Code § 480.4 (2025, legis.iowa.gov)', url: 'https://www.legis.iowa.gov/docs/code/2025/480.4.pdf' },
        { title: 'Iowa One Call', url: 'https://iowaonecall.com/?p=25438' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 20, from: 'notified', status: 'conflict',
      text: 'Iowa One Call\'s site says a ticket is valid for 20 calendar days from the call; its 2024 excavator manual and the Iowa Utilities Commission say 25 days. This tool uses 20 until the current statute is checked.',
      sources: [
        { title: 'Iowa One Call', url: 'https://iowaonecall.com/?p=25438' },
        { title: 'Iowa One Call excavator manual (2024)', url: 'https://iowaonecall.com/wp-content/uploads/2024/08/iaoc-excavator-manual-2024.pdf' },
        { title: 'Iowa Utilities Commission: One Call', url: 'https://iub.iowa.gov/customer-assistance/one-call' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Iowa.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches on either side of the markings. Hand dig or vacuum excavate inside it to expose the facility.',
      sources: [{ title: 'Iowa One Call', url: 'https://iowaonecall.com/?p=25438' }],
    },
    conflicts: ['Ticket life: 20 calendar days (Iowa One Call site) vs 25 days (2024 manual, Iowa Utilities Commission). The calculator uses 20.'],
  },

  KS: {
    code: 'KS',
    name: 'Kansas',
    slug: 'kansas',
    center: 'Kansas 811',
    centerUrl: 'https://www.kansas811.com/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 2 full working days, and no more than 15 calendar days, before excavating (per a 2017 federal summary of K.S.A. 66-1804).',
      sources: [
        { title: 'PHMSA Kansas state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Kansas%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'Kansas Corporation Commission news release (Apr 2026)', url: 'https://www.kcc.ks.gov/news-4-1-26' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 15, status: 'excerpt',
      text: 'No more than 15 calendar days before excavating.',
      sources: [{ title: 'PHMSA Kansas state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Kansas%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    life: {
      kind: 'calendarDays', n: 15, from: 'notified', status: 'excerpt',
      text: 'Ticket life of 15 days (K.S.A. 66-1804(c), per a 2017 federal summary).',
      sources: [{ title: 'PHMSA Kansas state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Kansas%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Kansas.', sources: [] },
    tolerance: { status: 'unverified', text: 'Not yet verified for Kansas.', sources: [] },
    conflicts: [],
  },
  UT: {
    code: 'UT',
    name: 'Utah',
    slug: 'utah',
    center: 'Blue Stakes of Utah 811',
    centerUrl: 'https://www.bluestakes.org/',
    tz: 'America/Denver',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 3, excludeNoticeDay: true, status: 'conflict',
      text: 'Blue Stakes says to notify at least 3 business days, and no more than 14 calendar days, before excavating. A 2017 federal summary says 2 working days. This tool uses 3.',
      sources: [
        { title: 'Blue Stakes of Utah 811', url: 'https://www.bluestakes.org/' },
        { title: 'Blue Stakes: Excavator', url: 'https://www.bluestakes.org/excavator' },
        { title: 'PHMSA Utah state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Utah%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 14, status: 'excerpt',
      text: 'No more than 14 calendar days before work starts.',
      sources: [{ title: 'Blue Stakes: Excavator', url: 'https://www.bluestakes.org/excavator' }],
    },
    life: {
      kind: 'calendarDays', n: 14, from: 'legalStart', status: 'excerpt',
      text: 'A ticket is good for 14 days (Utah Code § 54-8a-4), running from when it becomes legal to dig. This tool counts the legal start date as day 1.',
      sources: [
        { title: 'Blue Stakes: Utah state law', url: 'https://www.bluestakes.org/?p=68875' },
        { title: 'PHMSA Utah state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Utah%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    renew: {
      kind: 'businessDaysBefore', n: 3, status: 'excerpt',
      text: 'To keep digging past the "Good Thru" date, update the request at least 3 business days, but no sooner than 7 calendar days, before it expires.',
      sources: [{ title: 'Blue Stakes: Excavator', url: 'https://www.bluestakes.org/excavator' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Blue Stakes runs an electronic positive response system; check it before digging.',
      sources: [{ title: 'Blue Stakes: Electronic positive response', url: 'https://www.bluestakes.org/excavator' }],
    },
    tolerance: { status: 'unverified', text: 'Not yet verified for Utah.', sources: [] },
    conflicts: ['Notice period: 3 business days (Blue Stakes) vs 2 working days (2017 federal summary). The calculator uses 3.'],
  },

  NV: {
    code: 'NV',
    name: 'Nevada',
    slug: 'nevada',
    center: 'USA North 811',
    centerUrl: 'https://usanorth811.org/',
    tz: 'America/Los_Angeles',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify at least 2 working days (not counting the day of notification), and no more than 28 calendar days, before excavation.',
      sources: [
        { title: 'NRS 455.110 (2025, Justia copy)', url: 'https://law.justia.com/codes/nevada/chapter-455/statute-455-110/' },
        { title: 'USA North 811: Nevada handbook (2025)', url: 'https://usanorth811.org/assets/PDF/Nevada-2025-Handbook.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 28, status: 'excerpt',
      text: 'No more than 28 calendar days before excavation.',
      sources: [{ title: 'NRS 455.110 (2025, Justia copy)', url: 'https://law.justia.com/codes/nevada/chapter-455/statute-455-110/' }],
    },
    life: {
      kind: 'calendarDays', n: 28, from: 'notified', status: 'excerpt',
      text: 'A notification is valid for 28 calendar days from when it was submitted (NAC 455.165).',
      sources: [{ title: 'NAC 455.165 (Justia copy)', url: 'https://regulations.justia.com/states/nevada/chapter-455/excavation-or-demolition-near-subsurface-installation/section-455-165' }],
    },
    renew: {
      kind: 'byExpiry', status: 'excerpt',
      text: 'You may ask to extend the ticket by another 28 days, at most twice; after that a new notification is required.',
      sources: [{ title: 'NAC 455.165 (Justia copy)', url: 'https://regulations.justia.com/states/nevada/chapter-455/excavation-or-demolition-near-subsurface-installation/section-455-165' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Operators post Electronic Positive Response (EPR) codes to your ticket; the code list changed on January 1, 2026. "001 Clear - No Conflict" applies only when there are no facilities in the area. Check every code before digging.',
      sources: [{ title: 'USA North 811: Nevada EPR code update (2026)', url: 'https://usanorth811.org/assets/PDF/NV-EPR-Codes_Update-Announcment.pdf' }],
    },
    tolerance: { status: 'unverified', text: 'Not yet verified for Nevada.', sources: [] },
    conflicts: [],
  },

  AR: {
    code: 'AR',
    name: 'Arkansas',
    slug: 'arkansas',
    center: 'Arkansas 811',
    centerUrl: 'https://www.arkonecall.com/', // per Kansas 811's directory of state one-call centers
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 2, and no more than 10, full working days before excavating. Operators mark within 2 working days after the One Call Center notifies them.',
      sources: [
        { title: 'Ark. Code § 14-271-110 (FindLaw copy)', url: 'https://codes.findlaw.com/ar/title-14-local-government/ar-code-sect-14-271-110/' },
        { title: 'Common Ground Alliance: Arkansas', url: 'https://commongroundalliance.com/State/Arkansas' },
      ],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 full working days before excavating.',
      sources: [{ title: 'Ark. Code § 14-271-110 (FindLaw copy)', url: 'https://codes.findlaw.com/ar/title-14-local-government/ar-code-sect-14-271-110/' }],
    },
    life: {
      kind: 'workingDays', n: 20, from: 'notified', status: 'excerpt',
      text: 'The notice is effective for 20 working days from the date it was given.',
      sources: [
        { title: 'Ark. Code § 14-271-112 (FindLaw copy)', url: 'https://codes.findlaw.com/ar/title-14-local-government/ar-code-sect-14-271-112/' },
        { title: 'Common Ground Alliance: Arkansas', url: 'https://commongroundalliance.com/State/Arkansas' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Arkansas.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches.',
      sources: [
        { title: 'PHMSA Arkansas state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Arkansas%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'Common Ground Alliance: Arkansas', url: 'https://commongroundalliance.com/State/Arkansas' },
      ],
    },
    conflicts: [],
  },

  MS: {
    code: 'MS',
    name: 'Mississippi',
    slug: 'mississippi',
    center: 'Mississippi 811',
    centerUrl: 'https://www.ms811.org/',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 2, and no more than 10, working days (weekends and legal holidays excluded) before excavating.',
      sources: [{ title: 'Miss. Code § 77-13-5 (2019, Justia copy)', url: 'https://law.justia.com/codes/mississippi/2019/title-77/chapter-13/section-77-13-5/' }],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 working days before excavating.',
      sources: [{ title: 'Miss. Code § 77-13-5 (2019, Justia copy)', url: 'https://law.justia.com/codes/mississippi/2019/title-77/chapter-13/section-77-13-5/' }],
    },
    life: {
      kind: 'calendarDays', n: 20, from: 'notified', status: 'excerpt',
      text: 'Locate requests are valid for 20 calendar days (extended from 14 by the 2025 amendments, HB 1191).',
      sources: [
        { title: 'Mississippi 811 GeoCall: ticket validity', url: 'https://geocall.ms811.org/media-custom/client/Welcome.html' },
        { title: 'Mississippi 811: 2025 excavation law amendments summary', url: 'https://ms811.org/wp-content/uploads/2025/04/2025-Excavation-Law-Amendments-Summary.pdf' },
      ],
    },
    renew: {
      kind: 'businessDaysBefore', n: 3, status: 'excerpt',
      text: 'Renew at least 2 and no more than 3 working days before expiration (2025 material says 3 to 4). This tool reminds you 3 working days before.',
      sources: [{ title: 'Mississippi 811: 2025 excavation law amendments summary', url: 'https://ms811.org/wp-content/uploads/2025/04/2025-Excavation-Law-Amendments-Summary.pdf' }],
    },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Mississippi.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches, plus half the diameter of the facility if the diameter is shown at the marks, measured from the outside edge of the marks.',
      sources: [{ title: 'Mississippi 811: 2025 excavation law amendments summary', url: 'https://ms811.org/wp-content/uploads/2025/04/2025-Excavation-Law-Amendments-Summary.pdf' }],
    },
    conflicts: [],
  },

  CT: {
    code: 'CT',
    name: 'Connecticut',
    slug: 'connecticut',
    center: 'Call Before You Dig (CBYD)',
    centerUrl: 'https://portal.ct.gov/pura/gas-pipeline-safety/call-before-you-dig/cbyd-current-provisions',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Call at least two full days, excluding Saturdays, Sundays and holidays, and no more than 30 days before excavating (RCSA § 16-345-4(a)(1)).',
      sources: [{ title: 'CT PURA: Call Before You Dig current provisions', url: 'https://portal.ct.gov/pura/gas-pipeline-safety/call-before-you-dig/cbyd-current-provisions' }],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 30, status: 'excerpt',
      text: 'No more than 30 days before excavating.',
      sources: [{ title: 'CT PURA: Call Before You Dig current provisions', url: 'https://portal.ct.gov/pura/gas-pipeline-safety/call-before-you-dig/cbyd-current-provisions' }],
    },
    life: { kind: 'unverified', status: 'unverified', text: 'How long a mark-out stays valid is not verified yet. Use the dates on your ticket.', sources: [] },
    renew: { kind: 'unverified', status: 'unverified', text: 'Not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Connecticut.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (per a 2017 federal summary citing Conn. Gen. Stat. § 16-345(8)). White-lining is required.',
      sources: [{ title: 'PHMSA Connecticut state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Connecticut%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },
  NM: {
    code: 'NM',
    name: 'New Mexico',
    slug: 'new-mexico',
    center: 'New Mexico 811',
    centerUrl: 'https://www.nm811.org/', // per Kansas 811's directory of state one-call centers
    tz: 'America/Denver',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Contact the one-call center at least 2 working days before digging.',
      sources: [
        { title: 'NM811 pipeline safety handbook (NM PRC, 2019)', url: 'https://www.prc.nm.gov/wp-content/uploads/2021/06/NM811_ENG_Pipleline_Safety_book_2019.pdf' },
        { title: '18.60.5 NMAC (srca.nm.gov)', url: 'https://www.srca.nm.gov/parts/title18/18.060.0005.html' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'workingDays', n: 10, from: 'legalStart', countBaseDay: true, status: 'conflict',
      text: 'The current rule (18.60.5.13 NMAC) appears to make a ticket good for 15 working days from its work-to-begin time; a 2017 federal summary says line locations must be reaffirmed every 10 working days. This tool uses 10 working days from the start until verified.',
      sources: [
        { title: '18.60.5.13 NMAC (Justia copy)', url: 'https://regulations.justia.com/states/new-mexico/title-18/chapter-60/part-5/section-18-60-5-13' },
        { title: 'PHMSA New Mexico state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/New%20Mexico%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for New Mexico.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: 'The width of the marked facility plus 18 inches on each outside edge.',
      sources: [{ title: 'NM811 pipeline safety handbook (NM PRC, 2019)', url: 'https://www.prc.nm.gov/wp-content/uploads/2021/06/NM811_ENG_Pipleline_Safety_book_2019.pdf' }],
    },
    conflicts: ['Ticket life: 15 working days (current rule text, per search) vs 10 working days (2017 federal summary). The calculator uses 10.'],
  },

  NE: {
    code: 'NE',
    name: 'Nebraska',
    slug: 'nebraska',
    center: 'Nebraska 811',
    centerUrl: 'https://nebraska811.com/', // per Kansas 811's directory of state one-call centers
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Notify the center at least 2 full business days, and no more than 10 business days, before excavating. Operators respond within 2 business days of receiving the ticket.',
      sources: [{ title: 'Neb. Rev. Stat. § 76-2321 (nebraskalegislature.gov)', url: 'https://www.nebraskalegislature.gov/laws/statutes.php?statute=76-2321' }],
    },
    maxAdvance: {
      kind: 'businessDays', n: 10, status: 'excerpt',
      text: 'No more than 10 business days before excavating.',
      sources: [{ title: 'Neb. Rev. Stat. § 76-2321 (nebraskalegislature.gov)', url: 'https://www.nebraskalegislature.gov/laws/statutes.php?statute=76-2321' }],
    },
    life: {
      kind: 'calendarDays', n: 17, from: 'legalStart', lastDay: 'nthDayAfter', status: 'excerpt',
      text: 'A normal ticket expires 17 calendar days after the excavation start date on the ticket (14 days for a refresh). This tool counts from the earliest legal start, which is never later.',
      sources: [
        { title: 'Neb. Rev. Stat. § 76-2323 (Justia copy, 2023)', url: 'https://law.justia.com/codes/nebraska/chapter-76/statute-76-2323/' },
        { title: 'NE State Fire Marshal: fine schedule (2026)', url: 'https://sfm.nebraska.gov/sites/default/files/doc/Underground%20Excavation%20Safety%20Commitee%20Fine%20Schedule%20updated%2020260121.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified. A refresh ticket lasts 14 days.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Nebraska.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches on either side of the mark, plus half the width of the facility.',
      sources: [
        { title: 'PHMSA Nebraska state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Nebraska%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'UNL Extension: submit a request before you dig', url: 'https://water.unl.edu/no-matter-where-you-live-submit-request-you-dig-0/' },
      ],
    },
    conflicts: [],
  },

  ID: {
    code: 'ID',
    name: 'Idaho',
    slug: 'idaho',
    center: 'Digline / Kootenai County / Pelican (by county)',
    centerUrl: 'https://dopl.idaho.gov/dpb/',
    tz: 'America/Boise',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, startTime: '17:00', status: 'excerpt',
      text: 'Contact a one-number notification service at least 2 and no more than 10 business days before excavating; utilities then get 8 more business hours to respond. This tool puts the earliest start at 5:00 p.m. after the 2 business days.',
      sources: [{ title: 'Idaho Damage Prevention Board FAQ', url: 'https://damageprevention.dbs.idaho.gov/?p=82' }],
    },
    maxAdvance: {
      kind: 'businessDays', n: 10, status: 'excerpt',
      text: 'No more than 10 business days before excavation.',
      sources: [{ title: 'Idaho Damage Prevention Board FAQ', url: 'https://damageprevention.dbs.idaho.gov/?p=82' }],
    },
    life: { kind: 'unverified', status: 'unverified', text: 'Ticket life not yet verified. Use the expiration on your ticket.', sources: [] },
    renew: { kind: 'unverified', status: 'unverified', text: 'Not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Idaho.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (Idaho Code § 55-2207(2)(a), per a 2017 federal summary). Pre-mark the dig path in white paint as needed.',
      sources: [
        { title: 'PHMSA Idaho state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Idaho%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'Idaho Damage Prevention Board FAQ', url: 'https://damageprevention.dbs.idaho.gov/?p=82' },
      ],
    },
    conflicts: [],
  },

  WV: {
    code: 'WV',
    name: 'West Virginia',
    slug: 'west-virginia',
    center: 'WV811',
    centerUrl: null,
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Make the ticket no more than 10 days and at least 48 hours (2 working days, holidays excluded) before digging.',
      sources: [
        { title: 'WV PSC / WV811 presentation (2026)', url: 'https://gowv.com/wp-content/uploads/2026/04/2026_WV-811.pdf' },
        { title: 'W. Va. Code § 24C-1-5', url: 'https://code.wvlegislature.gov/24C-1-5/' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 10, status: 'excerpt',
      text: 'No more than 10 days before digging.',
      sources: [{ title: 'WV PSC / WV811 presentation (2026)', url: 'https://gowv.com/wp-content/uploads/2026/04/2026_WV-811.pdf' }],
    },
    life: {
      kind: 'calendarDays', n: 15, from: 'notified', status: 'excerpt',
      text: 'WV811 says to update or re-mark when work will go past 15 days or marks are destroyed. (A 2017 federal summary says the statute does not address ticket life.)',
      sources: [{ title: 'WV PSC / WV811 presentation (2026)', url: 'https://gowv.com/wp-content/uploads/2026/04/2026_WV-811.pdf' }],
    },
    renew: {
      kind: 'businessDaysBefore', n: 2, status: 'excerpt',
      text: 'A ticket can be extended if the extension is filed at least 48 hours before it expires.',
      sources: [{ title: 'WV PSC / WV811 presentation (2026)', url: 'https://gowv.com/wp-content/uploads/2026/04/2026_WV-811.pdf' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'If an operator does not respond, call again before digging (per a 2017 federal summary).',
      sources: [{ title: 'PHMSA West Virginia state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/West%20Virginia%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (W. Va. Code § 24C-1-3(d)(1)); hand dig or vacuum/soft excavate inside it.',
      sources: [{ title: 'PHMSA West Virginia state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/West%20Virginia%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  NH: {
    code: 'NH',
    name: 'New Hampshire',
    slug: 'new-hampshire',
    center: 'Dig Safe',
    centerUrl: 'https://www.digsafe.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 72, status: 'excerpt',
      text: 'Notify Dig Safe at least 72 hours before excavating, not counting Saturdays, Sundays and legal holidays. Premark the perimeter of the dig site (white lining) before you notify.',
      sources: [
        { title: 'RSA 374:51 (gc.nh.gov)', url: 'https://gc.nh.gov/rsa/html/XXXIV/374/374-51.htm' },
        { title: 'NH Puc 805.01 (Justia copy)', url: 'https://regulations.justia.com/states/new-hampshire/puc/chapter-puc-800/part-puc-805/section-puc-805-01/' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 30, from: 'notified', status: 'excerpt',
      text: 'Ticket life is 30 days (RSA 374:51 VI); Dig Safe says the project must start within 30 days of the ticket being issued or the ticket expires. (One Dig Safe chart shows 60 days for NH, which looks like an error.)',
      sources: [
        { title: 'PHMSA New Hampshire state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/New%20Hampshire%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'Dig Safe: FAQs', url: 'https://digsafe.com/faqs' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for New Hampshire.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (Puc 802.16).',
      sources: [
        { title: 'PHMSA New Hampshire state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/New%20Hampshire%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'Dig Safe: FAQs', url: 'https://digsafe.com/faqs' },
      ],
    },
    conflicts: [],
  },
  MT: {
    code: 'MT',
    name: 'Montana',
    slug: 'montana',
    center: 'Montana 811',
    centerUrl: 'https://www.montana811.org/', // per Kansas 811's directory of state one-call centers
    tz: 'America/Denver',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give 2 business days\' notice. Facility owners locate and mark within 2 business days (5 in some cases).',
      sources: [{ title: 'MCA § 69-4-503 (2023, archive.legmt.gov)', url: 'https://archive.legmt.gov/bills/mca/title_0690/chapter_0040/part_0050/section_0030/0690-0040-0050-0030.html' }],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    startWindow: {
      kind: 'calendarDays', n: 30, from: 'legalStart', status: 'excerpt',
      text: 'If excavation has not happened within 30 days of the marking being completed, ask for a new locate before digging. This tool counts from the earliest legal start (marking is due by then).',
      sources: [{ title: 'MCA § 69-4-503 (2023, archive.legmt.gov)', url: 'https://archive.legmt.gov/bills/mca/title_0690/chapter_0040/part_0050/section_0030/0690-0040-0050-0030.html' }],
    },
    life: {
      kind: 'none', status: 'excerpt',
      text: 'The statute\'s 30-day rule is about when digging must start; marks are listed as valid 30 days. Re-request if marks are lost.',
      sources: [{ title: 'MCA § 69-4-503 (2023, archive.legmt.gov)', url: 'https://archive.legmt.gov/bills/mca/title_0690/chapter_0040/part_0050/section_0030/0690-0040-0050-0030.html' }],
    },
    renew: { kind: 'none', status: 'unverified', text: 'Not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Montana.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches from the outside lateral dimensions of both sides of the facility.',
      sources: [
        { title: 'PHMSA Montana state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Montana%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'MT DLI: underground facility incident report form (2022)', url: 'https://bsd.dli.mt.gov/_docs/building-codes-permits/UFPPIncidentReportForm8-2022.pdf' },
      ],
    },
    conflicts: [],
  },

  ME: {
    code: 'ME',
    name: 'Maine',
    slug: 'maine',
    center: 'Dig Safe',
    centerUrl: 'https://www.digsafe.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 72, status: 'excerpt',
      text: 'Notify Dig Safe at least 72 hours before excavating, excluding Saturdays, Sundays and Maine legal holidays, and no more than 30 calendar days before.',
      sources: [
        { title: '23 M.R.S. § 3360-A (legislature.maine.gov)', url: 'https://legislature.maine.gov/statutes/23/title23sec3360-A.html' },
        { title: 'PHMSA Maine state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Maine%20State_DP_Law_Summary_%2020170807.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 30, status: 'excerpt',
      text: 'No more than 30 calendar days before excavation.',
      sources: [{ title: 'PHMSA Maine state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Maine%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    startWindow: {
      kind: 'calendarDays', n: 30, status: 'excerpt',
      text: 'Excavation must begin within 30 days of notification.',
      sources: [{ title: '23 M.R.S. § 3360-A (legislature.maine.gov)', url: 'https://legislature.maine.gov/statutes/23/title23sec3360-A.html' }],
    },
    life: {
      kind: 'calendarDays', n: 60, from: 'notified', status: 'excerpt',
      text: 'Ticket life of 60 days (per a 2017 federal summary citing § 3360-A and PUC Rule ch. 895).',
      sources: [{ title: 'PHMSA Maine state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Maine%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Maine.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (PUC Rule ch. 895 § 4(C)(2), per a 2017 federal summary).',
      sources: [{ title: 'PHMSA Maine state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Maine%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  VT: {
    code: 'VT',
    name: 'Vermont',
    slug: 'vermont',
    center: 'Dig Safe',
    centerUrl: 'https://www.digsafe.com/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 48, status: 'excerpt',
      text: 'Call at least two business days (48 working hours), and no more than 30 days, before starting work. Premark the dig area before you call.',
      sources: [
        { title: 'VT Public Service Dept.: Toolbox talk, Call Before You Dig', url: 'https://PublicService.vermont.gov/sites/dps/files/documents/Dig_Safe/Training/Toolbox_Talks-Call_Before_You_Dig.pdf' },
        { title: 'Vt. PUC Rule 3.800 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/vermont/30-008-Code-Vt-R-30-000-008-X' },
        { title: 'Dig Safe: FAQs', url: 'https://www.digsafe.com/faqs' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 30, status: 'excerpt',
      text: 'No more than 30 days before excavation.',
      sources: [{ title: 'Vt. PUC Rule 3.800 (Cornell LII copy)', url: 'https://www.law.cornell.edu/regulations/vermont/30-008-Code-Vt-R-30-000-008-X' }],
    },
    life: {
      kind: 'calendarDays', n: 30, from: 'notified', status: 'excerpt',
      text: 'Tickets are valid for 30 days, or until the markings fade or are destroyed.',
      sources: [{ title: 'Dig Safe: FAQs', url: 'https://www.digsafe.com/faqs' }, { title: '30 V.S.A. ch. 86 (legislature.vermont.gov)', url: 'https://legislature.vermont.gov/statutes/fullchapter/30/086' }],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: {
      status: 'excerpt',
      text: 'Inspect the job site before digging; if the ticket has not been marked, call Dig Safe for a remark before you dig.',
      sources: [{ title: 'VT Public Service Dept.: Toolbox talk, site inspection', url: 'https://PublicService.vermont.gov/sites/dps/files/documents/Dig_Safe/Training/Toolbox_Talks-Site_Inspection.pdf' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '18 inches (30 V.S.A. § 7001(7), per a 2017 federal summary).',
      sources: [{ title: 'PHMSA Vermont state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Vermont%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  RI: {
    code: 'RI',
    name: 'Rhode Island',
    slug: 'rhode-island',
    center: 'Dig Safe',
    centerUrl: 'https://ripuc.ri.gov/digsafe/index.html',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 72, status: 'excerpt',
      text: 'Notify at least 72 hours before excavation (excluding weekends and holidays) and no more than 30 days before.',
      sources: [{ title: 'RI PUC: Dig Safe', url: 'https://ripuc.ri.gov/digsafe/index.html' }],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 30, status: 'excerpt',
      text: 'No more than 30 days before excavation.',
      sources: [{ title: 'RI PUC: Dig Safe', url: 'https://ripuc.ri.gov/digsafe/index.html' }],
    },
    startWindow: {
      kind: 'calendarDays', n: 30, status: 'excerpt',
      text: 'Work must begin within 30 days.',
      sources: [
        { title: 'RI PUC: Dig Safe', url: 'https://ripuc.ri.gov/digsafe/index.html' },
        { title: 'Rhode Island Energy: call 811 before digging', url: 'https://news.pplweb.com/Rhode-Island-Energy-Reminds-Customers-to-Always-Call-811-Before-Digging' },
      ],
    },
    life: {
      kind: 'none', status: 'excerpt',
      text: 'Dig Safe says Rhode Island tickets do not expire as long as the marks are maintained (once work has started within 30 days).',
      sources: [{ title: 'Dig Safe: FAQs', url: 'https://www.digsafe.com/faqs' }],
    },
    renew: { kind: 'none', status: 'excerpt', text: 'Request re-marking if marks are lost; utilities re-mark within 48 hours (§ 39-1.2-12).', sources: [{ title: 'RI PUC: Dig Safe', url: 'https://ripuc.ri.gov/digsafe/index.html' }] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Rhode Island.', sources: [] },
    tolerance: { status: 'unverified', text: 'Not yet verified for Rhode Island.', sources: [] },
    conflicts: [],
  },

  DE: {
    code: 'DE',
    name: 'Delaware',
    slug: 'delaware',
    center: 'Miss Utility of Delmarva (Delmarva 811)',
    centerUrl: 'https://missutility.net/delaware',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 2 and no more than 10 working days before work starts. The day of the call does not count; working days exclude weekends and state, federal and operator holidays.',
      sources: [
        { title: '26 Del. C. § 806 (FindLaw copy)', url: 'https://codes.findlaw.com/de/title-26-public-utilities/de-code-sect-26-806/' },
        { title: 'Miss Utility: Delaware', url: 'https://missutility.net/delaware' },
      ],
    },
    maxAdvance: {
      kind: 'workingDays', n: 10, status: 'excerpt',
      text: 'No more than 10 working days before work starts.',
      sources: [{ title: '26 Del. C. § 806 (FindLaw copy)', url: 'https://codes.findlaw.com/de/title-26-public-utilities/de-code-sect-26-806/' }],
    },
    startWindow: {
      kind: 'calendarDays', n: 10, status: 'conflict',
      text: 'Work must start within 10 days of the call. Delmarva 811\'s 2024 presentation says 10 calendar days; other material implies working days. This tool uses 10 calendar days.',
      sources: [
        { title: 'Miss Utility: Delaware', url: 'https://missutility.net/delaware' },
        { title: 'Delmarva 811 presentation to DE PSC (2024)', url: 'https://depsc.delaware.gov/wp-content/uploads/sites/54/2025/01/2024-DELMARVA811-Presentation.pdf' },
      ],
    },
    life: {
      kind: 'none', status: 'excerpt',
      text: 'An active ticket does not expire as long as work starts within 10 days, continues, keeps the same scope, and the marks stay visible.',
      sources: [{ title: 'Miss Utility: Delaware', url: 'https://missutility.net/delaware' }],
    },
    renew: { kind: 'none', status: 'excerpt', text: 'Get a new ticket if work stops, the scope changes, or the marks are no longer visible.', sources: [{ title: 'Miss Utility: Delaware', url: 'https://missutility.net/delaware' }] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Delaware.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '24 inches; no mechanized equipment within 24 inches of the mark and the utility.',
      sources: [
        { title: 'PHMSA Delaware state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Delaware%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'Delmarva 811 presentation to DE PSC (2024)', url: 'https://depsc.delaware.gov/wp-content/uploads/sites/54/2025/01/2024-DELMARVA811-Presentation.pdf' },
      ],
    },
    conflicts: ['Start window: 10 calendar days (Delmarva 811, 2024) vs 10 working days. The calculator uses 10 calendar days.'],
  },
  SD: {
    code: 'SD',
    name: 'South Dakota',
    slug: 'south-dakota',
    center: 'South Dakota 811',
    centerUrl: 'https://www.sdonecall.com/', // per Kansas 811's directory of state one-call centers
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give at least 2 working days\' notice before digging (SDCL 49-7A-5, per a 2017 federal summary).',
      sources: [
        { title: 'PHMSA South Dakota state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/South%20Dakota%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'SDCL ch. 49-7A (sdlegislature.gov)', url: 'https://sdlegislature.gov/Statutes/49-7A' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 21, from: 'legalStart', status: 'conflict',
      text: 'Ticket life is 21 days. Some sources say 21 working days while marks are visible; a proposed board rule says no more than 21 calendar days from the start date on the ticket. This tool uses 21 calendar days from the earliest legal start.',
      sources: [
        { title: 'PHMSA South Dakota state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/South%20Dakota%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'SD One Call Board: proposed rule, update tickets', url: 'https://boardsandcommissions.sd.gov/bcuploads/Proposed%20Rule%20-%20Update%20Tickets.pdf' },
      ],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for South Dakota.', sources: [] },
    tolerance: { status: 'unverified', text: 'Not yet verified for South Dakota.', sources: [] },
    conflicts: ['Ticket life: 21 working days vs 21 calendar days from the start date. The calculator uses calendar days.'],
  },

  ND: {
    code: 'ND',
    name: 'North Dakota',
    slug: 'north-dakota',
    center: 'North Dakota One Call (811)',
    centerUrl: 'https://psc.nd.gov/jurisdiction/damageprev/index.php',
    tz: 'America/Chicago',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 48, status: 'excerpt',
      text: 'Notify 8-1-1 at least 48 hours before digging, excluding weekends and holidays.',
      sources: [
        { title: 'ND PSC: One Call and damage prevention', url: 'https://psc.nd.gov/jurisdiction/damageprev/index.php' },
        { title: 'ND One Call locate request handbook (2020)', url: 'https://cms7files.revize.com/cityofhoracend/Departments/Building%20Permits%20and%20Inspections/811%20-%20ND%20One%20Call%20-%20Locate%20Request%20Handbook%20(2020).pdf' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: {
      kind: 'calendarDays', n: 21, from: 'legalStart', status: 'excerpt',
      text: 'A ticket is valid for 21 calendar days from the start time stated on it. This tool counts from the earliest legal start, which is never later.',
      sources: [{ title: 'ND One Call locate request handbook (2020)', url: 'https://cms7files.revize.com/cityofhoracend/Departments/Building%20Permits%20and%20Inspections/811%20-%20ND%20One%20Call%20-%20Locate%20Request%20Handbook%20(2020).pdf' }],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for North Dakota.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (N.D.C.C. 49-23-05, per a 2017 federal summary).',
      sources: [{ title: 'PHMSA North Dakota state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/North%20Dakota%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  WY: {
    code: 'WY',
    name: 'Wyoming',
    slug: 'wyoming',
    center: 'One-Call of Wyoming',
    centerUrl: 'https://dot.state.wy.us/home/engineering_technical_programs/utilities_section/One_Call.html',
    tz: 'America/Denver',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give notice at least 2 full business days, and no more than 14 business days, before excavating.',
      sources: [
        { title: 'Wyo. Stat. § 37-12-302 (CounselStack copy)', url: 'https://law.counselstack.com/statute/wy/37-12-302' },
        { title: 'WYDOT: One-Call of Wyoming', url: 'https://dot.state.wy.us/home/engineering_technical_programs/utilities_section/One_Call.html' },
      ],
    },
    maxAdvance: {
      kind: 'businessDays', n: 14, status: 'excerpt',
      text: 'No more than 14 business days before excavating.',
      sources: [{ title: 'Wyo. Stat. § 37-12-302 (CounselStack copy)', url: 'https://law.counselstack.com/statute/wy/37-12-302' }],
    },
    life: {
      kind: 'workingDays', n: 14, from: 'notified', status: 'excerpt',
      text: 'Ticket life of 14 business days (§ 37-12-302(c)). This tool counts weekdays only from your call, so its date is never late.',
      sources: [{ title: 'PHMSA Wyoming state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Wyoming%20State_DP_Law_Summary_%2020170807.pdf' }],
      caveat: 'A 2026 interim committee draft proposes amending § 37-12-302; not enacted as far as found.',
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Wyoming.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '24 inches (§ 37-12-302(d), per a 2017 federal summary).',
      sources: [{ title: 'PHMSA Wyoming state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Wyoming%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  AK: {
    code: 'AK',
    name: 'Alaska',
    slug: 'alaska',
    center: 'Alaska Digline (811)',
    centerUrl: 'https://811ak.com/', // per Kansas 811's directory of state one-call centers
    tz: 'America/Anchorage',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 2, excludeNoticeDay: true, startTime: '08:00', status: 'excerpt',
      text: 'Give notice at least 2 and no more than 15 working days before excavation (remote or unstaffed sites: 10 to 20 working days). Digline counts business days from 8 a.m. to 5 p.m.; this tool puts the earliest start at 8 a.m. after 2 full working days.',
      sources: [
        { title: 'AS 42.30.400 (FindLaw copy)', url: 'https://codes.findlaw.com/ak/title-42-public-utilities-and-carriers-and-energy-programs/ak-st-sect-42-30-400/' },
        { title: 'Alaska Digline excavator handbook (2026)', url: 'https://cdn.pelicancorp.com/pdfs/26-ak811-excavator-handbook.pdf' },
      ],
    },
    maxAdvance: {
      kind: 'workingDays', n: 15, status: 'excerpt',
      text: 'No more than 15 working days before excavation (20 for remote sites).',
      sources: [{ title: 'AS 42.30.400 (FindLaw copy)', url: 'https://codes.findlaw.com/ak/title-42-public-utilities-and-carriers-and-energy-programs/ak-st-sect-42-30-400/' }],
    },
    startWindow: {
      kind: 'workingDays', n: 15, status: 'excerpt',
      text: 'The project should begin within 15 working days of the call.',
      sources: [{ title: 'Alaska Digline excavator handbook (2026)', url: 'https://cdn.pelicancorp.com/pdfs/26-ak811-excavator-handbook.pdf' }],
    },
    life: { kind: 'unverified', status: 'unverified', text: 'Ticket life after work starts is not verified yet. Use the dates on your ticket.', sources: [] },
    renew: { kind: 'unverified', status: 'unverified', text: 'Not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for Alaska.', sources: [] },
    tolerance: { status: 'unverified', text: 'Not yet verified for Alaska.', sources: [] },
    conflicts: [],
  },

  HI: {
    code: 'HI',
    name: 'Hawaii',
    slug: 'hawaii',
    center: 'Hawaii One Call Center',
    centerUrl: 'https://www.digsafelyhawaii.com/', // per Kansas 811's directory of state one-call centers
    tz: 'Pacific/Honolulu',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'fullWorkingDays', n: 5, excludeNoticeDay: true, status: 'excerpt',
      text: 'Give at least 5 working days\' notice before excavating. Notices made after 5 p.m. or on holidays start counting at the next business day. This tool does not count the day you call.',
      sources: [
        { title: 'PHMSA Hawaii state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Hawaii%20State_DP_Law_Summary_%2020170807.pdf' },
        { title: 'Dig Safely Hawaii excavator guide (6th ed.)', url: 'https://cca.hawaii.gov/pvl/files/2021/04/Hawaii-ExcavatorGuide_Sixth-Edition-1.pdf' },
      ],
    },
    maxAdvance: { status: 'unverified', text: 'Not yet verified.', sources: [] },
    life: { kind: 'unverified', status: 'unverified', text: 'Ticket life not yet verified. Use the expiration on your ticket.', sources: [] },
    renew: { kind: 'unverified', status: 'unverified', text: 'Not yet verified.', sources: [] },
    positiveResponse: {
      status: 'excerpt',
      text: 'Operators respond within 5 working days of notification, or before excavation starts.',
      sources: [{ title: 'HAR § 6-83-63 (Justia copy)', url: 'https://regulations.justia.com/states/hawaii/title-6/public-utilities-commission/chapter-83/subchapter-4/section-6-83-63' }],
    },
    tolerance: {
      status: 'excerpt',
      text: '30 inches (per a 2017 federal summary).',
      sources: [{ title: 'PHMSA Hawaii state law summary (2017)', url: 'https://primis.phmsa.dot.gov/comm/StateDamagePrevention/State%20DP%20Law%20Summary/Hawaii%20State_DP_Law_Summary_%2020170807.pdf' }],
    },
    conflicts: [],
  },

  DC: {
    code: 'DC',
    name: 'District of Columbia',
    slug: 'district-of-columbia',
    center: 'Miss Utility (DC)',
    centerUrl: 'https://www.missutility.net/washington-dc/',
    tz: 'America/New_York',
    holidays: CAUTIOUS_HOLIDAYS,
    wait: {
      kind: 'businessHours', n: 96, status: 'conflict',
      text: 'The D.C. Code says at least 48 hours (excluding weekends and legal holidays) and no more than 10 days before excavation. Miss Utility\'s DC page says at least 96 hours. This tool uses 96 business hours.',
      sources: [
        { title: 'D.C. Code § 34-2704 (code.dccouncil.gov)', url: 'https://code.dccouncil.gov/us/dc/council/code/sections/34-2704' },
        { title: 'Miss Utility: Washington, DC', url: 'https://www.missutility.net/washington-dc/' },
      ],
    },
    maxAdvance: {
      kind: 'calendarDays', n: 10, status: 'excerpt',
      text: 'No more than 10 days before excavation.',
      sources: [{ title: 'D.C. Code § 34-2704 (code.dccouncil.gov)', url: 'https://code.dccouncil.gov/us/dc/council/code/sections/34-2704' }],
    },
    life: {
      kind: 'calendarDays', n: 15, from: 'notified', status: 'excerpt',
      text: 'A DC request is valid for 15 days from the date and time it was submitted (Miss Utility brochure; some directories say 15 business days). This tool uses 15 calendar days.',
      sources: [{ title: 'Miss Utility homeowner brochure (2025)', url: 'https://www.missutility.net/wp-content/uploads/2025/09/2025-missu-homeowner-brochure-eng.pdf' }],
    },
    renew: { kind: 'byExpiry', status: 'unverified', text: 'Renewal timing not yet verified.', sources: [] },
    positiveResponse: { status: 'unverified', text: 'Not yet verified for DC.', sources: [] },
    tolerance: {
      status: 'excerpt',
      text: '18 inches from the nearest point of the facility.',
      sources: [
        { title: 'D.C. Code § 34-2704 (code.dccouncil.gov)', url: 'https://code.dccouncil.gov/us/dc/council/code/sections/34-2704' },
        { title: 'Miss Utility: homeowners', url: 'https://www.missutility.net/homeowner/' },
      ],
    },
    conflicts: ['Notice: 48 hours (D.C. Code) vs 96 hours (Miss Utility). The calculator uses 96 business hours.'],
  },
};

export const CHECKED_DATE = CHECKED;
export const STATE_LIST = Object.values(STATES).sort((a, b) => a.name.localeCompare(b.name));

// Recent rule changes (newest first). Each item restates a rule already sourced above.
export const RECENT_CHANGES = [
  { state: 'MN', date: '2026-08-01', text: 'Electronic positive response from every operator through Gopher State One Call became mandatory.',
    source: { title: 'MN DPS Office of Pipeline Safety: Alert Notice 02-2026', url: 'https://dps.mn.gov/divisions/ops/pipeline-operators/policies/alert-notices/al-02-2026' } },
  { state: 'OH', date: '2026-06-09', text: 'House Bill 227: utilities get 2 working days (not counting the day of notice), and digging must start within 16 calendar days of notifying OHIO811 (replacing the 48-hour / 10-working-day rules).',
    source: { title: 'OHIO811: Understanding HB 227', url: 'https://oups.org/wp-content/uploads/2026/03/Understanding-HB-227_Summary-Outline_03182026.pdf' } },
  { state: 'OR', date: '2026', text: 'Ticket life cut from 45 to 30 calendar days (OAR 952-001-0010(23)).',
    source: { title: 'Dig Safely Oregon: rulemaking', url: 'https://digsafelyoregon.com/rulemaking/' } },
  { state: 'WA', date: '2026-01-01', text: 'No excavation until every operator in the notice area has given a positive response (RCW 19.122.030).',
    source: { title: 'RCW 19.122.030', url: 'https://lawfilesext.leg.wa.gov/Law/RCW/RCW%20%2019%20%20TITLE/RCW%20%2019%20.122%20%20CHAPTER/RCW%20%2019%20.122%20.030.htm' } },
  { state: 'IL', date: '2026-01-01', text: 'Excavators must confirm in JULIE\'s positive response system that every utility posted a status before digging.',
    source: { title: 'Illinois Public Act 103-0614', url: 'https://ilga.gov/ftp/Public%20Acts/103/103-0614.htm' } },
  { state: 'WA', date: '2025-07-27', text: 'Changes to Washington\'s dig law took effect.',
    source: { title: 'WA UTC news release', url: 'https://www.utc.wa.gov/news/2025/changes-washington-dig-law-take-effect-july-27' } },
  { state: 'MS', date: '2025', text: 'HB 1191 extended ticket life from 14 to 20 calendar days.',
    source: { title: 'Mississippi 811: 2025 amendments summary', url: 'https://ms811.org/wp-content/uploads/2025/04/2025-Excavation-Law-Amendments-Summary.pdf' } },
  { state: 'IN', date: '2025-01-01', text: 'HB 1122: tolerance zone became the facility width plus 2 feet each side, and digging may start before 2 working days if every operator has positively responded.',
    source: { title: 'Indiana 811: law change, January 2025', url: 'https://indiana811.org/wp-content/uploads/2024/10/Website-Law-Change-Jan.-2025.pdf' } },
  { state: 'MN', date: '2024-08-01', text: 'Jobs one mile or longer need an on-site "Meet" ticket; digging starts at least 48 business hours after the meeting.',
    source: { title: 'Minn. Stat. § 216D.04', url: 'https://www.revisor.mn.gov/statutes/?id=216D.04' } },
  { state: 'LA', date: '2023-08-01', text: 'HB 292: work must start within 120 hours of the mark-by time; the statute\'s holiday list was removed.',
    source: { title: 'Louisiana HB 292 (2023) digest', url: 'https://www.legis.la.gov/legis/ViewDocument.aspx?d=1336815' } },
];

// States that span more than one time zone. The first zone is the state's default (state.tz).
// A ticket can pick its zone so "now" is read on the right clock at the dig site.
export const ZONES = {
  AK: [['America/Anchorage', 'Alaska time'], ['America/Adak', 'Hawaii-Aleutian time (western Aleutians)']],
  AZ: [['America/Phoenix', 'Arizona (no daylight saving)'], ['America/Denver', 'Mountain with DST (Navajo Nation)']],
  FL: [['America/New_York', 'Eastern'], ['America/Chicago', 'Central (western Panhandle)']],
  ID: [['America/Boise', 'Mountain (southern Idaho)'], ['America/Los_Angeles', 'Pacific (northern Idaho)']],
  IN: [['America/Indiana/Indianapolis', 'Eastern'], ['America/Chicago', 'Central (NW and SW corners)']],
  KS: [['America/Chicago', 'Central'], ['America/Denver', 'Mountain (four western counties)']],
  KY: [['America/New_York', 'Eastern'], ['America/Chicago', 'Central (western Kentucky)']],
  MI: [['America/Detroit', 'Eastern'], ['America/Menominee', 'Central (four Upper Peninsula counties)']],
  ND: [['America/Chicago', 'Central'], ['America/Denver', 'Mountain (southwest)']],
  NE: [['America/Chicago', 'Central'], ['America/Denver', 'Mountain (western Nebraska)']],
  OR: [['America/Los_Angeles', 'Pacific'], ['America/Boise', 'Mountain (most of Malheur County)']],
  SD: [['America/Chicago', 'Central'], ['America/Denver', 'Mountain (West River)']],
  TN: [['America/Chicago', 'Central'], ['America/New_York', 'Eastern (East Tennessee)']],
  TX: [['America/Chicago', 'Central'], ['America/Denver', 'Mountain (El Paso, Hudspeth)']],
};

// The time zone to read "now" in for a ticket: its own zone if valid for the state, else the default.
export function ticketZone(t) {
  const z = ZONES[t.state];
  if (t.tz && z && z.some(([id]) => id === t.tz)) return t.tz;
  return STATES[t.state].tz;
}
