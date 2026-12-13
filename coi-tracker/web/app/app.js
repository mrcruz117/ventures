import { STATUS_LABEL, FIELD_LABELS, fmtDate, evaluate } from '/js/compliance.js';
import { draftEmail, mailtoLink } from '/js/letters.js';
import { findDuplicates } from '/js/dupes.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, opts = {}) {
  const init = { method: opts.method || 'GET', headers: {} };
  if (opts.raw) { init.body = opts.body; init.headers['Content-Type'] = opts.raw; }
  else if (opts.body instanceof Blob || opts.body instanceof ArrayBuffer) { init.body = opts.body; init.headers['Content-Type'] = 'application/pdf'; }
  else if (opts.body !== undefined) { init.body = JSON.stringify(opts.body); init.headers['Content-Type'] = 'application/json'; }
  Object.assign(init.headers, opts.headers || {});
  const res = await fetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || 'Request failed'); e.status = res.status; throw e; }
  return data;
}

let idFilter = null;
const selected = new Set();
let me = null, vendors = [], projects = [], filter = 'all', projFilter = '', current = null, currentCertId = null;

// ---------- auth ----------
let signup = true;
const inviteToken = new URLSearchParams(location.search).get('invite');
let joinInfo = null;
async function showJoin() {
  try { joinInfo = await api('/api/invites/' + encodeURIComponent(inviteToken)); }
  catch (err) { $('#auth').classList.remove('hidden'); $('#authErr').textContent = err.message; return; }
  $('#auth').classList.remove('hidden'); $('#dash').classList.add('hidden');
  $('#authTitle').textContent = `Join ${joinInfo.company} on CertCheck`;
  $('#authSub').textContent = 'Choose a password to finish setting up your login.';
  $('#authSub').classList.remove('hidden');
  $('#companyField').classList.add('hidden');
  $('#email').value = joinInfo.email; $('#email').readOnly = true;
  $('#authBtn').textContent = 'Join team';
  $('#authToggle').classList.add('hidden');
}
function showAuth() {
  $('#auth').classList.remove('hidden'); $('#dash').classList.add('hidden');
  $('#topnav').innerHTML = '<a href="/tools/coi-checker">Free COI checker</a><a href="/#pricing">Pricing</a>';
  if (location.hash === '#login') toggleAuth(false);
}
function toggleAuth(toSignup) {
  signup = toSignup;
  $('#authTitle').textContent = signup ? 'Create your free account' : 'Log in';
  $('#authSub').classList.toggle('hidden', !signup);
  $('#companyField').classList.toggle('hidden', !signup);
  $('#authBtn').textContent = signup ? 'Create account' : 'Log in';
  $('#authToggle').textContent = signup ? 'Already have an account? Log in' : 'New here? Create a free account';
  $('#password').autocomplete = signup ? 'new-password' : 'current-password';
}
$('#authToggle').onclick = e => { e.preventDefault(); toggleAuth(!signup); };
$('#authForm').onsubmit = async e => {
  e.preventDefault(); $('#authErr').textContent = '';
  try {
    if (joinInfo) {
      await api(`/api/invites/${encodeURIComponent(inviteToken)}/accept`, { method: 'POST', body: { password: $('#password').value } });
      joinInfo = null; history.replaceState(null, '', '/app/');
    } else await api(signup ? '/api/signup' : '/api/login', { method: 'POST', body: { email: $('#email').value, password: $('#password').value, company: $('#company').value } });
    await boot();
  } catch (err) { $('#authErr').textContent = err.message; }
};

// ---------- dashboard ----------
async function boot() {
  if (inviteToken && !joinInfo && location.search.includes('invite=')) return showJoin();
  if (new URLSearchParams(location.search).get('demo') === '1') {
    history.replaceState(null, '', '/app/');
    const signedIn = await fetch('/api/me').then(r => r.ok).catch(() => false);
    if (!signedIn) {
      try { await api('/api/demo', { method: 'POST' }); }
      catch (err) { showAuth(); $('#authErr').textContent = err.message; return; }
    }
  }
  try { me = await api('/api/me'); } catch (e) { if (e.status === 401) return showAuth(); throw e; }
  $('#auth').classList.add('hidden'); $('#dash').classList.remove('hidden');
  const nav = [];
  const owner = me.role !== 'member';
  if (owner && me.limits.billing && me.plan !== 'pro') nav.push('<a href="#" id="upgrade"><strong>Upgrade to Pro</strong></a>');
  if (owner && me.limits.billing && me.hasCustomer) nav.push('<a href="#" id="billing">Billing</a>');
  nav.push('<a href="/tools/coi-request-letter">Letter generator</a>', '<a href="#" id="account">Account</a>', '<a href="#" id="logout">Log out</a>');
  $('#topnav').innerHTML = nav.join('');
  $('#logout').onclick = async e => { e.preventDefault(); await api('/api/logout', { method: 'POST' }); location.href = '/'; };
  if ($('#upgrade')) $('#upgrade').onclick = upgrade;
  $('#account').onclick = e => { e.preventDefault(); $('#acctEmail').textContent = `Signed in as ${me.email}${me.limits.billing ? ` · ${me.plan === 'pro' ? 'Pro' : 'Free'} plan` : ''}`; $('#pwMsg').textContent = ''; $('#delMsg').textContent = ''; $('#delDetails').classList.toggle('hidden', me.role === 'member'); $('#inviteForm').classList.toggle('hidden', me.role === 'member'); $('#invMsg').textContent = ''; loadDigest(); $('#inboundRow').classList.toggle('hidden', !me.inboundAddress); $('#inboundAddr').value = me.inboundAddress || ''; loadTeam(); $('#retRow').classList.toggle('hidden', me.role === 'member'); $('#retention').value = me.retentionYears ?? ''; $('#retMsg').textContent = ''; $('#acctDlg').showModal(); };
  if ($('#billing')) $('#billing').onclick = async e => { e.preventDefault(); location.href = (await api('/api/billing/portal', { method: 'POST' })).url; };
  $('#coName').textContent = me.company ? `${me.company}: vendors` : 'Vendors';
  await loadProjects();
  if (new URLSearchParams(location.search).get('upgraded')) $('#banner').innerHTML = '<p class="notice">Thanks for upgrading. Pro features are on (it can take a few seconds after checkout).</p>';
  await loadVendors();
}
async function upgrade(e) {
  e?.preventDefault?.();
  try { location.href = (await api('/api/billing/checkout', { method: 'POST' })).url; } catch (err) { alert(err.message); }
}

async function loadProjects() {
  projects = (await api('/api/projects')).projects;
  const opts = projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('#v_project').innerHTML = `<option value="">Company default</option>${opts}`;
  $('#projFilter').innerHTML = `<option value="">All projects</option>${opts}`;
  $('#projFilter').value = projFilter;
  $('#projFilter').classList.toggle('hidden', !projects.length);
}
$('#projFilter').onchange = () => { projFilter = $('#projFilter').value; render(); };

async function loadVendors() {
  const d = await api('/api/vendors');
  vendors = d.vendors;
  const c = d.counts;
  const total = vendors.length;
  const stat = (k, n, label) => `<button class="stat ${filter === k ? 'active' : ''}" data-f="${k}"><b>${n}</b><span>${label}</span></button>`;
  $('#stats').innerHTML = stat('all', total, 'All vendors') + stat('expired', c.expired, 'Expired') + stat('noncompliant', c.noncompliant + c.missing, 'Non-compliant / missing') + stat('expiring', c.expiring, 'Expiring soon') + stat('ok', c.ok, 'Compliant');
  $('#stats').querySelectorAll('.stat').forEach(b => b.onclick = () => { filter = b.dataset.f; idFilter = null; loadVendors(); });
  const todo = c.expired + c.noncompliant + c.missing + c.expiring;
  $('#openChase').textContent = todo ? `Chase list (${todo})` : 'Chase list';
  renderWeekly();
  renderOnboard();
  renderDupes();
  const samples = vendors.filter(v => v.is_sample).length;
  if (me.isDemo) {
    $('#sampleBar').innerHTML = `<p class="warn-box"><strong>This is a demo.</strong> Click around: open a vendor, draft a renewal email, try the chase list or upload a certificate PDF. Demo data is deleted after 24 hours. <a class="btn small" href="#" id="demoSignup">Create your free account</a></p>`;
    $('#demoSignup').onclick = async e => { e.preventDefault(); await api('/api/logout', { method: 'POST' }); location.href = '/app/'; };
  } else $('#sampleBar').innerHTML = samples ? `<p class="warn-box">You're looking at ${samples} sample vendors (they don't count toward your plan). Try opening one, drafting a renewal email or the chase list. ${me.role === 'member' ? '' : '<button class="btn small ghost" id="clearSample">Remove sample data</button>'}</p>` : '';
  if ($('#clearSample')) $('#clearSample').onclick = async () => { await api('/api/sample', { method: 'DELETE' }); await loadVendors(); };
  const lim = d.limits.vendors;
  $('#planInfo').dataset.plan = lim != null ? `${me.isDemo ? 'Demo' : 'Free plan'}: ${total - vendors.filter(v => v.is_sample).length} of ${lim} vendors` : '';
  render();
}

function render() {
  const term = $('#search').value.trim().toLowerCase();
  const rank = { expired: 0, noncompliant: 1, missing: 2, expiring: 3, ok: 4 };
  const list = vendors
    .filter(v => filter === 'all' || v.status === filter || (filter === 'noncompliant' && v.status === 'missing'))
    .filter(v => !idFilter || idFilter.ids.has(v.id))
    .filter(v => !projFilter || String(v.project_id) === projFilter)
    .filter(v => !term || (v.name + ' ' + v.trade + ' ' + v.contact).toLowerCase().includes(term))
    .sort((a, b) => rank[a.status] - rank[b.status] || (a.nextExpiry || '9').localeCompare(b.nextExpiry || '9'));
  $('#empty').classList.toggle('hidden', vendors.length > 0);
  // Nothing to count yet: keep the "add your first vendor" prompt near the top.
  $('#stats').classList.toggle('hidden', vendors.length === 0);
  $('#search').closest('.toolbar').classList.toggle('hidden', vendors.length === 0);
  $('#planInfo').innerHTML = idFilter ? `Showing: ${esc(idFilter.label)} · <a href="#" id="clearIds">show all</a>` : $('#planInfo').dataset.plan || '';
  if ($('#clearIds')) $('#clearIds').onclick = e => { e.preventDefault(); idFilter = null; render(); };
  $('#vtable').classList.toggle('hidden', vendors.length === 0);
  $('#vbody').innerHTML = list.map(v => {
    const probs = v.issues.filter(i => i.level !== 'note');
    return `<tr>
      <td><input type="checkbox" data-sel="${v.id}" ${selected.has(v.id) ? 'checked' : ''} aria-label="Select ${esc(v.name)}"></td>
      <td><strong>${esc(v.name)}</strong>${v.trade || v.project ? `<br><span class="muted">${esc([v.trade, v.project].filter(Boolean).join(' · '))}</span>` : ''}</td>
      <td data-label="Status"><span class="pill s-${v.status}">${STATUS_LABEL[v.status]}</span>${v.pending ? '<br><span class="pill s-expiring" style="margin-top:4px">New upload: review</span>' : v.cert && !v.cert.reviewed ? '<br><span class="pill s-expiring" style="margin-top:4px">Needs review</span>' : ''}</td>
      <td data-label="Next expiration">${fmtDate(v.nextExpiry)}${v.last_requested ? `<br><span class="hint">Requested ${fmtDate(v.last_requested)}</span>` : ''}</td>
      <td>${probs.length ? `<ul class="issues">${probs.slice(0, 3).map(i => `<li class="${i.level}">${esc(i.msg)}</li>`).join('')}${probs.length > 3 ? `<li class="note">+${probs.length - 3} more</li>` : ''}</ul>` : '<span class="muted">No problems found</span>'}</td>
      <td><button class="btn small secondary" data-open="${v.id}">Open</button></td></tr>`;
  }).join('') || '<tr><td colspan="6" class="muted">No vendors match.</td></tr>';
  $('#vbody').querySelectorAll('[data-open]').forEach(b => b.onclick = () => openVendor(Number(b.dataset.open)));
  $('#vbody').querySelectorAll('[data-sel]').forEach(c => c.onchange = () => { c.checked ? selected.add(Number(c.dataset.sel)) : selected.delete(Number(c.dataset.sel)); renderBulk(); });
  $('#selAll').checked = list.length > 0 && list.every(v => selected.has(v.id));
  $('#selAll').onchange = () => { for (const v of list) $('#selAll').checked ? selected.add(v.id) : selected.delete(v.id); render(); };
  renderBulk();
}
$('#search').oninput = render;

$('#loadSample').onclick = async () => { await api('/api/sample', { method: 'POST' }); await loadVendors(); };

// ---------- onboarding checklist ----------
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
function renderOnboard() {
  const real = vendors.filter(v => !v.is_sample);
  const steps = [
    [me.requirementsSet, 'Set your insurance requirements', 'reqs'],
    [real.some(v => v.cert), 'Add a vendor and upload their certificate', 'add'],
    [real.some(v => v.last_requested), 'Send your first request or renewal email', 'chase'],
  ];
  const done = steps.every(s => s[0]);
  if (done || me.role === 'member' || me.isDemo || store.get('onboardDismissed')) { $('#onboard').innerHTML = ''; return; }
  $('#onboard').innerHTML = `<div class="card onboard" style="margin-top:16px"><strong>Get set up</strong> <span class="muted">(${steps.filter(s => s[0]).length} of 3)</span>
    <ol>${steps.map(([ok, text, act]) => `<li class="${ok ? 'done' : ''}">${ok ? esc(text) : `<a href="#" data-step="${act}">${esc(text)}</a>`}</li>`).join('')}</ol>
    <p style="margin:8px 0 0"><a href="#" id="dismissOnboard" class="hint">Hide this</a></p></div>`;
  $('#onboard').querySelectorAll('[data-step]').forEach(a => a.onclick = e => {
    e.preventDefault();
    if (a.dataset.step === 'reqs') openReqs(''); else if (a.dataset.step === 'add') newVendor(); else $('#openChase').click();
  });
  $('#dismissOnboard').onclick = e => { e.preventDefault(); store.set('onboardDismissed', '1'); renderOnboard(); };
}

// ---------- duplicate suggestions ----------
function renderDupes() {
  const dismissed = new Set((store.get('dupesDismissed') || '').split(',').filter(Boolean));
  const pairs = findDuplicates(vendors.filter(v => !v.is_sample)).filter(p => !dismissed.has(`${p.keep.id}-${p.drop.id}`)).slice(0, 3);
  $('#dupes').innerHTML = pairs.map((p, i) => `<p class="notice" style="margin:8px 0">Possible duplicate (${p.reason}): <strong>${esc(p.drop.name)}</strong> and <strong>${esc(p.keep.name)}</strong>.
    <button class="btn small ghost" data-merge="${i}">Merge into ${esc(p.keep.name)}</button> <button class="btn small ghost" data-notdup="${i}">Not a duplicate</button></p>`).join('');
  $('#dupes').querySelectorAll('[data-merge]').forEach(b => b.onclick = async () => {
    const p = pairs[b.dataset.merge];
    if (!confirm(`Merge "${p.drop.name}" into "${p.keep.name}"? "${p.drop.name}" will be deleted.`)) return;
    await api(`/api/vendors/${p.keep.id}/merge`, { method: 'POST', body: { from_id: p.drop.id } });
    await loadVendors();
  });
  $('#dupes').querySelectorAll('[data-notdup]').forEach(b => b.onclick = () => {
    const p = pairs[b.dataset.notdup];
    dismissed.add(`${p.keep.id}-${p.drop.id}`); store.set('dupesDismissed', [...dismissed].join(',')); renderDupes();
  });
}

// ---------- keyboard shortcuts: "/" search, "n" new vendor, "c" chase list ----------
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || $('#dash').classList.contains('hidden')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
  if (e.key === '/') { e.preventDefault(); $('#search').focus(); }
  else if (e.key === 'n') { e.preventDefault(); newVendor(); }
  else if (e.key === 'c') { e.preventDefault(); $('#openChase').click(); }
});

// ---------- emailed certificates inbox ----------
async function openInbox() {
  const { items } = await api('/api/inbox');
  const opts = vendors.filter(v => !v.is_sample).map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join('');
  $('#inboxList').innerHTML = items.length ? items.map(i => `<div class="card" style="margin-bottom:12px;padding:14px">
      <strong>${esc(i.fields.insured || i.filename || 'Certificate')}</strong>
      <div class="hint">From ${esc(i.from_addr || 'unknown sender')} · ${esc(i.subject || '')} · ${esc(i.received.slice(0, 10))} · <a href="/api/inbox/${i.id}/pdf" target="_blank" rel="noopener">View PDF</a></div>
      <div class="cta-row" style="align-items:end;margin:10px 0 0">
        <div style="flex:1;min-width:200px"><label for="ib_${i.id}">Attach to vendor</label><select id="ib_${i.id}">${opts}</select></div>
        <button class="btn small" data-assign="${i.id}">Assign</button><button class="btn small ghost" data-discard="${i.id}">Discard</button>
      </div>
      <label class="check" style="margin-top:6px"><input type="checkbox" id="ibr_${i.id}" checked>Use this sender's email for the vendor if it has none</label>
    </div>`).join('') : '<p class="muted">Nothing waiting.</p>';
  $('#inboxList').querySelectorAll('[data-assign]').forEach(b => b.onclick = async () => {
    const id = b.dataset.assign;
    await api(`/api/inbox/${id}/assign`, { method: 'POST', body: { vendor_id: Number($('#ib_' + id).value), remember_email: $('#ibr_' + id).checked } });
    me.inboxCount = Math.max(0, me.inboxCount - 1); openInbox(); loadVendors();
  });
  $('#inboxList').querySelectorAll('[data-discard]').forEach(b => b.onclick = async () => {
    if (!confirm('Discard this emailed certificate?')) return;
    await api('/api/inbox/' + b.dataset.discard, { method: 'DELETE' });
    me.inboxCount = Math.max(0, me.inboxCount - 1); openInbox(); loadVendors();
  });
  if (!$('#inboxDlg').open) $('#inboxDlg').showModal();
}

// ---------- this week ----------
function renderWeekly() {
  const today = new Date().toISOString().slice(0, 10);
  const daysAgo = iso => iso ? Math.round((Date.parse(today) - Date.parse(iso.slice(0, 10))) / 86400000) : Infinity;
  const items = [];
  const uploads = vendors.filter(v => v.pending);
  if (uploads.length) items.push([uploads, `${uploads.length} new vendor upload${uploads.length === 1 ? '' : 's'} to review`]);
  const newlyExpired = vendors.filter(v => v.status === 'expired' && v.nextExpiry && daysAgo(v.nextExpiry) <= 7);
  if (newlyExpired.length) items.push([newlyExpired, `${newlyExpired.length} expired in the last 7 days`]);
  const waiting = vendors.filter(v => v.status !== 'ok' && v.last_requested && daysAgo(v.last_requested) >= 7);
  if (waiting.length) items.push([waiting, `${waiting.length} requested over a week ago, still waiting`]);
  if (me.inboxCount) items.unshift([null, `${me.inboxCount} emailed certificate${me.inboxCount === 1 ? '' : 's'} to assign`]);
  const soon = vendors.filter(v => v.status === 'expiring');
  if (soon.length) items.push([soon, `${soon.length} expiring soon`]);
  $('#weekly').innerHTML = items.length ? `<div class="weekly" role="list" aria-label="Needs attention">${items.map(([list, text], i) => `<button role="listitem" data-week="${i}">${esc(text)}</button>`).join('')}</div>` : '';
  $('#weekly').querySelectorAll('[data-week]').forEach(b => b.onclick = () => {
    if (!items[b.dataset.week][0]) return openInbox();
    const names = items[b.dataset.week][0];
    if (names.length === 1) openVendor(names[0].id);
    else { idFilter = { ids: new Set(names.map(v => v.id)), label: b.textContent }; render(); }
  });
}

$('#retention').onchange = async () => {
  const v = $('#retention').value;
  if (v && !confirm(`Delete replaced certificate PDFs older than ${v} year${v === '1' ? '' : 's'}? This can't be undone.`)) { $('#retention').value = me.retentionYears ?? ''; return; }
  try {
    const r = await api('/api/account/retention', { method: 'PUT', body: { years: v ? Number(v) : null } });
    me.retentionYears = r.years;
    $('#retMsg').textContent = r.years ? `Saved. ${r.removed} old PDF${r.removed === 1 ? '' : 's'} removed now; more are removed automatically as they age.` : 'Saved. Old PDFs are kept.';
  } catch (err) { $('#retMsg').textContent = err.message; }
};

// ---------- weekly digest ----------
async function loadDigest() {
  const owner = me.role !== 'member' && !me.isDemo;
  $('#digestRow').classList.toggle('hidden', !owner);
  $('#digestText').classList.add('hidden');
  if (!owner) return;
  const d = await api('/api/digest/preview');
  $('#digestOn').checked = !d.optOut;
  $('#digestNote').textContent = d.enabled ? `Sent to ${me.email} at most once a week. Only you get it; vendors are never emailed automatically.` : "Email sending isn't set up on this server yet, so nothing is sent. You can still preview it.";
  $('#digestPreview').onclick = () => { $('#digestText').textContent = `Subject: ${d.subject}\n\n${d.text}`; $('#digestText').classList.toggle('hidden'); };
}
$('#digestOn').onchange = () => api('/api/account/digest', { method: 'PUT', body: { optOut: !$('#digestOn').checked } });

// ---------- team ----------
async function loadTeam() {
  const t = await api('/api/team');
  const owner = me.role !== 'member';
  $('#team').innerHTML = `<ul>${t.users.map(u => `<li>${esc(u.email)} <span class="muted">· ${u.role}</span>${owner && u.role !== 'owner' ? ` <button class="btn ghost small" type="button" data-owner="${u.id}" data-email="${esc(u.email)}">Make owner</button> <button class="btn ghost small" type="button" data-rmuser="${u.id}">Remove</button>` : ''}</li>`).join('')}
    ${t.invites.map(i => `<li>${esc(i.email)} <span class="muted">· invited, link not used yet</span> <button class="btn ghost small" type="button" data-copyinv="${esc(i.url)}">Copy link</button> <button class="btn ghost small" type="button" data-rminv="${esc(i.token)}">Cancel</button></li>`).join('')}</ul>
    ${t.limit != null ? `<p class="hint">${t.limit === 1 ? 'Teammates are included with Pro (up to 3 users).' : `Pro includes ${t.limit} users.`}</p>` : ''}`;
  $('#team').querySelectorAll('[data-rmuser]').forEach(b => b.onclick = async () => { if (confirm('Remove this teammate? They are signed out immediately.')) { await api('/api/team/users/' + b.dataset.rmuser, { method: 'DELETE' }); loadTeam(); } });
  $('#team').querySelectorAll('[data-owner]').forEach(b => b.onclick = async () => {
    const pw = prompt(`Make ${b.dataset.email} the owner? They get billing and settings, and you become a member. Enter your password to confirm.`);
    if (!pw) return;
    try { await api('/api/team/transfer', { method: 'POST', body: { user_id: Number(b.dataset.owner), password: pw } }); location.reload(); }
    catch (err) { alert(err.message); }
  });
  $('#team').querySelectorAll('[data-rminv]').forEach(b => b.onclick = async () => { await api('/api/team/invites/' + b.dataset.rminv, { method: 'DELETE' }); loadTeam(); });
  $('#team').querySelectorAll('[data-copyinv]').forEach(b => b.onclick = () => navigator.clipboard.writeText(b.dataset.copyinv).then(() => { b.textContent = 'Copied'; }).catch(() => prompt('Copy this link', b.dataset.copyinv)));
}
$('#inviteForm').onsubmit = async e => {
  e.preventDefault();
  try {
    const r = await api('/api/team/invites', { method: 'POST', body: { email: $('#inv_email').value } });
    $('#invMsg').innerHTML = `Send this link to ${esc(r.email)} (valid 7 days):<br><input readonly value="${esc(r.url)}" id="invLink" style="margin-top:6px">`;
    $('#invLink').select(); $('#inv_email').value = '';
    loadTeam();
  } catch (err) { $('#invMsg').innerHTML = `<span class="error">${esc(err.message)}</span>`; }
};

// ---------- account ----------
$('#pwForm').onsubmit = async e => {
  e.preventDefault();
  try {
    await api('/api/account/password', { method: 'PUT', body: { current: $('#pw_current').value, next: $('#pw_next').value } });
    $('#pwMsg').textContent = 'Password changed. Other devices were signed out.'; $('#pwMsg').className = '';
    $('#pw_current').value = $('#pw_next').value = '';
  } catch (err) { $('#pwMsg').textContent = err.message; $('#pwMsg').className = 'error'; }
};
$('#delForm').onsubmit = async e => {
  e.preventDefault();
  if (!confirm('Delete your account and all data permanently?')) return;
  try { await api('/api/account/delete', { method: 'POST', body: { password: $('#del_pw').value } }); location.href = '/?deleted=1'; }
  catch (err) { $('#delMsg').textContent = err.message; }
};

// ---------- bulk actions ----------
function renderBulk() {
  for (const id of [...selected]) if (!vendors.some(v => v.id === id)) selected.delete(id);
  $('#bulkBar').classList.toggle('hidden', !selected.size);
  $('#bulkCount').textContent = `${selected.size} selected`;
  $('#bulkProject').innerHTML = `<option value="">Company default requirements</option>${projects.map(p => `<option value="${p.id}">Project: ${esc(p.name)}</option>`).join('')}`;
}
const bulk = async (action, extra = {}) => { const r = await api('/api/vendors/bulk', { method: 'POST', body: { ids: [...selected], action, ...extra } }); return r.changed; };
$('#bulkAssign').onclick = async () => { const n = await bulk('project', { project_id: $('#bulkProject').value || null }); $('#bulkMsg').textContent = `Updated ${n}.`; await loadVendors(); };
$('#bulkDelete').onclick = async () => { if (!confirm(`Delete ${selected.size} vendor(s) and their certificates?`)) return; await bulk('delete'); selected.clear(); await loadVendors(); };
$('#bulkClear').onclick = () => { selected.clear(); render(); };
$('#bulkCopy').onclick = async () => {
  const chaseList = (await api('/api/chase')).vendors.filter(v => selected.has(v.id) && !v.pending);
  if (!chaseList.length) { $('#bulkMsg').textContent = 'None of the selected vendors need a request.'; return; }
  const text = chaseList.map(v => { const d = draftFor(v); return `To: ${v.email || '(no email on file)'}\nSubject: ${d.subject}\n\n${d.body}`; }).join('\n\n----------------------------------------\n\n');
  await navigator.clipboard.writeText(text).catch(() => {});
  for (const v of chaseList) await api(`/api/vendors/${v.id}/requested`, { method: 'POST' }).catch(() => {});
  $('#bulkMsg').textContent = `Copied ${chaseList.length} email${chaseList.length === 1 ? '' : 's'}${chaseList.length < selected.size ? ' (the rest are compliant)' : ''}.`;
  await loadVendors();
};

// ---------- CSV import ----------
$('#importCsv').onclick = () => $('#csvFile').click();
$('#csvFile').onchange = async () => {
  const f = $('#csvFile').files[0]; $('#csvFile').value = '';
  if (!f) return;
  try {
    const r = await api('/api/vendors/import', { method: 'POST', body: await f.text(), raw: 'text/csv' });
    const parts = [`Added ${r.added} vendor${r.added === 1 ? '' : 's'}`];
    if (r.certs) parts.push(`${r.certs} with certificate details to review`);
    if (r.skipped) parts.push(`skipped ${r.skipped} already in your list`);
    $('#banner').innerHTML = `<div class="notice"><strong>${esc(parts.join(', '))}.</strong>${r.errors.length ? `<ul class="issues">${r.errors.map(e => `<li class="note">${esc(e)}</li>`).join('')}</ul>` : ''}</div>`;
    await loadVendors();
  } catch (err) { $('#banner').innerHTML = `<p class="error">${esc(err.message)}</p>`; }
};

// ---------- vendor dialog ----------
const dlg = $('#vendorDlg');
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
dlg.addEventListener('close', () => loadVendors());

function newVendor() {
  current = null;
  $('#vdTitle').textContent = 'Add vendor';
  for (const k of ['name', 'trade', 'contact', 'email', 'notes']) $('#v_' + k).value = '';
  $('#v_project').value = projFilter;
  $('#v_lang').value = 'en';
  $('#vErr').textContent = '';
  $('#vSave').textContent = 'Save and add certificate';
  $('#certSection').classList.add('hidden');
  $('#vDetails').open = true; $('#vDeleteRow').classList.add('hidden');
  dlg.showModal(); $('#v_name').focus();
}
$('#addVendor').onclick = newVendor; $('#addVendor2').onclick = newVendor;

async function openVendor(id) {
  current = await api('/api/vendors/' + id);
  $('#vdTitle').textContent = current.name;
  for (const k of ['name', 'trade', 'contact', 'email', 'notes']) $('#v_' + k).value = current[k] || '';
  $('#v_lang').value = current.lang || 'en';
  $('#v_project').value = current.project_id || '';
  $('#vErr').textContent = ''; $('#vSave').textContent = 'Save vendor';
  $('#certSection').classList.remove('hidden');
  $('#vDeleteRow').classList.remove('hidden');
  if (!dlg.open) $('#vDetails').open = false;
  $('#reviewForm').classList.add('hidden'); $('#upMsg').textContent = '';
  renderVendorStatus();
  if (!dlg.open) dlg.showModal();
}

function renderVendorStatus() {
  const v = current;
  $('#vStatus').innerHTML = `<p><span class="pill s-${v.status}">${STATUS_LABEL[v.status]}</span> ${v.nextExpiry ? `<span class="muted">Next expiration ${fmtDate(v.nextExpiry)}</span>` : ''}</p>
    ${v.issues.length ? `<ul class="issues">${v.issues.map(i => `<li class="${i.level}">${esc(i.msg)}</li>`).join('')}</ul>` : ''}`;
  const kind = v.status === 'missing' ? 'request' : (v.status === 'expired' || v.status === 'expiring') ? 'renewal' : v.status === 'noncompliant' ? 'deficiency' : null;
  $('#vActions').innerHTML = (kind ? `<button class="btn" id="draftBtn">Draft ${kind === 'request' ? 'request' : kind === 'renewal' ? 'renewal' : 'fix-it'} email</button>` : '<button class="btn ghost" id="draftBtn">Draft an email</button>')
    + (v.cert ? `<button class="btn ghost" id="editCert">${v.cert.reviewed ? 'Edit' : 'Review'} certificate details</button>` : '')
    + `<button class="btn ghost" id="linkBtn">Vendor upload link</button>`;
  $('#linkBtn').onclick = showLink;
  $('#draftBtn').onclick = () => openLetter(kind || 'request');
  if (v.pending) {
    $('#vStatus').insertAdjacentHTML('beforeend', `<p class="warn-box">A new certificate arrived ${v.pending.source === 'email' ? 'by email' : 'through the vendor upload link'} on ${esc(fmtDate(v.pending.uploaded.slice(0, 10)))}. It doesn't count until you check it against the PDF and save. <button class="btn small" type="button" id="reviewPending">Review new upload</button> <button class="btn small ghost" type="button" id="discardPending">Discard</button></p>`);
    $('#reviewPending').onclick = () => showReview(v.pending.id, v.pending.fields, [], v.pending.method);
    $('#discardPending').onclick = async () => { if (confirm('Discard this upload?')) { await api('/api/certs/' + v.pending.id, { method: 'DELETE' }); await openVendor(v.id); } };
  } else if (v.cert && !v.cert.reviewed) $('#vStatus').insertAdjacentHTML('beforeend', `<p class="warn-box">This certificate hasn't been reviewed. Check the details against the PDF and save.</p>`);
  if ($('#editCert')) $('#editCert').onclick = () => showReview(v.cert.id, v.cert.fields, [], v.cert.method);
  $('#docs').innerHTML = v.docs?.length ? `<ul>${v.docs.map(d => `<li>${esc(d.label)}: <a href="/api/docs/${d.id}/pdf" target="_blank" rel="noopener">${esc(d.filename || 'PDF')}</a> <span class="muted">· ${esc(d.uploaded.slice(0, 10))}</span> <button class="btn ghost small" data-deldoc="${d.id}" type="button">Remove</button></li>`).join('')}</ul>` : '<p class="muted">None attached.</p>';
  $('#mergeFrom').innerHTML = vendors.filter(o => o.id !== v.id).map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('');
  $('#mergeBox').classList.toggle('hidden', vendors.length < 2);
  $('#docs').querySelectorAll('[data-deldoc]').forEach(b => b.onclick = async () => { if (confirm('Remove this document?')) { await api('/api/docs/' + b.dataset.deldoc, { method: 'DELETE' }); await openVendor(current.id); } });
  const ACT = { created: 'Vendor added', cert_upload: 'Certificate uploaded', cert_manual: 'Certificate details entered by hand', cert_import: 'Certificate details imported from CSV', cert_sample: 'Sample certificate added', vendor_upload: 'Vendor uploaded a certificate', reviewed: 'Certificate reviewed', requested: 'Certificate requested', link: 'Upload link', doc_added: 'Document attached', doc_removed: 'Document removed', email_upload: 'Certificate received by email', merged: 'Merged duplicate' };
  $('#activity').innerHTML = (v.activity || []).map(a => `<li class="note">${esc(fmtDate(a.at.slice(0, 10)))} · ${esc(ACT[a.kind] || a.kind)}${a.detail ? `: ${esc(a.detail)}` : ''}${a.by_email ? ` <span class="hint">(${esc(a.by_email)})</span>` : ''}</li>`).join('') || '<li class="note">No activity yet.</li>';
  $('#history').innerHTML = v.history?.length ? `<h4>Certificates on file</h4><ul>${v.history.map(c => `<li>${esc(c.filename || 'Entered by hand')} <span class="muted">· uploaded ${esc(c.uploaded.slice(0, 10))}${c.source === 'vendor' ? ' by the vendor' : c.source === 'email' ? ' by email' : c.by_email ? ' by ' + esc(c.by_email) : ''}${c.reviewed ? '' : ' · not reviewed yet'}</span>${c.has_pdf ? ` · <a href="/api/certs/${c.id}/pdf" target="_blank" rel="noopener">View PDF</a>` : ''}</li>`).join('')}</ul>` : '';
}

$('#vendorForm').onsubmit = async e => {
  e.preventDefault(); $('#vErr').textContent = '';
  const body = Object.fromEntries(['name', 'trade', 'contact', 'email', 'notes'].map(k => [k, $('#v_' + k).value]));
  body.project_id = $('#v_project').value || null;
  body.lang = $('#v_lang').value;
  try {
    if (current) { await api('/api/vendors/' + current.id, { method: 'PUT', body }); await openVendor(current.id); }
    else { const v = await api('/api/vendors', { method: 'POST', body }); $('#vDetails').open = false; await openVendor(v.id); }
  } catch (err) {
    $('#vErr').innerHTML = esc(err.message) + (err.status === 402 ? ' <a href="#" id="upInline">Upgrade</a>' : '');
    if ($('#upInline')) $('#upInline').onclick = upgrade;
  }
};
$('#vDelete').onclick = async () => {
  if (!current || !confirm(`Delete ${current.name} and its certificates?`)) return;
  await api('/api/vendors/' + current.id, { method: 'DELETE' }); dlg.close();
};

// upload
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); });
$('#file').onchange = () => { if ($('#file').files[0]) upload($('#file').files[0]); $('#file').value = ''; };

async function upload(file) {
  $('#upMsg').textContent = 'Reading certificate…';
  try {
    const r = await api(`/api/vendors/${current.id}/certs`, { method: 'POST', body: file, headers: { 'X-Filename': file.name } });
    $('#upMsg').textContent = '';
    current = await api('/api/vendors/' + current.id);
    renderVendorStatus();
    showReview(r.certId, r.fields, r.missingCore, r.method, r.error);
  } catch (err) { $('#upMsg').textContent = err.message; }
}

const REVIEW = [
  ['insured', 'text'], ['producer', 'text'], ['holder', 'text'], ['issued', 'date'],
  ['gl_eff', 'date'], ['gl_exp', 'date'], ['gl_occ', 'money'], ['gl_agg', 'money'], ['gl_addl', 'bool'], ['gl_subr', 'bool'],
  ['auto_exp', 'date'], ['auto_csl', 'money'], ['umb_exp', 'date'], ['umb_occ', 'money'],
  ['wc_exp', 'date'], ['wc_el', 'money'], ['wc_subr', 'bool'],
];
function showReview(certId, fields, missing = [], method = '', error = '') {
  currentCertId = certId;
  const found = Object.keys(fields).filter(k => fields[k] !== false).length;
  $('#reviewNote').innerHTML = error ? esc(error) + ' Enter the details by hand below.'
    : found <= 1 ? 'We couldn\'t read text from this PDF (it may be a scan). Enter the details below from the certificate.'
    : `We read ${found} fields${method.includes('ai') ? ' (with AI help)' : ''}. Check them against the PDF and fix anything wrong. Highlighted boxes were not found.`;
  const hasPdf = certId && current.history?.some(c => c.id === certId && c.has_pdf);
  if (hasPdf) $('#reviewNote').insertAdjacentHTML('beforeend', ` <a href="/api/certs/${certId}/pdf" target="_blank" rel="noopener">Open the PDF to compare</a>`);
  $('#reviewFields').innerHTML = REVIEW.map(([k, t]) => {
    const v = fields[k];
    const miss = missing.includes(k) ? ' missing-field' : '';
    if (t === 'bool') return `<div class="field"><label class="check"><input type="checkbox" name="${k}" ${v === true ? 'checked' : ''}>${FIELD_LABELS[k]}</label></div>`;
    const type = t === 'date' ? 'date' : t === 'money' ? 'number' : 'text';
    return `<div class="field${miss}"><label for="rf_${k}">${FIELD_LABELS[k]}</label><input id="rf_${k}" name="${k}" type="${type}" ${t === 'money' ? 'min="0" step="1000"' : ''} value="${esc(v ?? '')}" ${v == null && certId ? 'placeholder="Not found on the PDF"' : ''}></div>`;
  }).join('');
  $('#reviewForm').classList.remove('hidden');
  $('#reviewForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function readReview() {
  const f = {};
  for (const [k, t] of REVIEW) {
    const el = $('#reviewFields').querySelector(`[name="${k}"]`);
    if (t === 'bool') f[k] = el.checked;
    else if (el.value !== '') f[k] = t === 'money' ? Number(el.value) : el.value;
  }
  return f;
}
$('#reviewForm').onsubmit = async e => {
  e.preventDefault();
  const fields = readReview();
  if (currentCertId) await api('/api/certs/' + currentCertId, { method: 'PUT', body: { fields } });
  else await api(`/api/vendors/${current.id}/certs/manual`, { method: 'POST', body: { fields } });
  $('#reviewForm').classList.add('hidden');
  await openVendor(current.id);
};
$('#manualLink').onclick = e => { e.preventDefault(); showReview(null, { insured: current.name }, []); currentCertId = null; };

$('#mergeBtn').onclick = async () => {
  const from = vendors.find(o => String(o.id) === $('#mergeFrom').value);
  if (!from || !confirm(`Merge "${from.name}" into "${current.name}"? "${from.name}" will be deleted.`)) return;
  await api(`/api/vendors/${current.id}/merge`, { method: 'POST', body: { from_id: from.id } });
  await loadVendors(); await openVendor(current.id);
};

// ---------- endorsement documents ----------
$('#docBtn').onclick = () => $('#docFile').click();
$('#docFile').onchange = async () => {
  const f = $('#docFile').files[0]; $('#docFile').value = '';
  if (!f) return;
  $('#docMsg').textContent = 'Uploading…';
  try {
    await api(`/api/vendors/${current.id}/docs?kind=${$('#docKind').value}`, { method: 'POST', body: f, headers: { 'X-Filename': f.name } });
    $('#docMsg').textContent = '';
    await openVendor(current.id);
  } catch (err) { $('#docMsg').textContent = err.message; }
};

// ---------- upload link ----------
async function ensureLink(regenerate = false) {
  const { url } = await api(`/api/vendors/${current.id}/upload-link`, { method: 'POST', body: { regenerate } });
  current.uploadUrl = url; return url;
}
async function showLink() {
  const url = await ensureLink();
  $('#upMsg').innerHTML = `<span class="notice" style="display:block">Send this link to ${esc(current.name)} or their insurance agent. They can upload the certificate without an account, and it shows them your requirements.<br><input id="linkInput" readonly value="${esc(url)}" style="margin:8px 0"><button class="btn small" id="copyLink">Copy link</button> <button class="btn ghost small" id="regenLink">Make a new link</button></span>`;
  $('#copyLink').onclick = () => navigator.clipboard.writeText($('#linkInput').value).then(() => { $('#copyLink').textContent = 'Copied'; }).catch(() => $('#linkInput').select());
  $('#regenLink').onclick = async () => { if (confirm('The old link will stop working. Continue?')) { await ensureLink(true); showLink(); } };
}

// ---------- letters ----------
const ldlg = $('#letterDlg');
async function openLetter(kind) {
  if (!current.uploadUrl) await ensureLink().catch(() => {});
  $('#l_kind').value = kind; $('#l_lang').value = current.lang || 'en'; fillLetter(); ldlg.showModal();
}
// Issues in the vendor's language for emails (the dashboard itself stays in English).
function vendorIssues(v, lang) {
  if (lang !== 'es') return v.issues.filter(i => i.level !== 'note').map(i => i.msg);
  return evaluate(v.cert ? v.cert.fields : null, v.requirements || me.requirements, undefined, {}, 'es').issues.filter(i => i.level !== 'note').map(i => i.msg);
}
function emailOpts(v, kind, lang) {
  return { lang, uploadUrl: v.uploadUrl, vendorName: v.name, contactName: v.contact, company: me.company, holderName: me.company, issues: kind === 'request' || v.status === 'missing' ? [] : vendorIssues(v, lang), req: v.requirements || me.requirements, context: /tenant/i.test(v.trade || '') ? 'lease' : undefined };
}
function fillLetter() {
  const v = current;
  const d = draftEmail($('#l_kind').value, emailOpts(v, $('#l_kind').value, $('#l_lang').value));
  $('#l_subject').value = d.subject; $('#l_body').value = d.body; syncMailto();
}
function syncMailto() { $('#l_mailto').href = mailtoLink(current.email, { subject: $('#l_subject').value, body: $('#l_body').value }); }
async function markRequested(v) {
  try { const r = await api(`/api/vendors/${v.id}/requested`, { method: 'POST' }); v.last_requested = r.last_requested; } catch {}
}
$('#l_mailto').addEventListener('click', () => markRequested(current));
$('#l_kind').onchange = fillLetter; $('#l_lang').onchange = fillLetter; $('#l_subject').oninput = syncMailto; $('#l_body').oninput = syncMailto;
$('#l_copy').onclick = async () => { markRequested(current); await navigator.clipboard.writeText(`Subject: ${$('#l_subject').value}\n\n${$('#l_body').value}`).catch(() => {}); $('#l_copy').textContent = 'Copied'; setTimeout(() => $('#l_copy').textContent = 'Copy text', 1500); };


// ---------- chase list ----------
const cdlg = $('#chaseDlg');
let chase = [];
const kindFor = v => v.status === 'missing' ? 'request' : (v.status === 'expired' || v.status === 'expiring') ? 'renewal' : 'deficiency';
const draftFor = v => draftEmail(kindFor(v), emailOpts(v, kindFor(v), v.lang || 'en'));
$('#openChase').onclick = async () => {
  chase = (await api('/api/chase')).vendors;
  $('#chaseIntro').textContent = chase.length ? `${chase.length} vendor${chase.length === 1 ? ' needs' : 's need'} a certificate request. Each email lists what's wrong and includes their upload link.` : 'Nobody to chase right now. Every vendor shows a compliant certificate.';
  $('#chaseCopyAll').classList.toggle('hidden', !chase.length);
  $('#chaseList').innerHTML = chase.map((v, i) => {
    const d = draftFor(v);
    const probs = v.issues.filter(x => x.level !== 'note');
    return `<div class="card" style="margin-bottom:12px;padding:14px">
      <strong>${esc(v.name)}</strong> <span class="pill s-${v.status}">${STATUS_LABEL[v.status]}</span>
      ${v.last_requested ? `<span class="hint"> · requested ${fmtDate(v.last_requested)}</span>` : ''}
      <div class="hint">${esc(v.email || 'No email on file')}</div>
      <ul class="issues">${probs.slice(0, 3).map(x => `<li class="${x.level}">${esc(x.msg)}</li>`).join('')}</ul>
      ${v.pending ? `<p class="notice" style="margin:8px 0 0">They sent a new certificate on ${fmtDate(v.pending.uploaded.slice(0, 10))}; it's waiting for your review. <button class="btn small" type="button" data-reviewv="${v.id}">Review it</button></p>` : v.asks >= 2 ? `<p class="warn-box" style="margin:8px 0 0">Asked ${v.asks} times since ${fmtDate(v.firstAsk)} with no new certificate. Try a phone call${v.producer ? `, or contact their agent directly (${esc(v.producer)})` : ', or ask for their insurance agent\'s contact'}.</p>` : ''}
      ${v.pending ? '' : `<div class="cta-row" style="margin:10px 0 0"><a class="btn small" data-mail="${i}" href="${esc(mailtoLink(v.email, d))}">Open email</a><button class="btn ghost small" data-copy="${i}">Copy</button></div>`}
    </div>`;
  }).join('');
  $('#chaseList').querySelectorAll('[data-reviewv]').forEach(b => b.onclick = async () => { cdlg.close(); await openVendor(Number(b.dataset.reviewv)); $('#reviewPending')?.click(); });
  $('#chaseList').querySelectorAll('[data-mail]').forEach(a => a.addEventListener('click', () => markChased(chase[a.dataset.mail], a)));
  $('#chaseList').querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    const v = chase[b.dataset.copy], d = draftFor(v);
    await navigator.clipboard.writeText(`To: ${v.email}\nSubject: ${d.subject}\n\n${d.body}`).catch(() => {});
    b.textContent = 'Copied'; markChased(v, b);
  });
  cdlg.showModal();
};
async function markChased(v, el) {
  await markRequested(v);
  const hint = el.closest('.card').querySelector('.hint');
  if (!/requested/.test(el.closest('.card').textContent)) hint.insertAdjacentHTML('beforebegin', `<span class="hint"> · requested ${fmtDate(v.last_requested)}</span>`);
}
$('#chaseCopyAll').onclick = async () => {
  const toSend = chase.filter(v => !v.pending);
  const text = toSend.map(v => { const d = draftFor(v); return `To: ${v.email || '(no email on file)'}\nSubject: ${d.subject}\n\n${d.body}`; }).join('\n\n----------------------------------------\n\n');
  await navigator.clipboard.writeText(text).catch(() => {});
  for (const v of toSend) await markRequested(v);
  $('#chaseCopyAll').textContent = `Copied ${toSend.length} email${toSend.length === 1 ? '' : 's'}`;
  setTimeout(() => $('#chaseCopyAll').textContent = 'Copy all emails', 2000);
};
cdlg.addEventListener('close', () => loadVendors());

// ---------- requirements ----------
const rdlg = $('#reqDlg');
function fillReqs(r) {
  for (const k of ['gl_occ', 'gl_agg', 'auto_csl', 'umb_occ', 'wc_el', 'expiring_days']) $('#r_' + k).value = r[k];
  $('#r_require_addl').checked = r.require_addl; $('#r_require_subr').checked = r.require_subr;
}
function scopeChanged() {
  const sc = $('#r_scope').value;
  const proj = projects.find(p => String(p.id) === sc);
  $('#r_nameRow').classList.toggle('hidden', sc === '');
  $('#r_companyRow').classList.toggle('hidden', sc !== '');
  $('#r_delete').classList.toggle('hidden', !proj);
  $('#r_name').value = proj ? proj.name : '';
  fillReqs(proj ? proj.requirements : me.requirements);
}
function openReqs(scope = '') {
  $('#r_scope').innerHTML = `<option value="">Company default (vendors without a project)</option>${projects.map(p => `<option value="${p.id}">Project: ${esc(p.name)}</option>`).join('')}<option value="new">+ New project with its own requirements</option>`;
  $('#r_scope').value = scope;
  $('#r_company').value = me.company || '';
  scopeChanged();
  const member = me.role === 'member';
  $('#r_memberNote').classList.toggle('hidden', !member);
  $('#r_actions').classList.toggle('hidden', member);
  $('#reqForm').querySelectorAll('input').forEach(i => { i.disabled = member; });
  [...$('#r_scope').options].forEach(o => { if (o.value === 'new') o.hidden = member; });
  rdlg.showModal();
}
$('#r_scope').onchange = scopeChanged;
$('#openReqs').onclick = () => openReqs('');
$('#r_delete').onclick = async () => {
  if (!confirm('Delete this project? Its vendors go back to the company default requirements.')) return;
  await api('/api/projects/' + $('#r_scope').value, { method: 'DELETE' });
  await loadProjects(); rdlg.close(); await loadVendors();
};
$('#reqForm').onsubmit = async e => {
  e.preventDefault();
  const body = Object.fromEntries(['gl_occ', 'gl_agg', 'auto_csl', 'umb_occ', 'wc_el', 'expiring_days'].map(k => [k, Number($('#r_' + k).value)]));
  body.require_addl = $('#r_require_addl').checked; body.require_subr = $('#r_require_subr').checked;
  const sc = $('#r_scope').value;
  if (sc === '') {
    me.requirements = await api('/api/requirements', { method: 'PUT', body });
    me.requirementsSet = true;
    await api('/api/me', { method: 'PUT', body: { company: $('#r_company').value } });
    me.company = $('#r_company').value;
    $('#coName').textContent = me.company ? `${me.company}: vendors` : 'Vendors';
  } else {
    const name = $('#r_name').value.trim();
    if (!name) { $('#r_name').focus(); return; }
    if (sc === 'new') await api('/api/projects', { method: 'POST', body: { name, requirements: body } });
    else await api('/api/projects/' + sc, { method: 'PUT', body: { name, requirements: body } });
    await loadProjects();
  }
  rdlg.close(); await loadVendors();
};

window.addEventListener('unhandledrejection', e => console.error('Unhandled:', e.reason?.message || e.reason));
boot().catch(e => { console.error(e); $('#main').insertAdjacentHTML('afterbegin', '<p class="error">Something went wrong loading your dashboard. Refresh to try again.</p>'); });
