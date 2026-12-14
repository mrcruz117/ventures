#!/usr/bin/env node
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = path.join(__dirname, '..');
const REPO = path.join(HERE, '..');
const pick = (...c) => c.find((p) => p && fs.existsSync(p));
const APP = pick(process.env.DECKWRIGHT_APP, path.join(REPO, 'app'), '/mnt/project-files/deckwright/app');
const SITE = pick(process.env.DECKWRIGHT_SITE, path.join(REPO, 'site'), '/mnt/project-files/deckwright-site');
const OUT = process.env.PUBLIC_DIR || path.join(HERE, 'public');
if (!APP || !SITE) { console.error('app or site source not found'); process.exit(1); }
if (!fs.existsSync(path.join(APP, '../sheds/app'))) { console.error('sheds app not found next to', APP); process.exit(1); }
console.log('app:', APP, '\nsite:', SITE);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dw-site-'));
for (const f of ['build.js', 'site.json']) fs.copyFileSync(path.join(SITE, f), path.join(tmp, f));
for (const d of ['data', 'assets']) fs.cpSync(path.join(SITE, d), path.join(tmp, d), { recursive: true });
execFileSync(process.execPath, [path.join(tmp, 'build.js')], { cwd: tmp, stdio: 'inherit', env: { ...process.env, DECKWRIGHT_APP: APP.endsWith('/') ? APP : APP + '/' } });

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(tmp, 'dist'), OUT, { recursive: true });
fs.rmSync(tmp, { recursive: true, force: true });

function patch(file, edits) {
  const p = path.join(OUT, file);
  let s = fs.readFileSync(p, 'utf8');
  for (const [from, to, optional] of edits) {
    const hit = from instanceof RegExp ? from.test(s) : s.includes(from);
    if (!hit) { if (optional) continue; console.error(`${file}: anchor not found: ${from}`); process.exit(1); }
    s = s.replace(from, to);
  }
  fs.writeFileSync(p, s);
}
const FAIL = "if (!res.ok) { $('#coerr').textContent = 'Payment did not go through. Nothing was charged.'; return; }";
const FAIL_TO = "if (res.redirect) { $('#paynow').disabled = true; location.href = res.redirect; return; } if (!res.ok) { $('#coerr').textContent = res.error || 'Payment did not go through. Nothing was charged.'; return; }";

patch('app/index.html', [
  [/(<script src="(?:prefill|engine)\.js"><\/script>)/, '<script src="shop.js"></script>\n$1'],
  ['const Payments = {', 'const Payments = window.DeckwrightPayments || {'],
  ["Payments.checkout({ amount: 7900, currency: 'usd', email, design: designKey() })", "Payments.checkout({ kind: 'deck', amount: 7900, currency: 'usd', email, name, addr, design: designKey(), S })"],
  [FAIL, FAIL_TO],
  ['function order() {', 'function order() { if (window.DeckwrightPayments) return null;'],
  ['preview: !o,', 'preview: !o && !window.__dwPaid,'],
  ['<footer>Prototype. ', '<footer>', true],
]);
patch('app/sheds.html', [
  ['<script src="shed-engine.js"></script>', '<script src="shop.js"></script>\n<script src="shed-engine.js"></script>'],
  ['<footer>Prototype. ', '<footer>', true],
]);
patch('app/sheds-app.js', [
  ["const Payments = { mode: 'test',", "const Payments = window.DeckwrightPayments || { mode: 'test',"],
  ['const res = await Payments.checkout();', "const res = await Payments.checkout({ kind: 'shed', email, name, addr, S });"],
  [FAIL, FAIL_TO],
  ['function order() {', 'function order() { if (window.DeckwrightPayments) return null;'],
  ['preview: !o,', 'preview: !o && !window.__dwPaid,'],
]);
fs.copyFileSync(path.join(HERE, 'client/shop.js'), path.join(OUT, 'app/shop.js'));
for (const f of ['irc.json', 'engine.js', 'sheets.js', 'pdffont.js', 'shed-irc.json', 'shed-engine.js', 'shed-core.js', 'shed-sheets-a.js', 'shed-sheets-b.js']) {
  if (!fs.existsSync(path.join(OUT, 'app', f))) { console.error('missing engine file', f); process.exit(1); }
}
console.log('built', OUT);
