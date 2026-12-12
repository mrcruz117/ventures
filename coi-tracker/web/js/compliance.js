// Shared by the server and the browser. Pure functions, no dependencies.

export const DEFAULT_REQUIREMENTS = {
  gl_occ: 1000000,      // general liability, each occurrence
  gl_agg: 2000000,      // general liability, general aggregate
  auto_csl: 1000000,    // auto liability, combined single limit (0 = not required)
  umb_occ: 0,           // umbrella / excess each occurrence (0 = not required)
  wc_el: 500000,        // workers comp employer's liability each accident (0 = not required)
  require_addl: true,   // certificate holder shown as additional insured on GL
  require_subr: false,  // waiver of subrogation shown on GL
  expiring_days: 30,    // warn this many days before a policy expires
};

export const LINES = [
  { key: 'gl', label: 'General liability', limits: [['gl_occ', 'each occurrence'], ['gl_agg', 'general aggregate']] },
  { key: 'auto', label: 'Auto liability', limits: [['auto_csl', 'combined single limit']] },
  { key: 'umb', label: 'Umbrella / excess', limits: [['umb_occ', 'each occurrence']] },
  { key: 'wc', label: "Workers' comp / employer's liability", limits: [['wc_el', 'E.L. each accident']] },
];

export const FIELD_LABELS = {
  insured: 'Insured (vendor) name', producer: 'Producer (agent/broker)', holder: 'Certificate holder',
  issued: 'Certificate date', gl_eff: 'GL effective', gl_exp: 'GL expiration', gl_occ: 'GL each occurrence',
  gl_agg: 'GL general aggregate', gl_addl: 'GL additional insured (ADDL INSD)', gl_subr: 'GL waiver of subrogation (SUBR WVD)',
  auto_exp: 'Auto expiration', auto_csl: 'Auto combined single limit', umb_exp: 'Umbrella expiration',
  umb_occ: 'Umbrella each occurrence', wc_exp: 'WC expiration', wc_el: 'WC E.L. each accident', wc_subr: 'WC waiver of subrogation',
};

export function money(n) {
  if (n == null || n === '' || isNaN(n)) return '—';
  return '$' + Number(n).toLocaleString('en-US');
}

export function parseMoney(s) {
  if (s == null) return null;
  if (typeof s === 'number') return s;
  const t = String(s).trim().toUpperCase().replace(/[$\s]/g, '');
  if (!t) return null;
  const m = t.match(/^([\d,.]+)([KM])?$/);
  if (!m) return null;
  let n = parseFloat(m[1].replace(/,/g, ''));
  if (isNaN(n)) return null;
  if (m[2] === 'K') n *= 1e3;
  if (m[2] === 'M') n *= 1e6;
  return Math.round(n);
}

// Accepts ISO yyyy-mm-dd or US mm/dd/yyyy (also 2-digit years). Returns ISO or null.
export function parseDate(s) {
  if (!s) return null;
  s = String(s).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
  if (m) {
    let y = +m[3];
    if (y < 100) y += 2000;
    return valid(y, +m[1], +m[2]);
  }
  return null;
}
function valid(y, mo, d) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1) return null;
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${m}/${d}/${y}`;
}

// A line is "required" if any of its limits is required (> 0). GL is always required.
export function requiredLines(req) {
  return LINES.filter(l => l.key === 'gl' || l.limits.some(([k]) => Number(req[k]) > 0));
}

/**
 * Compare one certificate's fields with the account's requirements.
 * Returns { status, issues: [{level, line, msg}], nextExpiry }.
 * status: 'missing' | 'expired' | 'noncompliant' | 'expiring' | 'ok'
 * level: 'expired' | 'deficient' | 'expiring' | 'note'
 */
// Vendor-facing messages in English and Spanish. The dashboard uses English; emails and the vendor
// upload page use the vendor's language. Spanish pending native-speaker review (NEEDS-YOU).
export const LINE_LABELS = {
  es: {
    gl: 'Responsabilidad civil general', auto: 'Responsabilidad civil de automóviles',
    umb: 'Póliza paraguas / de exceso', wc: 'Compensación laboral / responsabilidad patronal',
    gl_occ: 'por ocurrencia', gl_agg: 'agregado general', auto_csl: 'límite único combinado',
    umb_occ: 'por ocurrencia', wc_el: 'responsabilidad patronal por accidente (E.L. each accident)',
  },
};
const fmtDays = (n, lang) => lang === 'es' ? `${n} día${n === 1 ? '' : 's'}` : `${n} day${n === 1 ? '' : 's'}`;
const MSG = {
  en: {
    none: () => 'No certificate on file.',
    notShown: l => `${l} is not shown on the certificate.`,
    noAmount: (l, n, need) => `${l} ${n}: no amount shown (need ${need}).`,
    short: (l, n, have, need) => `${l} ${n} is ${have}; you require ${need}.`,
    noExp: l => `${l}: no expiration date shown.`,
    expired: (l, d) => `${l} expired ${d}.`,
    expiring: (l, d, n) => `${l} expires ${d} (${fmtDays(n, 'en')}).`,
    noAddl: () => 'Certificate does not show you as additional insured on general liability (ADDL INSD).',
    addlOnFile: () => 'Additional insured endorsement on file. Read it to confirm it covers your work (including completed operations if your contract requires).',
    addlNote: () => 'ADDL INSD is marked. The certificate itself does not grant coverage; ask for the additional insured endorsement.',
    noSubr: () => 'Certificate does not show a waiver of subrogation on general liability (SUBR WVD).',
    subrNote: () => 'SUBR WVD is marked. Ask for the waiver of subrogation endorsement.',
    stale: d => `Certificate was issued ${d}, over a year ago. Policies have likely renewed since; ask for a current certificate.`,
    future: (l, d) => `${l} policy doesn't start until ${d}. Make sure the current policy covers work before then.`,
  },
  es: {
    none: () => 'No tenemos un certificado de seguro registrado.',
    notShown: l => `${l} no aparece en el certificado.`,
    noAmount: (l, n, need) => `${l}, ${n}: no aparece el monto (se requiere ${need}).`,
    short: (l, n, have, need) => `${l}, ${n}: ${have}; se requiere ${need}.`,
    noExp: l => `${l}: no aparece la fecha de vencimiento.`,
    expired: (l, d) => `${l} venció el ${d}.`,
    expiring: (l, d, n) => `${l} vence el ${d} (${fmtDays(n, 'es')}).`,
    noAddl: () => 'El certificado no nos muestra como asegurado adicional en la responsabilidad civil general (ADDL INSD).',
    addlOnFile: () => 'Tenemos el endoso de asegurado adicional.',
    addlNote: () => 'ADDL INSD está marcado. Por favor envíe también el endoso de asegurado adicional.',
    noSubr: () => 'El certificado no muestra una renuncia de subrogación en la responsabilidad civil general (SUBR WVD).',
    subrNote: () => 'SUBR WVD está marcado. Por favor envíe también el endoso de renuncia de subrogación.',
    stale: d => `El certificado se emitió el ${d}, hace más de un año. Por favor envíe un certificado actualizado.`,
    future: (l, d) => `La póliza de ${l} empieza el ${d}. Necesitamos la póliza vigente hasta esa fecha.`,
  },
};

/**
 * Compare one certificate's fields with the account's requirements.
 * Returns { status, issues: [{level, line, msg}], nextExpiry }.
 * status: 'missing' | 'expired' | 'noncompliant' | 'expiring' | 'ok'
 * level: 'expired' | 'deficient' | 'expiring' | 'note'
 * lang: 'en' (default) or 'es' for vendor-facing text.
 */
export function evaluate(fields, reqIn, todayIso, docs = {}, lang = 'en') {
  const M = MSG[lang] || MSG.en;
  const L = LINE_LABELS[lang] || {};
  const req = { ...DEFAULT_REQUIREMENTS, ...(reqIn || {}) };
  const today = todayIso || new Date().toISOString().slice(0, 10);
  if (!fields) return { status: 'missing', issues: [{ level: 'deficient', line: null, msg: M.none() }], nextExpiry: null };
  const issues = [];
  let nextExpiry = null;
  const warnDays = Number(req.expiring_days) || 0;

  for (const line of requiredLines(req)) {
    const label = L[line.key] || line.label;
    const exp = parseDate(fields[line.key + '_exp']);
    const anyLimit = line.limits.some(([k]) => fields[k] != null && fields[k] !== '');
    if (!exp && !anyLimit) {
      issues.push({ level: 'deficient', line: line.key, msg: M.notShown(label) });
      continue;
    }
    for (const [k, name] of line.limits) {
      const need = Number(req[k]) || 0;
      if (!need) continue;
      const have = parseMoney(fields[k]);
      if (have == null) issues.push({ level: 'deficient', line: line.key, msg: M.noAmount(label, L[k] || name, money(need)) });
      else if (have < need) issues.push({ level: 'deficient', line: line.key, msg: M.short(label, L[k] || name, money(have), money(need)) });
    }
    if (!exp) {
      issues.push({ level: 'deficient', line: line.key, msg: M.noExp(label) });
    } else {
      if (!nextExpiry || exp < nextExpiry) nextExpiry = exp;
      const left = daysBetween(today, exp);
      if (left < 0) issues.push({ level: 'expired', line: line.key, msg: M.expired(label, fmtDate(exp)) });
      else if (left <= warnDays) issues.push({ level: 'expiring', line: line.key, msg: M.expiring(label, fmtDate(exp), left) });
    }
  }

  if (req.require_addl) {
    if (fields.gl_addl !== true) issues.push({ level: 'deficient', line: 'gl', msg: M.noAddl() });
    else if (docs.ai) issues.push({ level: 'note', line: 'gl', msg: M.addlOnFile() });
    else issues.push({ level: 'note', line: 'gl', msg: M.addlNote() });
  }
  if (req.require_subr && fields.gl_subr !== true) {
    issues.push({ level: 'deficient', line: 'gl', msg: M.noSubr() });
  } else if (req.require_subr && !docs.wos) {
    issues.push({ level: 'note', line: 'gl', msg: M.subrNote() });
  }

  const issued = parseDate(fields.issued);
  if (issued && daysBetween(issued, today) > 365) issues.push({ level: 'note', line: null, msg: M.stale(fmtDate(issued)) });
  for (const line of requiredLines(req)) {
    const eff = parseDate(fields[line.key + '_eff']);
    if (eff && eff > today) issues.push({ level: 'expiring', line: line.key, msg: M.future(L[line.key] || line.label, fmtDate(eff)) });
  }

  const has = lvl => issues.some(i => i.level === lvl);
  const status = has('expired') ? 'expired' : has('deficient') ? 'noncompliant' : has('expiring') ? 'expiring' : 'ok';
  return { status, issues, nextExpiry };
}

export const STATUS_LABEL = {
  ok: 'Compliant', expiring: 'Expiring soon', expired: 'Expired', noncompliant: 'Non-compliant', missing: 'No certificate',
};
