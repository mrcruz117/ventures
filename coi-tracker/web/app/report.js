import { STATUS_LABEL, fmtDate } from '/js/compliance.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#print').onclick = () => window.print();
const meRes = await fetch('/api/me');
if (meRes.status === 401) location.href = '/app/#login';
const me = await meRes.json();
const { vendors, counts } = await (await fetch('/api/vendors')).json();
const today = new Date().toISOString().slice(0, 10);
const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
$('#title').textContent = `${me.company || 'Your company'}: insurance status`;
$('#sub').textContent = `As of ${fmtDate(today)} · ${vendors.length} vendor${vendors.length === 1 ? '' : 's'}`;
const row = v => `<tr><td><strong>${esc(v.name)}</strong>${v.project ? `<br><span class="muted">${esc(v.project)}</span>` : ''}</td><td data-label="Status"><span class="pill s-${v.status}">${STATUS_LABEL[v.status]}</span></td><td data-label="Next expiration">${fmtDate(v.nextExpiry)}</td><td>${v.issues.filter(i => i.level !== 'note').map(i => esc(i.msg)).join('<br>') || '<span class="muted">—</span>'}${v.last_requested ? `<br><span class="hint">Requested ${fmtDate(v.last_requested)}</span>` : ''}</td></tr>`;
const table = list => list.length ? `<table class="list"><thead><tr><th>Vendor</th><th>Status</th><th>Next expiration</th><th>Details</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table>` : '<p class="muted">None.</p>';
const act = vendors.filter(v => ['expired', 'noncompliant', 'missing'].includes(v.status));
const soon = vendors.filter(v => v.status === 'expiring' || (v.status === 'ok' && v.nextExpiry && v.nextExpiry <= in30));
const ok = vendors.filter(v => v.status === 'ok' && !soon.includes(v));
$('#out').innerHTML = `
  <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">
    <div class="stat"><b>${counts.expired}</b><span>Expired</span></div>
    <div class="stat"><b>${counts.noncompliant + counts.missing}</b><span>Non-compliant / missing</span></div>
    <div class="stat"><b>${counts.expiring}</b><span>Expiring soon</span></div>
    <div class="stat"><b>${counts.ok}</b><span>Compliant</span></div>
  </div>
  <h2>Needs action now (${act.length})</h2>${table(act)}
  <h2>Expiring in the next 30 days (${soon.length})</h2>${table(soon)}
  <h2>Compliant (${ok.length})</h2>${table(ok)}`;
