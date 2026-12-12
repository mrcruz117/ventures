// Small RFC 4180-ish CSV parser and vendor import mapping.
import { FIELD_LABELS, parseDate, parseMoney } from '../web/js/compliance.js';

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = String(text).replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const HEADER = {
  name: ['vendor', 'name', 'vendorname', 'company', 'companyname', 'subcontractor', 'sub', 'insured', 'insuredname', 'insuredvendorname'],
  contact: ['contact', 'contactname', 'contactperson'],
  email: ['email', 'contactemail', 'emailaddress', 'email address'],
  trade: ['trade', 'type', 'scope'],
  notes: ['notes', 'note', 'comments'],
  lang: ['language', 'lang', 'idioma'],
};
const FIELD_ALIASES = {
  gl_exp: ['glexpiration', 'glexp', 'generalliabilityexpiration', 'expiration', 'expirationdate', 'coiexpiration', 'policyexpiration', 'expires'],
  gl_occ: ['gleachoccurrence', 'glperoccurrence', 'eachoccurrence'],
  gl_agg: ['glaggregate', 'glgeneralaggregate', 'generalaggregate', 'aggregate'],
  gl_addl: ['additionalinsured', 'addlinsd', 'ai'],
  gl_subr: ['waiverofsubrogation', 'subrwvd', 'waiver'],
  auto_exp: ['autoexpiration', 'autoexp'],
  auto_csl: ['autocsl', 'autocombinedsinglelimit', 'autolimit'],
  umb_exp: ['umbrellaexpiration', 'umbexp'],
  umb_occ: ['umbrellaeachoccurrence', 'umbrellalimit', 'umbrella'],
  wc_exp: ['wcexpiration', 'workerscompexpiration', 'wcexp'],
  wc_el: ['wceleachaccident', 'wcel', 'employersliability'],
};
const KIND = k => /_exp$|_eff$|^issued$/.test(k) ? 'date' : /_addl$|_subr$/.test(k) ? 'bool' : /^(insured|producer|holder)$/.test(k) ? 'text' : 'money';

/** Map header names to { vendor: {col: key}, fields: {col: key} }. */
export function mapHeader(header) {
  const vendor = {}, fields = {};
  header.forEach((h, i) => {
    const n = norm(h);
    for (const [k, names] of Object.entries(HEADER)) if (names.map(norm).includes(n) && !Object.values(vendor).includes(k)) { vendor[i] = k; return; }
    for (const [k, label] of Object.entries(FIELD_LABELS)) if (norm(label) === n || norm(k) === n) { fields[i] = k; return; }
    for (const [k, names] of Object.entries(FIELD_ALIASES)) if (names.includes(n) && !Object.values(fields).includes(k)) { fields[i] = k; return; }
  });
  return { vendor, fields };
}

/** Returns { vendors: [{name, contact, email, trade, notes, fields|null}], errors: [msg] } */
export function vendorsFromCsv(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { vendors: [], errors: ['The file needs a header row and at least one vendor.'] };
  const map = mapHeader(rows[0]);
  if (!Object.values(map.vendor).includes('name')) return { vendors: [], errors: ['Could not find a vendor name column. Name a column "Vendor".'] };
  const vendors = [], errors = [];
  rows.slice(1).forEach((r, idx) => {
    const v = { name: '', contact: '', email: '', trade: '', notes: '', lang: '' };
    for (const [i, k] of Object.entries(map.vendor)) v[k] = String(r[i] ?? '').trim();
    v.lang = /^(es|spa|spanish|espa(n|ñ)ol)$/i.test(v.lang) ? 'es' : 'en';
    if (!v.name) { errors.push(`Row ${idx + 2}: no vendor name, skipped.`); return; }
    const f = {};
    for (const [i, k] of Object.entries(map.fields)) {
      const raw = String(r[i] ?? '').trim().replace(/^'/, '');
      if (!raw) continue;
      const kind = KIND(k);
      if (kind === 'date') { const d = parseDate(raw); if (d) f[k] = d; else errors.push(`Row ${idx + 2}: "${raw}" is not a date (${FIELD_LABELS[k]}).`); }
      else if (kind === 'bool') f[k] = /^(y|yes|true|x|1)$/i.test(raw);
      else if (kind === 'money') { const m = parseMoney(raw); if (m != null) f[k] = m; }
      else f[k] = raw.slice(0, 200);
    }
    v.fields = Object.keys(f).some(k => KIND(k) !== 'bool' || f[k]) ? f : null;
    vendors.push(v);
  });
  return { vendors, errors };
}
