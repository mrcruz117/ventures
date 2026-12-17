import {
  UNKNOWN,
  type ClassLevel,
  type PlayerPositions,
  type Position,
  type SeasonsEligibilityLeft,
  type USStateCode,
  type Unknown,
} from "./types.ts";

const PLACEHOLDER_VALUES = new Set(["", "-", "--", "—", "n/a", "na", "none", "tbd", "unknown"]);

const POSITION_MAP: Readonly<Record<string, Position>> = {
  g: "GK",
  gk: "GK",
  goalkeeper: "GK",
  goalkeepers: "GK",
  goalie: "GK",
  keeper: "GK",

  d: "D",
  def: "D",
  defender: "D",
  defenders: "D",
  defense: "D",
  back: "D",
  backs: "D",
  fullback: "D",
  "full back": "D",
  "center back": "D",
  "centre back": "D",
  "outside back": "D",
  wingback: "D",
  "wing back": "D",
  cb: "D",
  ob: "D",
  fb: "D",
  lb: "D",
  rb: "D",
  lcb: "D",
  rcb: "D",

  m: "M",
  mf: "M",
  mid: "M",
  midfield: "M",
  midfielder: "M",
  midfielders: "M",
  cm: "M",
  dm: "M",
  am: "M",
  cdm: "M",
  cam: "M",
  lm: "M",
  rm: "M",
  "central midfielder": "M",
  "defensive midfielder": "M",
  "attacking midfielder": "M",

  f: "F",
  fw: "F",
  fwd: "F",
  forward: "F",
  forwards: "F",
  striker: "F",
  strikers: "F",
  attacker: "F",
  attackers: "F",
  st: "F",
  cf: "F",
  lw: "F",
  rw: "F",
};

const CLASS_MAP: Readonly<
  Record<string, { readonly classLevel: ClassLevel; readonly seasonsEligibilityLeft: SeasonsEligibilityLeft }>
> = {
  fr: { classLevel: "FR", seasonsEligibilityLeft: 3 },
  fresh: { classLevel: "FR", seasonsEligibilityLeft: 3 },
  freshman: { classLevel: "FR", seasonsEligibilityLeft: 3 },
  freshmen: { classLevel: "FR", seasonsEligibilityLeft: 3 },
  fy: { classLevel: "FR", seasonsEligibilityLeft: 3 },
  "first year": { classLevel: "FR", seasonsEligibilityLeft: 3 },
  "1st": { classLevel: "FR", seasonsEligibilityLeft: 3 },
  "1st year": { classLevel: "FR", seasonsEligibilityLeft: 3 },
  "1st yr": { classLevel: "FR", seasonsEligibilityLeft: 3 },

  so: { classLevel: "SO", seasonsEligibilityLeft: 2 },
  soph: { classLevel: "SO", seasonsEligibilityLeft: 2 },
  sophomore: { classLevel: "SO", seasonsEligibilityLeft: 2 },
  "2nd": { classLevel: "SO", seasonsEligibilityLeft: 2 },
  "2nd year": { classLevel: "SO", seasonsEligibilityLeft: 2 },
  "2nd yr": { classLevel: "SO", seasonsEligibilityLeft: 2 },

  jr: { classLevel: "JR", seasonsEligibilityLeft: 1 },
  junior: { classLevel: "JR", seasonsEligibilityLeft: 1 },
  "3rd": { classLevel: "JR", seasonsEligibilityLeft: 1 },
  "3rd year": { classLevel: "JR", seasonsEligibilityLeft: 1 },
  "3rd yr": { classLevel: "JR", seasonsEligibilityLeft: 1 },

  sr: { classLevel: "SR", seasonsEligibilityLeft: 0 },
  senior: { classLevel: "SR", seasonsEligibilityLeft: 0 },
  "4th": { classLevel: "SR", seasonsEligibilityLeft: 0 },
  "4th year": { classLevel: "SR", seasonsEligibilityLeft: 0 },
  "4th yr": { classLevel: "SR", seasonsEligibilityLeft: 0 },

  "sr+": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "sr +": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "senior+": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "senior +": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "super senior": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "5th": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "5th year": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "5th yr": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "fifth year": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "6th": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "6th year": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "6th yr": { classLevel: "5TH", seasonsEligibilityLeft: 0 },
  "sixth year": { classLevel: "5TH", seasonsEligibilityLeft: 0 },

  g: { classLevel: "GR", seasonsEligibilityLeft: 0 },
  gr: { classLevel: "GR", seasonsEligibilityLeft: 0 },
  grad: { classLevel: "GR", seasonsEligibilityLeft: 0 },
  graduate: { classLevel: "GR", seasonsEligibilityLeft: 0 },
  "graduate student": { classLevel: "GR", seasonsEligibilityLeft: 0 },
  "grad student": { classLevel: "GR", seasonsEligibilityLeft: 0 },
  gs: { classLevel: "GR", seasonsEligibilityLeft: 0 },
};

const STATE_MAP: Readonly<Record<string, USStateCode>> = {
  al: "AL", ala: "AL", alabama: "AL",
  ak: "AK", alaska: "AK",
  az: "AZ", ariz: "AZ", arizona: "AZ",
  ar: "AR", ark: "AR", arkansas: "AR",
  ca: "CA", cal: "CA", calif: "CA", california: "CA",
  co: "CO", colo: "CO", colorado: "CO",
  ct: "CT", conn: "CT", connecticut: "CT",
  de: "DE", del: "DE", delaware: "DE",
  dc: "DC", "d c": "DC", "district of columbia": "DC",
  fl: "FL", fla: "FL", florida: "FL",
  ga: "GA", georgia: "GA",
  hi: "HI", hawaii: "HI",
  id: "ID", idaho: "ID",
  il: "IL", ill: "IL", illinois: "IL",
  in: "IN", ind: "IN", indiana: "IN",
  ia: "IA", iowa: "IA",
  ks: "KS", kan: "KS", kans: "KS", kansas: "KS",
  ky: "KY", kentucky: "KY",
  la: "LA", louisiana: "LA",
  me: "ME", maine: "ME",
  md: "MD", maryland: "MD",
  ma: "MA", mass: "MA", massachusetts: "MA",
  mi: "MI", mich: "MI", michigan: "MI",
  mn: "MN", minn: "MN", minnesota: "MN",
  ms: "MS", miss: "MS", mississippi: "MS",
  mo: "MO", missouri: "MO",
  mt: "MT", mont: "MT", montana: "MT",
  ne: "NE", neb: "NE", nebr: "NE", nebraska: "NE",
  nv: "NV", nev: "NV", nevada: "NV",
  nh: "NH", "n h": "NH", "new hampshire": "NH",
  nj: "NJ", "n j": "NJ", "new jersey": "NJ",
  nm: "NM", "n m": "NM", "n mex": "NM", nmex: "NM", "new mexico": "NM",
  ny: "NY", "n y": "NY", "new york": "NY",
  nc: "NC", "n c": "NC", "north carolina": "NC",
  nd: "ND", "n d": "ND", "north dakota": "ND",
  oh: "OH", ohio: "OH",
  ok: "OK", okla: "OK", oklahoma: "OK",
  or: "OR", ore: "OR", oreg: "OR", oregon: "OR",
  pa: "PA", penn: "PA", penna: "PA", pennsylvania: "PA",
  pr: "PR", "p r": "PR", "puerto rico": "PR",
  ri: "RI", "r i": "RI", "rhode island": "RI",
  sc: "SC", "s c": "SC", "south carolina": "SC",
  sd: "SD", "s d": "SD", "south dakota": "SD",
  tn: "TN", tenn: "TN", tennessee: "TN",
  tx: "TX", tex: "TX", texas: "TX",
  ut: "UT", utah: "UT",
  vt: "VT", vermont: "VT",
  va: "VA", virginia: "VA",
  wa: "WA", wash: "WA", washington: "WA",
  wv: "WV", wva: "WV", "w va": "WV", "west virginia": "WV",
  wi: "WI", wis: "WI", wisc: "WI", wisconsin: "WI",
  wy: "WY", wyo: "WY", wyoming: "WY",
};

function cleanToken(raw: string): string {
  return raw.replace(/[\u00A0\s]+/g, " ").trim();
}

export function normalizePositions(raw: string | undefined): PlayerPositions {
  if (!raw) return UNKNOWN;
  const cleaned = cleanToken(raw).replace(/\s*\(c\)\s*$/i, "").trim();
  if (PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) return UNKNOWN;

  const normalizedPhrases = cleaned
    .toLowerCase()
    .replace(/\b(center|centre|outside|wing|full)-back\b/g, "$1 back");

  const directKey = normalizedPhrases.replace(/\.+$/g, "").trim();
  const direct = POSITION_MAP[directKey];
  if (direct) return [direct];

  const parts = normalizedPhrases.split(/\s*(?:\/|,|&|-|\band\b)\s*/i);
  if (parts.length === 0) return UNKNOWN;

  const found: Position[] = [];
  for (const part of parts) {
    const key = part.replace(/\.+$/g, "").trim();
    if (key.length === 0) return UNKNOWN;
    const mapped = POSITION_MAP[key];
    if (!mapped) return UNKNOWN;
    if (!found.includes(mapped)) found.push(mapped);
  }

  const first = found[0];
  if (!first) return UNKNOWN;
  return [first, ...found.slice(1)];
}

export type NormalizedClassInfo = {
  readonly classLevel: ClassLevel | Unknown;
  readonly redshirt: boolean;
  readonly seasonsEligibilityLeft: SeasonsEligibilityLeft | Unknown;
};

export function normalizeClassInfo(raw: string | undefined): NormalizedClassInfo {
  if (!raw) {
    return { classLevel: UNKNOWN, redshirt: false, seasonsEligibilityLeft: UNKNOWN };
  }
  const cleaned = cleanToken(raw);
  if (PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) {
    return { classLevel: UNKNOWN, redshirt: false, seasonsEligibilityLeft: UNKNOWN };
  }

  let working = cleaned.toLowerCase();
  let redshirt = false;

  const suffixRedshirt = /(?:\(\s*(?:rs|r\.s\.|r|red-?shirt)\s*\)|\s+(?:rs|r\.s\.|red-?shirt))$/i;
  if (suffixRedshirt.test(working)) {
    redshirt = true;
    working = working.replace(suffixRedshirt, "").trim();
  }

  const prefixRedshirt =
    /^(?:red-?shirt[\s-]+|r\.?s\.?[\s-]+|r\.[\s-]*|r[\s-]+|r(?=(?:fr|so|jr|sr|gr)\b))/i;
  if (prefixRedshirt.test(working)) {
    redshirt = true;
    working = working.replace(prefixRedshirt, "").trim();
  }

  if (working === "rs" || working === "r.s." || working === "redshirt" || working === "red-shirt") {
    return { classLevel: UNKNOWN, redshirt: true, seasonsEligibilityLeft: UNKNOWN };
  }

  if (working === "rf" || working === "rf.") {
    return { classLevel: "FR", redshirt: true, seasonsEligibilityLeft: 3 };
  }

  const key = working
    .replace(/\./g, "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const mapped = CLASS_MAP[key];
  if (!mapped) {
    return { classLevel: UNKNOWN, redshirt, seasonsEligibilityLeft: UNKNOWN };
  }

  return {
    classLevel: mapped.classLevel,
    redshirt,
    seasonsEligibilityLeft: mapped.seasonsEligibilityLeft,
  };
}

export function normalizeHeightInches(raw: string | undefined): number | Unknown {
  if (!raw) return UNKNOWN;
  const cleaned = cleanToken(raw)
    .replace(/[’‘′]/g, "'")
    .replace(/[”“″]/g, '"')
    .replace(/''/g, '"');
  if (PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) return UNKNOWN;

  let feet: number;
  let inches: number;

  const ftIn = /^(\d)\s*'\s*(\d{1,2})\s*"?$/.exec(cleaned);
  if (ftIn) {
    feet = Number.parseInt(ftIn[1] ?? "", 10);
    inches = Number.parseInt(ftIn[2] ?? "", 10);
  } else {
    const ftOnly = /^(\d)\s*'$/.exec(cleaned);
    if (ftOnly) {
      feet = Number.parseInt(ftOnly[1] ?? "", 10);
      inches = 0;
    } else {
      const dashed = /^(\d)\s*-\s*(\d{1,2})$/.exec(cleaned);
      if (!dashed) return UNKNOWN;
      feet = Number.parseInt(dashed[1] ?? "", 10);
      inches = Number.parseInt(dashed[2] ?? "", 10);
    }
  }

  if (!Number.isInteger(feet) || !Number.isInteger(inches)) return UNKNOWN;
  if (feet < 4 || feet > 7 || inches < 0 || inches > 11) return UNKNOWN;
  return feet * 12 + inches;
}

export function normalizeHometownState(raw: string | undefined): USStateCode | Unknown {
  if (!raw) return UNKNOWN;
  const cleaned = cleanToken(raw).replace(/[,;\s]+$/, "");
  if (PLACEHOLDER_VALUES.has(cleaned.toLowerCase())) return UNKNOWN;

  const lastComma = cleaned.lastIndexOf(",");
  if (lastComma === -1) return UNKNOWN;

  const candidate = cleaned
    .slice(lastComma + 1)
    .toLowerCase()
    .replace(/\./g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (candidate.length === 0) return UNKNOWN;
  return STATE_MAP[candidate] ?? STATE_MAP[candidate.replace(/\s+/g, "")] ?? UNKNOWN;
}

export function normalizeSeason(raw: string | undefined): string | Unknown {
  if (!raw) return UNKNOWN;
  const cleaned = cleanToken(raw);
  const match = /\b((?:19|20)\d{2})(?:\s*[-–/]\s*((?:19|20)?\d{2}))?\b/.exec(cleaned);
  if (!match) return UNKNOWN;

  const startStr = match[1];
  const endStr = match[2];
  if (!startStr) return UNKNOWN;
  if (!endStr) return startStr;

  const startYear = Number.parseInt(startStr, 10);
  const endYear =
    endStr.length === 2
      ? Number.parseInt(endStr, 10) < startYear % 100
        ? (Math.floor(startYear / 100) + 1) * 100 + Number.parseInt(endStr, 10)
        : Math.floor(startYear / 100) * 100 + Number.parseInt(endStr, 10)
      : Number.parseInt(endStr, 10);

  if (endYear === startYear + 1) {
    const shortEnd = String(endYear).slice(-2);
    return `${startYear}-${shortEnd}`;
  }

  return startStr;
}
