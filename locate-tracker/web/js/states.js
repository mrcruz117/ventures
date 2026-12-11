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
      sources: [{ title: 'Cal. Gov. Code § 4216 definitions (public.law copy)', url: 'https://california.public.law/codes/government_code_section_4216' }],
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
      ],
    },
    renew: {
      kind: 'unverified', status: 'unverified',
      text: 'The exact renewal timing has not been verified yet. Get a new ticket before the 30 days run out if work continues.',
      sources: [],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Verify the system\'s positive responses before you dig. If a known facility is unmarked and no positive response came in, contact that operator.',
      sources: [
        { title: 'Fla. Stat. ch. 556 (flsenate.gov)', url: 'https://flsenate.gov/Laws/Statutes/2022/Chapter556/All' },
        { title: 'Sunshine 811: Member positive response', url: 'https://sunshine811.com/member-positive-response' },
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
    tolerance: { status: 'unverified', text: 'Not yet verified for Texas.', sources: [] },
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
      kind: 'unverified', status: 'unverified',
      text: 'Ticket life not yet verified from an official source. Enter the expiration printed on your ticket; this tool will not guess it.',
      sources: [{ title: 'NC811: The life of a ticket', url: 'https://nc811.org/the-life-of-a-ticket/' }],
    },
    renew: {
      kind: 'unverified', status: 'excerpt',
      text: 'NC811\'s guide says tickets for longer work must be updated no less than 3 full working days before the 28th calendar day, until the excavation is complete.',
      sources: [{ title: 'NC811 Remote Ticket Entry User Guide (2026)', url: 'https://nc811.org/wp-content/uploads/2026/03/Remote-Ticket-Entry-User-Guide.pdf' }],
    },
    positiveResponse: {
      status: 'excerpt',
      text: 'Member facility owners respond to the request within the 3 full working days before the legal start date. Check responses before digging.',
      sources: [{ title: 'NC811 Remote Ticket Entry User Guide (July 2026)', url: 'https://nc811.org/wp-content/uploads/2026/07/July-9-2026-Updated-Remote-Ticket-Entry-User-Guide.pdf' }],
    },
    tolerance: { status: 'unverified', text: 'Not yet verified for North Carolina.', sources: [] },
    conflicts: [],
  },
};

export const CHECKED_DATE = CHECKED;
export const STATE_LIST = Object.values(STATES).sort((a, b) => a.name.localeCompare(b.name));
