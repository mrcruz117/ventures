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
    const re = new RegExp(`(?:^|\\n|\\s{2,}|\\|)\\s*${label}\\s*[:#.\\-]*\\s*([^\\n|]+)`, 'i');
    const m = re.exec(text);
    if (m && m[1].trim()) return m[1].trim();
  }
  return null;
}

const STATE_NAMES = Object.fromEntries(Object.values(STATES).map((s) => [s.name.toLowerCase(), s.code]));
const CENTER_HINTS = [
  [/texas\s*811|lone\s*star\s*811/i, 'TX'],
  [/sunshine\s*811|sunshine state one.call/i, 'FL'],
  [/georgia\s*811|\bGA811\b/i, 'GA'],
  [/\bNC\s*811\b|north carolina one.call/i, 'NC'],
  [/usa\s*north|digalert|usa\s*south/i, 'CA'],
];

export function parseTicket(text) {
  const out = {};
  if (!text || !text.trim()) return out;
  const t = text.replace(/\r/g, '');

  const num = field(t, ['ticket\\s*(?:number|no\\.?|num|#)', 'request\\s*(?:number|no\\.?|#)', 'locate\\s*request', 'ticket']);
  if (num) {
    const m = /([A-Z]{0,4}\d[\d\-]{4,}[A-Z0-9\-]*)/i.exec(num);
    if (m) out.ticketNumber = m[1];
  }

  for (const [re, code] of CENTER_HINTS) if (re.test(t)) { out.state = code; break; }
  if (!out.state) {
    const st = field(t, ['state']);
    if (st) {
      const v = st.trim().toLowerCase();
      if (STATE_NAMES[v]) out.state = STATE_NAMES[v];
      else if (STATES[v.slice(0, 2).toUpperCase()] && /^[a-z]{2}\b/.test(v)) out.state = v.slice(0, 2).toUpperCase();
    }
  }

  const notified = field(t, ['(?:date\\s*(?:and|&)\\s*time\\s*)?(?:taken|received|created|transmitted|submitted)(?:\\s*(?:date|on|at))?', 'notice\\s*date', 'call\\s*date', 'original\\s*call\\s*date']);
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
