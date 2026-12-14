export interface Guide {
  slug: string;
  short: string;
  title: string;
  h1: string;
  description: string;
  figure: { value: string; caption: string };
  points: string[];
  steps?: string[];
  faq: [string, string][];
  sources: { label: string; url: string }[];
}

const REG = { label: 'Regulation (EC) No 261/2004', url: 'https://eur-lex.europa.eu/eli/reg/2004/261/oj' };
const UKREG = { label: 'UK 261 (retained Regulation 261/2004)', url: 'https://www.legislation.gov.uk/eur/2004/261/contents' };
const APPR = { label: 'Air Passenger Protection Regulations', url: 'https://laws-lois.justice.gc.ca/eng/regulations/SOR-2019-150/' };
const P250 = { label: '14 CFR 250.5', url: 'https://www.ecfr.gov/current/title-14/chapter-II/subchapter-A/part-250/section-250.5' };
const P260 = { label: '14 CFR 260.6', url: 'https://www.ecfr.gov/current/title-14/chapter-II/subchapter-A/part-260/section-260.6' };
const curia = (c: string, n: string): { label: string; url: string } => ({ label: `CJEU ${c} ${n}`, url: `https://curia.europa.eu/juris/liste.jsf?num=${c}` });

export const GUIDES: Guide[] = [
  {
    slug: 'eu261-compensation',
    short: 'EU 261',
    title: 'EU 261 flight compensation: amounts and rules',
    h1: 'EU 261: what a late or cancelled flight pays',
    description: 'EU 261 pays €250, €400 or €600 per passenger for flights 3+ hours late, cancelled at short notice or overbooked. Who is covered and how much.',
    figure: { value: '€600', caption: 'the most per passenger, on trips over 3,500 km' },
    points: [
      'Covers every flight leaving an EU airport, on any airline. Also flights into the EU on a European airline.',
      'Pays €250 up to 1,500 km, €400 up to 3,500 km (and on all longer flights inside the EU), €600 beyond.',
      'Distance is the straight line from where your trip started to your final stop, not the miles flown.',
      'Owed when you arrive 3 hours or more late, when a flight is cancelled under 14 days out, or when you’re bumped.',
      'Not owed when the cause was truly outside the airline’s control, like storms or air traffic limits.'
    ],
    faq: [
      ['Does EU 261 cover US airlines?', 'Yes, on flights leaving the EU. A United flight from Paris to Newark is covered. United from Newark to Paris is not.'],
      ['Is it per booking or per person?', 'Per passenger, children included. A family of four on a long-haul delay can be owed €2,400.'],
      ['Is the EU changing these rules?', 'A reform agreed in 2026 keeps the 3-hour trigger and the same amounts. It applies from late 2027. Flights before then follow today’s rules.']
    ],
    sources: [REG, curia('C-402/07', 'Sturgeon'), curia('C-559/16', 'Bossen')]
  },
  {
    slug: 'uk261-compensation',
    short: 'UK 261',
    title: 'UK 261 flight delay compensation: £220 to £520',
    h1: 'UK 261: what UK flights pay when it goes wrong',
    description: 'UK 261 pays £220, £350 or £520 per passenger for flights 3+ hours late, cancelled late or overbooked. Covered flights, amounts and deadlines.',
    figure: { value: '£520', caption: 'the most per passenger, on trips over 3,500 km' },
    points: [
      'Covers every flight leaving a UK airport, on any airline. Also flights into the UK on a UK or European airline.',
      'Pays £220 up to 1,500 km, £350 up to 3,500 km, £520 beyond.',
      'Technical faults don’t excuse the airline: the Court of Appeal said so in Huzar v Jet2.',
      'Crew illness doesn’t either: Lipton v BA City Flyer.',
      'You have 6 years to claim in England, Wales and Northern Ireland, and 5 in Scotland.'
    ],
    faq: [
      ['What if the airline says no?', 'Most UK airlines belong to a free dispute scheme. If yours doesn’t, the Civil Aviation Authority’s complaints team can step in.'],
      ['Does a London to Paris flight count?', 'Yes. Any flight leaving the UK is covered, and that one is under 1,500 km, so £220 a person.']
    ],
    sources: [UKREG, { label: 'Jet2.com v Huzar [2014] EWCA Civ 791', url: 'https://www.bailii.org/ew/cases/EWCA/Civ/2014/791.html' }, { label: 'Lipton v BA City Flyer [2021] EWCA Civ 454', url: 'https://www.bailii.org/ew/cases/EWCA/Civ/2021/454.html' }]
  },
  {
    slug: 'canada-appr-compensation',
    short: 'Canada (APPR)',
    title: 'Canada flight delay compensation (APPR): up to $1,000',
    h1: 'Canada’s APPR: what delays and cancellations pay',
    description: 'Canada’s Air Passenger Protection Regulations pay up to CA$1,000 for delays within the airline’s control, and up to CA$2,400 for bumping.',
    figure: { value: 'CA$1,000', caption: 'for arriving 9+ hours late on a large airline' },
    points: [
      'Covers flights to, from and within Canada, including connections.',
      'Large airlines pay CA$400 for 3 to 6 hours late, CA$700 for 6 to 9, and CA$1,000 for 9 or more.',
      'Small airlines pay CA$125, CA$250 and CA$500.',
      'Only when the cause was within the airline’s control. Weather, air traffic and strikes are not.',
      'Ask within 1 year. The airline must answer within 30 days.'
    ],
    faq: [
      ['What if I was bumped?', 'CA$900 if you arrived under 6 hours late, CA$1,800 for 6 to 9 hours, CA$2,400 for 9 or more, paid within 48 hours.'],
      ['I took a refund instead of flying. Anything else?', 'Yes. If the cause was within the airline’s control, you’re also owed CA$400 (CA$125 on a small airline).']
    ],
    sources: [APPR]
  },
  {
    slug: 'bumped-from-flight-us',
    short: 'Bumped in the US',
    title: 'Bumped from a US flight: up to $2,150 cash',
    h1: 'Bumped from a US flight? You’re owed cash, today',
    description: 'If a US flight bumps you against your will, the airline owes 200% or 400% of your one-way fare, up to $1,075 or $2,150, paid the same day.',
    figure: { value: '$2,150', caption: 'the most per person, since January 2025' },
    points: [
      'Domestic: arrive 1 to 2 hours late and you get 200% of the one-way fare, up to $1,075. Later than that, 400%, up to $2,150.',
      'International from the US: 200% for 1 to 4 hours late, 400% beyond.',
      'Within an hour of plan, nothing is owed.',
      'They must pay the same day, in cash or by check if you ask, not just in vouchers.',
      'Volunteers get whatever deal they agreed instead.'
    ],
    faq: [['Do I have to accept a travel voucher?', 'No. You can insist on cash or a check. Read any voucher’s limits before you take it.']],
    sources: [P250, { label: '89 FR 84815 (2024): new limits', url: 'https://www.govinfo.gov/content/pkg/FR-2024-10-24/html/2024-23588.htm' }]
  },
  {
    slug: 'us-flight-refund-rules',
    short: 'US refunds',
    title: 'US flight cancelled or badly delayed: your cash refund',
    h1: 'Cancelled or big delay in the US? You can get your money back',
    description: 'Under US rules, if your flight is cancelled or badly changed and you don’t fly, the airline must refund you in cash, even on a non-refundable ticket.',
    figure: { value: '7 days', caption: 'for a card refund to come back' },
    points: [
      'Applies to flights to, from and within the US, on US and foreign airlines.',
      'A cancellation counts. So does a delay of 3 hours or more on a domestic flight, or 6 hours on an international one.',
      'If you turn down the new flight, you get a full cash refund, not a voucher.',
      'US law doesn’t pay extra cash for delays when you still fly.'
    ],
    faq: [['What about meals and hotels?', 'Not required by law in the US, but most large airlines promise them when the delay is their fault. Ask at the desk.']],
    sources: [P260]
  },
  {
    slug: 'flight-delayed-3-hours',
    short: '3 hours late',
    title: 'Flight delayed 3 hours: what compensation are you owed?',
    h1: 'Got there 3 hours late? That can be worth €600',
    description: 'Arriving 3 or more hours late at your final destination triggers EU and UK compensation, and Canadian compensation within the airline’s control.',
    figure: { value: '3 hours', caption: 'late at your final stop, counted when the doors open' },
    points: [
      'What counts is how late you reached your final stop, not how late you left.',
      'The clock stops when the doors open and you can get off, not at touchdown.',
      'Europe and the UK: €250 to €600, or £220 to £520.',
      'On trips over 3,500 km, 3 to 4 hours late pays half: €300.',
      'Canada: CA$400 from 3 hours on large airlines, when the cause was within their control.'
    ],
    faq: [['I was 2 hours 55 minutes late. Anything?', 'Check the time the doors opened, not landing. Those minutes often push it over 3 hours.']],
    sources: [curia('C-402/07', 'Sturgeon'), curia('C-452/13', 'Germanwings'), REG]
  },
  {
    slug: 'flight-cancelled-compensation',
    short: 'Cancelled flights',
    title: 'Flight cancelled: compensation and refund rules',
    h1: 'Flight cancelled? You may be owed a refund and cash',
    description: 'A cancellation under 14 days before departure pays €250 to €600 in Europe and the UK, on top of a refund or a new flight.',
    figure: { value: '14 days', caption: 'notice or more and no cash is owed' },
    points: [
      'Told 14 days or more ahead: refund or new flight, no cash.',
      'Told 7 to 13 days ahead: cash is owed unless the new flight left within 2 hours of the old one and arrived within 4.',
      'Told under 7 days ahead: cash is owed unless the new flight left within 1 hour and arrived within 2.',
      'If the replacement still got you there fairly close to plan, the payout can be halved.',
      'You can take the refund and still claim the cash.'
    ],
    faq: [['They moved my flight earlier. Is that a cancellation?', 'The EU court treats a flight brought forward by more than an hour as cancelled. Check with your exact times.']],
    sources: [REG, curia('C-146/20', 'Azurair')]
  },
  {
    slug: 'missed-connection-compensation',
    short: 'Missed connections',
    title: 'Missed connection: compensation on connecting flights',
    h1: 'Missed your connection? The whole trip counts',
    description: 'On one booking, a delay that makes you miss a connection is judged by how late you reached your final destination.',
    figure: { value: 'Final stop', caption: 'is where the delay is measured' },
    points: [
      'If both flights were on one booking, it’s one trip in law.',
      'What counts is how late you reached the end, even if the first flight was only a little late.',
      'The distance is measured from where you started to where you ended.',
      'A trip that started in Europe is covered all the way, even on legs outside Europe.',
      'Separate bookings don’t count together.'
    ],
    faq: [['Which airline do I claim from?', 'The one that flew the flight that went wrong.']],
    sources: [curia('C-11/11', 'Folkerts'), curia('C-537/17', 'Wegener'), curia('C-502/18', 'České aerolinie')]
  },
  {
    slug: 'technical-problem-delay',
    short: 'Technical problems',
    title: 'Delay due to a technical problem: are you owed?',
    h1: '“Technical problem” doesn’t get the airline off',
    description: 'Courts in Europe and the UK hold that technical faults are part of running an airline, so they don’t cancel your right to compensation.',
    figure: { value: 'Strong', caption: 'claim when the reason given is technical' },
    points: [
      'The EU court ruled that technical faults found in maintenance or before take-off are the airline’s responsibility.',
      'The UK Court of Appeal agreed in Huzar v Jet2.',
      'Exceptions are rare: a hidden factory defect the manufacturer announced, or damage from sabotage.',
      'In Canada, airlines sometimes call a fault a safety issue, which can cancel the cash. You can still ask.'
    ],
    faq: [['The airline called it an extraordinary circumstance. Now what?', 'Ask for evidence of what happened and what they did to prevent it. The burden of proof is on them.']],
    sources: [curia('C-549/07', 'Wallentin-Hermann'), curia('C-257/14', 'van der Lans'), { label: 'Jet2.com v Huzar [2014] EWCA Civ 791', url: 'https://www.bailii.org/ew/cases/EWCA/Civ/2014/791.html' }]
  },
  {
    slug: 'airline-strike-compensation',
    short: 'Strikes',
    title: 'Flight cancelled by a strike: compensation rules',
    h1: 'Airline staff strike? In Europe you’re usually still owed',
    description: 'A strike by the airline’s own staff doesn’t excuse it under EU 261. Air traffic control and airport strikes usually do. Canada treats all strikes as outside control.',
    figure: { value: 'Own staff', caption: 'strikes don’t excuse the airline in Europe' },
    points: [
      'Pilots or cabin crew of the airline itself on strike: compensation is owed.',
      'Air traffic controllers or airport staff on strike: usually not.',
      'In Canada, any strike counts as outside the airline’s control.'
    ],
    faq: [['What if the strike was called at the last minute?', 'Still owed. The EU court said even a wildcat strike after surprise news doesn’t excuse the airline.']],
    sources: [curia('C-28/20', 'Airhelp v SAS'), curia('C-195/17', 'Krüsemann'), APPR]
  },
  {
    slug: 'weather-delay-compensation',
    short: 'Bad weather',
    title: 'Flight delayed by bad weather: what you can still get',
    h1: 'Bad weather delay: no cash, usually. Here’s what you still get',
    description: 'Weather usually excuses airlines from cash compensation, but meals, hotels and refunds are still owed. When a weather claim is worth trying.',
    figure: { value: 'Meals + hotel', caption: 'are owed in Europe even in a storm' },
    points: [
      'Real weather that made flying unsafe usually excuses the airline.',
      'Worth a try if other flights left on time, or the weather was hours before your flight.',
      'In Europe and the UK you’re still owed meals, drinks and a hotel if stuck overnight.',
      'Keep every receipt: those costs must be paid back.'
    ],
    faq: [['The weather was at another airport. Does that count?', 'Only if it directly caused your flight’s delay. Ask the airline to show that.']],
    sources: [REG]
  },
  {
    slug: 'overbooked-flight-compensation',
    short: 'Overbooked',
    title: 'Overbooked flight: denied boarding compensation',
    h1: 'Bumped from an overbooked flight? You’re owed, whatever the reason',
    description: 'Being refused boarding against your will pays in Europe, the UK, Canada and the US. Amounts, deadlines and the volunteer trap.',
    figure: { value: 'CA$2,400', caption: 'the biggest bumping payout, in Canada' },
    points: [
      'Europe and the UK: €250 to €600 or £220 to £520, no excuses accepted.',
      'Canada: CA$900 to CA$2,400, paid within 48 hours.',
      'US: up to $2,150, paid the same day.',
      'If you volunteer, you get the deal you agreed instead. Don’t volunteer for less than the law gives.'
    ],
    faq: [['They said the plane was swapped for a smaller one. Still bumped?', 'Yes. That’s still being refused boarding against your will.']],
    sources: [curia('C-22/11', 'Finnair'), REG, APPR, P250]
  },
  {
    slug: 'flight-distance-bands',
    short: 'Distance',
    title: 'Flight compensation by distance: 1,500 and 3,500 km',
    h1: 'How far you flew sets the amount',
    description: 'European and UK compensation depends on the straight-line distance of your trip: up to 1,500 km, up to 3,500 km, or beyond.',
    figure: { value: '1,500 · 3,500', caption: 'kilometres: the two lines that change the payout' },
    points: [
      'Up to 1,500 km: €250 or £220. Example: London to Madrid.',
      'Up to 3,500 km: €400 or £350. Example: Paris to Athens.',
      'Beyond 3,500 km: €600 or £520. Example: Madrid to New York.',
      'Flights inside the EU over 1,500 km pay €400, however long: Paris to Réunion is €400.',
      'Measured as a straight line from first airport to last, not the distance flown.'
    ],
    faq: [['I flew via a hub that made my trip longer. Does that count?', 'No. The EU court said only the straight line from start to finish counts.']],
    sources: [REG, curia('C-559/16', 'Bossen')]
  },
  {
    slug: 'flight-compensation-deadlines',
    short: 'Deadlines',
    title: 'How long do you have to claim flight compensation?',
    h1: 'How long you have to claim',
    description: 'Deadlines to claim flight delay compensation: 1 to 6 years in the EU depending on the country, 6 years in the UK, 1 year in Canada.',
    figure: { value: '1 to 6 years', caption: 'in the EU, set by each country' },
    points: [
      'UK: 6 years, or 5 in Scotland.',
      'EU: each country sets its own limit, from about 1 year to 6. Claim early to be safe.',
      'Canada: ask the airline within 1 year.',
      'US bumping: the airline should pay on the day. Chase it quickly.'
    ],
    faq: [['Can I claim for a flight from two years ago?', 'Often, yes, especially from the UK. In some EU countries the window is shorter, so check soon.']],
    sources: [UKREG, APPR]
  }
];
