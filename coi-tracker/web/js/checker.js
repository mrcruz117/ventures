import { evaluate, STATUS_LABEL, FIELD_LABELS } from './compliance.js';
import { draftEmail } from './letters.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FIELDS = [
  ['insured', 'text'], ['gl_exp', 'date'], ['gl_occ', 'money'], ['gl_agg', 'money'], ['gl_addl', 'bool'], ['gl_subr', 'bool'],
  ['auto_exp', 'date'], ['auto_csl', 'money'], ['umb_exp', 'date'], ['umb_occ', 'money'], ['wc_exp', 'date'], ['wc_el', 'money'],
];
$('#certFields').innerHTML = FIELDS.map(([k, t]) => t === 'bool'
  ? `<div class="field"><label class="check"><input type="checkbox" id="c_${k}">${FIELD_LABELS[k]}</label></div>`
  : `<div class="field"><label for="c_${k}">${FIELD_LABELS[k]}</label><input id="c_${k}" type="${t === 'date' ? 'date' : t === 'money' ? 'number' : 'text'}" ${t === 'money' ? 'min="0" step="1000"' : ''}></div>`).join('');

function read() {
  const f = {};
  for (const [k, t] of FIELDS) {
    const el = $('#c_' + k);
    if (t === 'bool') f[k] = el.checked; else if (el.value) f[k] = t === 'money' ? Number(el.value) : el.value;
  }
  const r = {};
  for (const k of ['gl_occ', 'gl_agg', 'auto_csl', 'umb_occ', 'wc_el', 'expiring_days']) r[k] = Number($('#r_' + k).value) || 0;
  r.require_addl = $('#r_require_addl').checked; r.require_subr = $('#r_require_subr').checked;
  return { f, r };
}
function run() {
  const { f, r } = read();
  const touched = FIELDS.some(([k, t]) => t !== 'bool' && f[k] != null);
  if (!touched) { $('#out').innerHTML = '<p class="muted">Upload a certificate or enter its details to see the result.</p>'; return; }
  const ev = evaluate(f, r);
  const probs = ev.issues.filter(i => i.level !== 'note');
  const kind = ev.status === 'expired' || ev.status === 'expiring' ? 'renewal' : ev.status === 'noncompliant' ? 'deficiency' : null;
  let html = `<p><span class="pill s-${ev.status}">${STATUS_LABEL[ev.status]}</span></p>`;
  html += ev.issues.length ? `<ul class="issues">${ev.issues.map(i => `<li class="${i.level}">${esc(i.msg)}</li>`).join('')}</ul>` : '<p>The certificate shows everything you asked for.</p>';
  if (kind) {
    const d = draftEmail(kind, { vendorName: f.insured, issues: probs.map(i => i.msg), req: r });
    html += `<h3>Email to send them</h3><p class="hint">Copy this, add your company as certificate holder, and send it from your own email. Or <a href="/tools/coi-request-letter">customize it in the letter generator</a>.</p><pre class="letter" id="letter">Subject: ${esc(d.subject)}\n\n${esc(d.body)}</pre><button class="btn ghost small" id="copy">Copy email</button>`;
  }
  $('#out').innerHTML = html;
  if ($('#copy')) $('#copy').onclick = () => navigator.clipboard.writeText($('#letter').textContent).then(() => { $('#copy').textContent = 'Copied'; });
}
document.querySelectorAll('input').forEach(el => el.addEventListener('input', run));
document.querySelectorAll('input[type=checkbox]').forEach(el => el.addEventListener('change', run));

async function readLocally(file) {
  try {
    const { extractInBrowser } = await import('./pdf-browser.js');
    const d = await extractInBrowser(file);
    if (d.error) return null;
    fetch('/api/ping/checker-local', { method: 'POST' }).catch(() => {});
    return d;
  } catch (e) { console.warn('Local PDF reading failed, using the server instead:', e?.message || e); return null; }
}
async function upload(file) {
  $('#upMsg').textContent = 'Reading certificate…';
  try {
    let d = await readLocally(file);
    let where = 'in your browser; the file was not uploaded';
    if (!d) {
      const res = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: file });
      d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Could not read that file.');
      where = 'on our server; the file was not stored';
    }
    for (const [k, t] of FIELDS) {
      const el = $('#c_' + k);
      if (t === 'bool') el.checked = d.fields[k] === true; else el.value = d.fields[k] ?? '';
    }
    const n = Object.values(d.fields).filter(v => v !== false).length;
    $('#upMsg').textContent = n > 1 ? `Read ${n} fields from ${file.name} (${where}). Check them against the PDF and correct anything wrong.` : 'No readable text in this PDF (it may be a scanned image). Type the key fields in by hand.';
    run();
  } catch (e) { $('#upMsg').textContent = e.message; }
}
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); });
$('#file').onchange = () => { if ($('#file').files[0]) upload($('#file').files[0]); };
