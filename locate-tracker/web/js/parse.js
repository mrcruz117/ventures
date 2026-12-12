// Best-effort parser for a pasted one-call ticket (email or portal text). Every one-call
// center formats tickets differently, so this only pulls fields it can recognize with
// confidence and leaves the rest for the user. Nothing it returns is trusted without the
// user seeing it in the form first.
import { STATES } from './states.js';

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

// Parse a date (and optional time) into 'YYYY-MM-DDTHH:MM' or 'YYYY-MM-DD'.
export function parseLooseDate(s) {
  if (!s) return null;
  s = s.trim();
  let y, m, d;
  let r;
  if ((r = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) [y, m, d] = [+r[1], +r[2], +r[3]];
  else if ((r = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s))) {
    [m, d, y] = [+r[1], +r[2], +r[3]];
    if (y < 100) y += 2000;
  } else if ((r = /([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s)) && MONTHS[r[1].slice(0, 3).toLowerCase()]) {
    m = MONTHS[r[1].slice(0, 3).toLowerCase()];
    [d, y] = [+r[2], +r[3]];
  } else return null;
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const t = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp])?\.?[Mm]?\.?/.exec(s.slice(r.index + r[0].length));
  if (!t) return date;
  let h = +t[1];
  const ap = t[3] && t[3].toLowerCase();
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  if (h > 23) return date;
  return `${date}T${String(h).padStart(2, '0')}:${t[2]}`;
}

function field(text, labels) {
  for (const label of labels) {
    const re = new RegExp(`(?:^|\\n|\\s{2,}|\\|)\\s*${label}\\s*[:#.=\\-]*\\s*([^\\n|]+)`, 'i');
    const m = re.exec(text);
    if (m && m[1].trim()) return m[1].trim();
  }
  return null;
}

const STATE_NAMES = Object.fromEntries(Object.values(STATES).map((s) => [s.name.toLowerCase(), s.code]));
// One-call center names that identify a single state. (Dig Safe, Miss Utility and USA North serve
// several states, so they don't decide the state on their own.)
const CENTER_HINTS = [
  [/texas\s*811|lone\s*star\s*811/i, 'TX'],
  [/sunshine\s*811|sunshine state one.call/i, 'FL'],
  [/georgia\s*811|\bGA811\b/i, 'GA'],
  [/\bNC\s*811\b|north carolina one.call/i, 'NC'],
  [/digalert|usa\s*south/i, 'CA'],
  [/miss\s*dig/i, 'MI'],
  [/ohio\s*811|\bOUPS\b|ohio utilities protection/i, 'OH'],
  [/\bJULIE\b|illinois1call/i, 'IL'],
  [/diggers\s*hotline/i, 'WI'],
  [/gopher\s*state\s*one\s*call|\bGSOC\b/i, 'MN'],
  [/blue\s*stakes/i, 'UT'],
  [/arizona\s*811/i, 'AZ'],
  [/colorado\s*811/i, 'CO'],
  [/indiana\s*811/i, 'IN'],
  [/tenn(?:essee)?\s*811/i, 'TN'],
  [/kentucky\s*811/i, 'KY'],
  [/\bVA\s*811\b|virginia\s*811/i, 'VA'],
  [/\bPA\s*(?:one\s*call|811)\b|pennsylvania one call/i, 'PA'],
  [/udig\s*ny|811\s*nyc|new\s*york\s*811/i, 'NY'],
  [/okie\s*811/i, 'OK'],
  [/arkansas\s*(?:one\s*call|811)|arkonecall/i, 'AR'],
  [/missouri\s*one\s*call/i, 'MO'],
  [/iowa\s*one\s*call/i, 'IA'],
  [/kansas\s*811/i, 'KS'],
  [/nebraska\s*811/i, 'NE'],
  [/\bSC\s*811\b/i, 'SC'],
  [/\bNM\s*811\b|new\s*mexico\s*811/i, 'NM'],
  [/alabama\s*811/i, 'AL'],
  [/\bMS\s*811\b|mississippi\s*811/i, 'MS'],
  [/louisiana\s*(?:one\s*call|811)/i, 'LA'],
  [/montana\s*811/i, 'MT'],
  [/\bWV\s*811\b/i, 'WV'],
  [/washington\s*811/i, 'WA'],
  [/dig\s*safely\s*oregon|oregon\s*utility\s*notification/i, 'OR'],
  [/alaska\s*digline|\bAK\s*811\b/i, 'AK'],
  [/north\s*dakota\s*one\s*call|\bND\s*one\s*call/i, 'ND'],
  [/south\s*dakota\s*(?:one\s*call|811)/i, 'SD'],
  [/new\s*jersey\s*one\s*call|nj1-call/i, 'NJ'],
];
const has = (code) => Object.hasOwn(STATES, code);


export function parseTicket(text) {
  const out = {};
  if (!text || !text.trim()) return out;
  const t = text.replace(/\r/g, '');

  const num = field(t, ['ticket\\s*(?:number|no\\.?|num|#)', 'request\\s*(?:number|no\\.?|#)', 'locate\\s*request', 'ticket']);
  if (num) {
    const m = /([A-Z]{0,4}\d[\d\-]{4,}[A-Z0-9\-]*)/i.exec(num);
    if (m) out.ticketNumber = m[1];
  }

  // 1) "City, ST 12345" in an address is the most specific clue.
  const zip = /,\s*([A-Z]{2})\s+\d{5}(?:-\d{4})?\b/.exec(t);
  if (zip && has(zip[1])) out.state = zip[1];
  // 2) a center name that belongs to one state.
  if (!out.state) for (const [re, code] of CENTER_HINTS) if (re.test(t)) { out.state = code; break; }
  // 3) USA North serves California and Nevada.
  if (!out.state && /usa\s*north/i.test(t)) out.state = /nevada|,\s*NV\b/i.test(t) ? 'NV' : 'CA';
  if (!out.state) {
    const st = field(t, ['state']);
    if (st) {
      const v = st.trim().toLowerCase();
      if (Object.hasOwn(STATE_NAMES, v)) out.state = STATE_NAMES[v];
      else if (has(v.slice(0, 2).toUpperCase()) && /^[a-z]{2}\b/.test(v)) out.state = v.slice(0, 2).toUpperCase();
    }
  }

  const notified = field(t, ['(?:date\\s*(?:and|&)\\s*time\\s*)?(?:taken|received|created|transmitted|submitted)(?:\\s*(?:date|on|at))?', 'notice\\s*date', 'call\\s*date', 'original\\s*call\\s*date', 'request\\s*date']);
  if (notified) out.notifiedAt = parseLooseDate(notified) || undefined;
  const start = field(t, ['legal\\s*(?:dig|start)\\s*(?:date|time)?', 'work\\s*to\\s*begin', 'start\\s*date', 'dig\\s*date', 'begin\\s*date', 'work\\s*date']);
  if (start) out.printedStart = parseLooseDate(start) || undefined;
  const exp = field(t, ['expir(?:ation|es)\\s*(?:date)?', 'expire\\s*date', 'valid\\s*(?:until|through)', 'good\\s*(?:until|through)']);
  if (exp) out.printedExpires = parseLooseDate(exp) || undefined;

  const addr = field(t, ['(?:dig\\s*site\\s*|work\\s*site\\s*|excavation\\s*)?address', 'street', 'location\\s*of\\s*work']);
  if (addr) out.address = addr.slice(0, 160);
  const city = field(t, ['city', 'place', 'town']);
  if (city && out.address && !out.address.toLowerCase().includes(city.toLowerCase())) out.address += `, ${city.slice(0, 60)}`;

  // Member/operator lists: lines like "ATT01  AT&T DISTRIBUTION" after a "members"/"utilities" header.
  const block = /(?:members?\s*notified|utilities\s*notified|operators?\s*notified|members?|districts?\s*notified)\s*:?\s*\n((?:[^\n]+\n?){1,40})/i.exec(t);
  if (block) {
    const names = [];
    for (const line of block[1].split('\n')) {
      const l = line.trim();
      if (!l) break;
      if (/:/.test(l) && !/^[A-Z0-9]{2,10}\s*:/.test(l)) break;
      const name = l.replace(/^[-*•]\s*/, '').replace(/\s{2,}/g, ' - ').slice(0, 80);
      if (name) names.push(name);
    }
    if (names.length) out.responses = names.map((name) => ({ name, status: 'pending' }));
  }
  return out;
}
