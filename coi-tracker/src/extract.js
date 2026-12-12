// Pull certificate fields out of a PDF using its text layer and form-field values.
// Works on typical liability certificates (ACORD 25 style layout). The user always reviews.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseDate, parseMoney } from '../web/js/compliance.js';

// MM/DD/YYYY or MM-DD-YYYY with one separator, not glued to other characters (so policy numbers
// like CGL-03-11-22 are not read as dates).
const DATE_RE = /(?<![\w\/-])(\d{1,2})([\/-])(\d{1,2})\2(\d{2,4})(?![\w\/-])/g;
const MONEY_RE = /\$?\s*(\d{1,3}(?:,\d{3})+|\d{4,})(?!\/)/g;

/** Read positioned text items (text layer + filled form fields) from page 1 (and 2 if present). */
export async function pdfItems(buf) {
  const doc = await getDocument({ data: new Uint8Array(buf), verbosity: 0, isEvalSupported: false, useSystemFonts: false }).promise;
  const items = [];
  const pages = Math.min(doc.numPages, 2);
  let offset = 0;
  let formFields = 0;
  for (let p = 1; p <= pages; p++) {
    const page = await doc.getPage(p);
    const h = page.view[3];
    const tc = await page.getTextContent();
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      items.push({ s: it.str.trim(), x: it.transform[4], y: it.transform[5] - offset });
    }
    const ann = await page.getAnnotations();
    for (const a of ann) {
      if (a.subtype !== 'Widget' || !a.rect) continue;
      let v = a.fieldValue;
      if (a.checkBox) v = a.fieldValue && a.fieldValue !== 'Off' ? 'Y' : '';
      if (Array.isArray(v)) v = v.join(' ');
      if (v == null || !String(v).trim()) continue;
      formFields++;
      const [x1, y1, , y2] = a.rect;
      items.push({ s: String(v).trim(), x: x1, y: y1 + (y2 - y1) * 0.2 - offset, form: true });
    }
    offset += h;
  }
  await doc.destroy();
  return { items, formFields };
}

/** Group items into lines (top to bottom), each sorted left to right. */
export function toLines(items, tol = 3) {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const it of sorted) {
    const line = lines.find(l => Math.abs(l.y - it.y) <= tol);
    if (line) line.items.push(it);
    else lines.push({ y: it.y, items: [it] });
  }
  lines.sort((a, b) => b.y - a.y);
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    l.text = l.items.map(i => i.s).join(' ');
  }
  return lines;
}

const SECTIONS = [
  // Only the box heading ends the coverage table, not the WC row's "describe under DESCRIPTION OF
  // OPERATIONS below" note.
  ['end', /^DESCRIPTION OF OPERATIONS/],
  ['gl', /GENERAL LIABILITY|COMMERCIAL GENERAL/],
  ['auto', /AUTOMOBILE LIABILITY|AUTO LIABILITY/],
  ['umb', /UMBRELLA|EXCESS LIAB/],
  ['wc', /WORKERS.? ?COMP/],
  // Coverage rows we don't track (the ACORD 25 "OTHER" slot and similar). They must close the
  // previous section so their dates and limits can't land in it. Matched at the start of the row
  // (after an optional insurer letter) so "OTHER:" checkboxes inside the GL row don't trigger it.
  ['other', /^(?:[A-Z]\s+)?(?:X\s+)?(PROFESSIONAL|POLLUTION|INLAND MARINE|CONTRACTOR'?S? EQUIP|ERRORS (?:AND|&) OMISSIONS|E ?& ?O\b|CYBER|BUILDER'?S'? RISK|PROPERTY|CRIME|LIQUOR|EMPLOYMENT PRACTICES|DIRECTORS)/],
];
const LIMITS = {
  gl: [['gl_occ', /EACH OCCURRENCE/], ['gl_agg', /GENERAL AGGREGATE|GEN'?L AGGREGATE(?! LIMIT)/]],
  auto: [['auto_csl', /COMBINED SINGLE LIMIT|COMBINED SINGLE/]],
  umb: [['umb_occ', /EACH OCCURRENCE/]],
  wc: [['wc_el', /E\.?\s?L\.?\s*EACH ACCIDENT/]],
};

// Short forms like "$1M", "$1.5 MIL", "$500K" are only accepted with a $ sign, so stray numbers
// with a letter after them aren't mistaken for limits.
const SHORT_MONEY_RE = /\$\s*(\d+(?:\.\d+)?)\s*(MM|MIL|MILLION|M|K)\b/gi;
function lastMoney(text) {
  let m, last = null, lastIdx = -1;
  MONEY_RE.lastIndex = 0;
  while ((m = MONEY_RE.exec(text))) { last = parseMoney(m[1]); lastIdx = m.index; }
  SHORT_MONEY_RE.lastIndex = 0;
  while ((m = SHORT_MONEY_RE.exec(text))) {
    if (m.index < lastIdx) continue;
    const mult = /^k$/i.test(m[2]) ? 1e3 : 1e6;
    last = Math.round(parseFloat(m[1]) * mult); lastIdx = m.index;
  }
  return last;
}

function datesIn(text) {
  const out = [];
  let m;
  DATE_RE.lastIndex = 0;
  while ((m = DATE_RE.exec(text))) {
    const d = parseDate(m[0]);
    if (d) out.push(d);
  }
  return out;
}

// Name in a labelled box: the first line(s) below the label, items near the label's x.
function boxValue(lines, labelRe, maxDrop = 30) {
  for (let i = 0; i < lines.length; i++) {
    const lab = lines[i].items.find(it => labelRe.test(it.s.toUpperCase()));
    if (!lab) continue;
    // value on the same line, right after the label (form-style "INSURED: Foo")
    const after = lines[i].items.find(it => it !== lab && it.x > lab.x && it.x - lab.x < 160 && !/[A-Z]{3,}.*:/.test(it.s) && it.form);
    if (after) return after.s;
    for (let j = i + 1; j < lines.length && lines[i].y - lines[j].y <= maxDrop; j++) {
      const near = lines[j].items.find(it => Math.abs(it.x - lab.x) < 25);
      if (near && !/^(INSURER|INSURED|PRODUCER|CONTACT|PHONE|E-MAIL|ADDRESS)/i.test(near.s)) return near.s;
    }
  }
  return null;
}

/** Turn positioned items into certificate fields. Pure; unit-tested. */
export function fieldsFromItems(items) {
  const lines = toLines(items);
  const f = {};
  // Column positions for ADDL INSD / SUBR WVD.
  let addlX = null, subrX = null;
  for (const l of lines) for (const it of l.items) {
    const s = it.s.toUpperCase();
    if (addlX == null && /^ADDL\b/.test(s)) addlX = it.x;
    if (subrX == null && /^SUBR\b/.test(s)) subrX = it.x;
  }
  const isYes = s => /^(Y|YES|X)$/i.test(s);

  let section = null, pending = null;
  for (const line of lines) {
    const T = line.text.toUpperCase();
    if (section !== 'end') for (const [name, re] of SECTIONS) if (re.test(T)) { section = name; pending = null; break; }
    if (!section || section === 'end' || section === 'other') continue;

    if (!f[section + '_exp']) {
      const ds = datesIn(line.text);
      if (ds.length >= 2) { f[section + '_eff'] = ds[0]; f[section + '_exp'] = ds[1]; }
    }
    if (section === 'gl' || section === 'wc') {
      for (const it of line.items) {
        if (!isYes(it.s)) continue;
        if (section === 'gl' && addlX != null && Math.abs(it.x - addlX) < 14 && f.gl_addl == null) f.gl_addl = true;
        if (subrX != null && Math.abs(it.x - subrX) < 14 && f[section + '_subr'] == null) f[section + '_subr'] = true;
      }
    }
    // A pending label (amount not on its own line) may only take an amount from the very next
    // line, positioned under/right of the label. Anything else is dropped rather than guessed.
    if (pending) {
      const p = pending; pending = null;
      const otherLabel = line.items.some(i => Math.abs(i.x - p.x) <= 20 && /[A-Za-z]{3,}/.test(i.s));
      if (p.y - line.y <= 16 && !otherLabel) {
        const it = line.items.find(i => i.x >= p.x - 20 && i.x <= p.x + 160 && lastMoney(i.s) != null);
        if (it && f[p.key] == null) f[p.key] = lastMoney(it.s);
      }
    }
    for (const [key, re] of LIMITS[section] || []) {
      const m = re.exec(T);
      if (!m || f[key] != null) continue;
      const amt = lastMoney(line.text.slice(m.index + m[0].length));
      if (amt != null) { f[key] = amt; continue; }
      // find the label item's x to anchor the next-line lookup
      const words = m[0].split(/\s+/)[0];
      const labelItem = line.items.find(i => i.s.toUpperCase().includes(words)) || line.items[line.items.length - 1];
      pending = { key, x: labelItem.x, y: line.y };
    }
  }

  f.insured = boxValue(lines, /^INSURED\b/);
  f.producer = boxValue(lines, /^PRODUCER\b/);
  f.holder = boxValue(lines, /^CERTIFICATE HOLDER\b/);
  for (let i = 0; i < lines.length && !f.issued; i++) {
    if (/DATE \(MM\/DD\/YYYY\)/i.test(lines[i].text)) {
      const ds = datesIn(lines[i].text).concat(lines[i + 1] ? datesIn(lines[i + 1].text) : []);
      if (ds.length) f.issued = ds[0];
    }
  }
  // Boxes that were looked for but not found stay explicit so the UI can flag them.
  if (f.gl_addl == null) f.gl_addl = false;
  if (f.gl_subr == null) f.gl_subr = false;
  if (f.wc_subr == null && f.wc_exp) f.wc_subr = false;
  for (const k of Object.keys(f)) if (f[k] == null) delete f[k];
  return f;
}

const CORE = ['insured', 'gl_exp', 'gl_occ', 'gl_agg'];

/** Extract fields from a PDF buffer. Returns { fields, method, found, missingCore, textChars }. */
/** Reject if the promise doesn't settle in time (a pathological PDF must not tie up a request). */
export function withTimeout(promise, ms) {
  let timer;
  const t = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('timeout')), ms); });
  return Promise.race([promise, t]).finally(() => clearTimeout(timer));
}
export const EXTRACT_TIMEOUT_MS = Number(process.env.EXTRACT_TIMEOUT_MS || 15000);
export async function extractPdf(buf) {
  let items, formFields;
  try {
    ({ items, formFields } = await withTimeout(pdfItems(buf), EXTRACT_TIMEOUT_MS));
  } catch (e) {
    return { fields: {}, method: 'none', found: 0, missingCore: CORE, textChars: 0, error: 'Could not read this PDF.' };
  }
  const fields = fieldsFromItems(items);
  const found = Object.keys(fields).filter(k => !['gl_addl', 'gl_subr', 'wc_subr'].includes(k) || fields[k] === true).length;
  const textChars = items.reduce((n, i) => n + i.s.length, 0);
  return {
    fields, method: formFields ? 'form' : 'text', found, textChars,
    missingCore: CORE.filter(k => fields[k] == null),
  };
}
