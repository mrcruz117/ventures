export const BRAND = 'TempLog';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Tagged template: interpolations are escaped unless wrapped with raw().
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s));
export function html(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => {
    if (Array.isArray(v)) out += v.map((x) => (x instanceof Raw ? x.s : esc(x))).join('');
    else if (v instanceof Raw) out += v.s;
    else if (v === false || v == null) out += '';
    else out += esc(v);
    out += strings[i + 1];
  });
  return raw(out);
}

export function page({ title, description = '', body, nav = true, canonical = '', bodyClass = '', head = '', lang = 'en' }) {
  return `<!doctype html>
<html lang="${lang === 'es' ? 'es' : 'en'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">` : ''}
${canonical ? `<link rel="canonical" href="${esc(canonical)}"><meta property="og:url" content="${esc(canonical)}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="${BRAND}"><meta property="og:title" content="${esc(title)}">
${description ? `<meta property="og:description" content="${esc(description)}">` : ''}<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0f766e">
<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.svg" type="image/svg+xml"><meta name="apple-mobile-web-app-capable" content="yes">
<link rel="stylesheet" href="/style.css">
${head}
</head><body class="${esc(bodyClass)}">
${nav ? `<header class="top no-print"><a class="brand" href="/">${BRAND}</a><nav><a href="/free-logs">Free logs</a><a href="/guides">Guides</a><a href="/app">Log in</a></nav></header>` : ''}
<main>${body}</main>
${nav ? `<footer class="no-print"><p>${BRAND} is a record-keeping tool, not legal or food-safety advice. Limits shown come from the FDA Food Code 2022; your state or local health department may differ.</p><p><a href="/free-logs">Free printable logs</a> · <a href="/guides">Reference guides</a> · <a href="/#pricing">Pricing</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></p></footer>` : ''}
</body></html>`;
}

export const statusBadge = (s, T = (x) => x) => raw(`<span class="badge ${esc(s)}">${esc(T({ ok: 'OK', warn: 'CHECK', fail: 'OUT OF RANGE', done: 'DONE', in_progress: 'COOLING' }[s] || s))}</span>`);
