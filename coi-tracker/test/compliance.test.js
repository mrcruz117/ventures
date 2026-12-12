import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, parseDate, parseMoney } from '../web/js/compliance.js';
import { draftEmail, requirementLines, mailtoLink } from '../web/js/letters.js';

const good = { insured: 'X', gl_exp: '2027-03-01', gl_occ: 1e6, gl_agg: 2e6, gl_addl: true, auto_exp: '2027-03-01', auto_csl: 1e6, wc_exp: '2027-03-01', wc_el: 1e6 };
const T = '2026-12-11';

test('parseDate handles US and ISO formats and rejects junk', () => {
  assert.equal(parseDate('03/01/2027'), '2027-03-01');
  assert.equal(parseDate('3/1/27'), '2027-03-01');
  assert.equal(parseDate('2027-03-01'), '2027-03-01');
  assert.equal(parseDate('02/30/2027'), null);
  assert.equal(parseDate('soon'), null);
});

test('parseMoney handles commas, $ and K/M suffixes', () => {
  assert.equal(parseMoney('$ 1,000,000'), 1000000);
  assert.equal(parseMoney('2M'), 2000000);
  assert.equal(parseMoney('500k'), 500000);
  assert.equal(parseMoney(''), null);
  assert.equal(parseMoney('n/a'), null);
});

test('compliant certificate is ok with an endorsement note', () => {
  const r = evaluate(good, {}, T);
  assert.equal(r.status, 'ok');
  assert.equal(r.nextExpiry, '2027-03-01');
  assert.ok(r.issues.every(i => i.level === 'note'));
});

test('no certificate is missing', () => {
  assert.equal(evaluate(null, {}, T).status, 'missing');
});

test('expired beats deficient; expiring window respected', () => {
  assert.equal(evaluate({ ...good, gl_exp: '2026-12-01', gl_occ: 5e5 }, {}, T).status, 'expired');
  const exp = evaluate({ ...good, auto_exp: '2026-12-31' }, { expiring_days: 30 }, T);
  assert.equal(exp.status, 'expiring');
  assert.match(exp.issues.find(i => i.level === 'expiring').msg, /20 days/);
  assert.equal(evaluate({ ...good, auto_exp: '2026-12-31' }, { expiring_days: 10 }, T).status, 'ok');
});

test('short limits and missing additional insured are deficient', () => {
  const r = evaluate({ ...good, gl_occ: 500000, gl_addl: false }, {}, T);
  assert.equal(r.status, 'noncompliant');
  assert.ok(r.issues.some(i => /\$500,000; you require \$1,000,000/.test(i.msg)));
  assert.ok(r.issues.some(i => /additional insured/.test(i.msg)));
});

test('coverage not required is not checked; missing required line is flagged', () => {
  const noAuto = { ...good }; delete noAuto.auto_exp; delete noAuto.auto_csl;
  assert.equal(evaluate(noAuto, { auto_csl: 0 }, T).status, 'ok');
  const r = evaluate(noAuto, {}, T);
  assert.equal(r.status, 'noncompliant');
  assert.ok(r.issues.some(i => /Auto liability is not shown/.test(i.msg)));
});

test('waiver of subrogation requirement', () => {
  assert.equal(evaluate(good, { require_subr: true }, T).status, 'noncompliant');
  assert.equal(evaluate({ ...good, gl_subr: true }, { require_subr: true }, T).status, 'ok');
});

test('letters list requirements and issues', () => {
  const lines = requirementLines({ umb_occ: 5e6, require_subr: true });
  assert.ok(lines.some(l => /Umbrella.*\$5,000,000/.test(l)));
  assert.ok(lines.some(l => /Waiver of subrogation/.test(l)));
  const d = draftEmail('renewal', { vendorName: 'Delta Plumbing', company: 'Rivera Builders', issues: ['General liability expired 01/01/2026.'] });
  assert.match(d.subject, /Delta Plumbing/);
  assert.match(d.body, /expired 01\/01\/2026/);
  assert.match(d.body, /Rivera Builders/);
  assert.ok(mailtoLink('a@b.co', d).startsWith('mailto:a%40b.co?subject='));
});

test('old certificate gets a note; future effective date flags expiring', () => {
  const r = evaluate({ ...good, issued: '2025-06-01' }, {}, T);
  assert.equal(r.status, 'ok');
  assert.ok(r.issues.some(i => i.level === 'note' && /over a year ago/.test(i.msg)));
  const f = evaluate({ ...good, gl_eff: '2027-01-15' }, {}, T);
  assert.equal(f.status, 'expiring');
  assert.ok(f.issues.some(i => /doesn't start until 01\/15\/2027/.test(i.msg)));
});

test('tenant (lease) wording in drafted emails', () => {
  const r = draftEmail('request', { vendorName: 'Corner Cafe', context: 'lease' });
  assert.match(r.body, /Your lease requires a current certificate/);
  assert.doesNotMatch(r.body, /Before work starts/);
  assert.match(draftEmail('deficiency', { context: 'lease' }).body, /requirements in your lease/);
  assert.match(draftEmail('request', {}).body, /Before work starts/);
});

test('Spanish: vendor-facing issues and email; English unchanged by default', () => {
  const r = evaluate({ ...good, gl_occ: 500000, gl_addl: false, auto_exp: '2026-12-01' }, {}, T, {}, 'es');
  assert.equal(r.status, 'expired');
  const msgs = r.issues.map(i => i.msg).join(' | ');
  assert.match(msgs, /Responsabilidad civil general, por ocurrencia: \$500,000; se requiere \$1,000,000/);
  assert.match(msgs, /Responsabilidad civil de automóviles venció el 12\/01\/2026/);
  assert.match(msgs, /asegurado adicional/);
  assert.equal(evaluate(null, {}, T, {}, 'es').issues[0].msg, 'No tenemos un certificado de seguro registrado.');
  const e = draftEmail('request', { lang: 'es', vendorName: 'Pintura Rápida', company: 'Rivera Builders', uploadUrl: 'https://x/u/t' });
  assert.match(e.subject, /^Solicitud de certificado de seguro/);
  assert.match(e.body, /Titular del certificado \(certificate holder\):\nRivera Builders/);
  assert.match(e.body, /sin crear cuenta:\nhttps:\/\/x\/u\/t/);
  assert.ok(requirementLines({}, 'es').some(l => /límite único combinado/.test(l)));
  assert.match(evaluate({ ...good, gl_occ: 500000 }, {}, T).issues[0].msg, /you require/);
});
