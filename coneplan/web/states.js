// Which traffic control manual applies, by state. Only states with a source are listed; every other
// state gets a generic line. Status as of the 11th edition adoption deadline (Jan 18, 2026).
// Sources are in VERIFY.md.

export const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut',
  DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania',
  RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

// kind: 'state' = own MUTCD edition; 'supplement' = national MUTCD plus a state supplement; 'national' = national MUTCD as is.
const KNOWN = {
  CA: { kind: 'state', manual: 'California MUTCD (CA MUTCD 2014 with revisions; a new edition is in draft)',
        extra: 'Los Angeles also requires the WATCH manual for work in city streets.' },
  TX: { kind: 'state', manual: 'Texas MUTCD (2025 edition, effective Jan 18, 2026)' },
  MI: { kind: 'state', manual: 'Michigan MUTCD (2025 Michigan edition)' },
  WI: { kind: 'state', manual: 'Wisconsin MUTCD (Wisconsin edition)' },
  MN: { kind: 'state', manual: 'Minnesota MUTCD' },
  IN: { kind: 'state', manual: 'Indiana MUTCD (2025 Indiana edition)' },
  DE: { kind: 'state', manual: 'Delaware MUTCD (Delaware edition)' },
  VA: { kind: 'state', manual: 'Virginia MUTCD' },
  CO: { kind: 'supplement', manual: 'national MUTCD 11th edition with the Colorado State Supplement (effective Jan 18, 2026)' },
  NY: { kind: 'supplement', manual: 'national MUTCD with the New York State Supplement',
        extra: 'In New York City, lane closures follow NYC DOT (OCMC) stipulations and MPT plans.' },
  OH: { kind: 'supplement', manual: 'national MUTCD 11th edition with the Ohio supplement' },
  IL: { kind: 'supplement', manual: 'national MUTCD 11th edition with the Illinois Supplement' },
  AZ: { kind: 'supplement', manual: 'national MUTCD 11th edition with the Arizona Supplement',
        extra: 'Phoenix and nearby cities also require the City of Phoenix Traffic Barricade Manual for work in their streets.' },
  WA: { kind: 'supplement', manual: 'national MUTCD 11th edition with Washington\'s modifications in WAC 468-95',
        extra: 'Washington has its own temporary sign spacing table (WAC 468-95-300) and other Part 6 changes (WAC 468-95-300 to -310): check this plan\'s sign distances against it.' },
  PA: { kind: 'supplement', manual: 'national MUTCD 11th edition as adopted in 67 Pa. Code Chapter 212 (effective Jan 17, 2026)',
        extra: 'PennDOT Publication 213 (Temporary Traffic Control Guidelines) sets work zone layouts in Pennsylvania; Philadelphia points to it too.' },
  GA: { kind: 'national', manual: 'national MUTCD 11th edition' },
  TN: { kind: 'national', manual: 'national MUTCD 11th edition',
        extra: 'TDOT required its projects to follow the 11th edition from the May 8, 2026 letting; its signs follow the Tennessee Supplement to the Standard Highway Signs book.' },
  FL: { kind: 'national', manual: 'national MUTCD 11th edition (adopted by Florida Rule 14-15.010)',
        extra: 'On state (FDOT) right-of-way, work zones also follow FDOT\'s Standard Plans (Index 102 series); Jacksonville points to them for city streets too.' },
  MA: { kind: 'supplement', manual: 'national MUTCD 11th edition with the Massachusetts Amendments (MassDOT Policy Directive P-26-003, March 2026)' },
  MD: { kind: 'state', manual: 'Maryland MUTCD (MdMUTCD, 2011 edition)',
        extra: 'Maryland SHA is reviewing the 2011 MdMUTCD against the national 11th edition; check whether an updated MdMUTCD has been issued.' },
  NJ: { kind: 'national', manual: 'national MUTCD (adopted by reference in N.J.A.C. 16:27)' },
  SC: { kind: 'national', manual: 'national MUTCD 11th edition (SCDOT Engineering Directive ED-19, effective January 1, 2026)' },
  MO: { kind: 'supplement', manual: "national MUTCD 11th edition as modified by MoDOT's Engineering Policy Guide (EPG 616 covers work zones)",
    extra: 'On MoDOT right of way the EPG is the controlling document, and MoDOT says the national manual cannot be used alone there.' },
  OR: { kind: 'supplement', manual: 'national MUTCD 11th edition with the Oregon Supplement' },
};

export function manualFor(code) {
  const name = STATE_NAMES[code];
  if (!name) return null;
  const k = KNOWN[code];
  if (!k) {
    return {
      code, name, kind: 'unknown',
      line: `${name}: check whether your state DOT has its own MUTCD edition or a supplement to Part 6.`,
    };
  }
  const line = k.kind === 'state'
    ? `${name} uses its own manual, the ${k.manual}. Its Part 6 is based on the national MUTCD but may change details; check this plan against it.`
    : k.kind === 'national'
      ? `${name} uses the ${k.manual} as published, which this plan is based on.`
      : `${name} uses the ${k.manual}. Check the supplement's Part 6 changes against this plan.`;
  return { code, name, kind: k.kind, manual: k.manual, line, extra: k.extra || '' };
}
