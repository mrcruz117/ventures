// Locate Tracker app: tickets live in this browser (localStorage). No account needed.
import { STATES, STATE_LIST, ZONES, ticketZone } from './states.js';
import { ticketStatus, endDate } from './engine.js';
import { parseTicket } from './parse.js';
import { buildIcs } from './ics.js';
import { encodeTicket, decodeTicket } from './share.js';
import { mergeBackup } from './backup.js';
import { getLang, setLang, translator, statusText, fmtDateEs, fmtDateTimeEs } from './i18n.js';
import { addPhoto, listPhotos, deletePhoto, deletePhotosFor } from './photos.js';
import { fmtDate, fmtDateTime, parseWall } from './dates.js';

const KEY = 'lt.tickets.v1';
const LICENSE_KEY = 'lt.license.v1';
const FREE_LIMIT = 3;
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function load() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function save(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { alert('Could not save on this device (storage is blocked or full).'); }
}
function license() { try { return localStorage.getItem(LICENSE_KEY); } catch { return null; } }

// "Now" as wall-clock time in the ticket state's time zone.
export function nowIn(tz, at = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(at).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
const testNow = new URLSearchParams(location.search).get('now'); // for tests and demos
const nowFor = (t) => testNow || nowIn(ticketZone(t));

const URGENCY = { expired: 0, startwindow: 0, conflict: 1, renew: 2, pending: 3, check: 4, unknown: 5, waiting: 6, noexpiry: 7, clear: 8 };

// One bad ticket must never take down the whole list: show it as needing attention instead.
function safeStatus(t) {
  try { return ticketStatus(t, nowFor(t)); } catch {
    return { code: 'unknown', label: 'This ticket has a problem - edit or delete it', canDig: false, start: null, startSource: null,
      lastValidDay: null, expirySource: null, renewBy: null, startBy: null, daysLeft: null, daysToDue: null, pending: 0, conflicts: 0, responses: 0 };
  }
}
function withStatus(list) {
  return list.map((t) => ({ t, s: safeStatus(t) }));
}
const fmtD = (d) => (d ? fmtDate(d) : '—');
const fmtDT = (d) => (d ? (d.getUTCHours() || d.getUTCMinutes() ? fmtDateTime(d) : fmtDate(d)) : '—');
const srcNote = (src) => (src === 'estimate' ? '<span class="est">estimate - check your ticket</span>' : src === 'ticket' ? '<span class="est">from ticket</span>' : '');

function endCell(s) {
  const e = endDate(s);
  return `<div><b>${e.label}</b>${e.date ? fmtD(e.date) : e.text} ${e.date ? srcNote(e.source) : ''}</div>`;
}

function daysLeftText(s) {
  if (s.daysLeft == null) return '';
  if (s.daysLeft < 0) return 'expired';
  if (s.daysLeft === 0) return 'last day today';
  return `${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'} left`;
}

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
// Tickets that count toward the free plan: not archived (job done / renewed) and not expired.
const activeCount = (list) => withStatus(list.filter((t) => !t.archived)).filter((x) => x.s.code !== 'expired').length;

// One glance at the top of the list: what can be dug today, what is blocked, what needs renewing.
export function todaySummary(items) {
  const out = { canDig: [], blocked: [], renewWeek: [], expired: [] };
  for (const { t, s } of items) {
    if (s.code === 'expired' || s.code === 'startwindow') { out.expired.push(t); continue; }
    if (s.canDig) out.canDig.push(t); else out.blocked.push(t);
    if ((s.daysToDue !== null && s.daysToDue <= 7) || s.code === 'renew') out.renewWeek.push(t);
  }
  return out;
}

function todayCard(items, lang = 'en') {
  const x = translator(lang);
  const sum = todaySummary(items);
  const names = (list) => list.map((t) => esc(t.job || t.ticketNumber || 'ticket')).join(', ');
  const line = (n, label, cls, list) => (n ? `<div class="todayrow"><span class="badge ${cls}">${n}</span> ${label}${list ? `: <span class="meta">${names(list)}</span>` : ''}</div>` : '');
  return `<section class="card today" aria-label="Today">
    <b>${x('Today')}</b>
    ${line(sum.canDig.length, x('OK to dig'), 's-clear', sum.canDig)}
    ${line(sum.blocked.length, x('not yet (waiting or responses pending)'), 's-waiting', sum.blocked)}
    ${line(sum.renewWeek.length, x('renew or start this week'), 's-renew', sum.renewWeek)}
    ${line(sum.expired.length, x('expired - do not dig'), 's-expired', sum.expired)}
  </section>`;
}

function renderList() {
  const all = load();
  const archived = all.filter((t) => t.archived).length;
  const items = withStatus(all.filter((t) => !t.archived)).sort((a, b) => URGENCY[a.s.code] - URGENCY[b.s.code]);
  const view = $('#view');
  const active = activeCount(all);
  const lang = getLang();
  const x = translator(lang);
  const fd = (d) => (d ? (lang === 'es' ? fmtDateEs(d) : fmtDate(d)) : '—');
  const fdt = (d) => (d ? (d.getUTCHours() || d.getUTCMinutes() ? (lang === 'es' ? fmtDateTimeEs(d) : fmtDateTime(d)) : fd(d)) : '—');
  const note = (src) => (src === 'estimate' ? `<span class="est">${x('estimate - check your ticket')}</span>` : src === 'ticket' ? `<span class="est">${x('from ticket')}</span>` : '');
  const left = (s) => (s.daysLeft == null ? '' : lang !== 'es' ? daysLeftText(s) : s.daysLeft < 0 ? 'vencido' : s.daysLeft === 0 ? 'hoy es el último día' : `${s.daysLeft} día${s.daysLeft === 1 ? '' : 's'}`);
  view.innerHTML = `
    <div class="row" style="justify-content:space-between">
      <h1 style="margin:8px 0">${x('Your tickets')}</h1>
      <div class="row">
        <a class="btn primary" href="#/new" id="add-btn">${x('+ Add ticket')}</a>
        ${items.length ? `<button class="btn" id="ics-btn" title="Add start, renew and expiry dates to your phone calendar">${x('Calendar reminders')}</button>` : ''}
        <button class="btn small" id="lang-btn">${lang === 'es' ? 'English' : 'Español'}</button>
      </div>
    </div>
    ${items.length ? todayCard(items, lang) : ''}
    ${!license() ? `<p class="note">Free plan: ${active}/${FREE_LIMIT} active tickets. <a href="/#pricing">Upgrade</a> for unlimited.</p>` : ''}
    ${items.length ? items.map(({ t, s }) => `
      <article class="card ticket" data-id="${esc(t.id)}">
        <div class="row" style="justify-content:space-between">
          <span class="badge s-${s.code}">${esc(statusText(s, lang))}</span>
          <span class="meta">${esc(STATES[t.state].name)} · ${esc(left(s))}</span>
        </div>
        <h3>${esc(t.job || t.address || 'Untitled job')}</h3>
        <div class="meta">${x('Ticket')} ${esc(t.ticketNumber || '—')}${t.address && t.job ? ' · ' + esc(t.address) : ''}</div>
        <div class="dates">
          <div><b>${x('Dig from')}</b>${fdt(s.start)} ${note(s.startSource)}</div>
          <div><b>${x('Renew by')}</b>${fd(s.renewBy)}</div>
          ${(() => { const e = endDate(s); return `<div><b>${x(e.label)}</b>${e.date ? fd(e.date) : x(e.text)} ${e.date ? note(e.source) : ''}</div>`; })()}
        </div>
        <div class="meta">${s.responses ? `${s.responses - s.pending - s.conflicts}/${s.responses} ${x('utilities responded')}` : x('No utilities listed yet')}</div>
        <div class="row" style="margin-top:10px">
          <a class="btn small primary" href="#/site/${encodeURIComponent(t.id)}">${x('Job-site view')}</a>
          <a class="btn small" href="#/edit/${encodeURIComponent(t.id)}">${x('Edit')}</a>
        </div>
      </article>`).join('') : `
      <div class="card empty">
        <p><b>No tickets yet.</b></p>
        <p>Add a ticket after you call 811 or submit online. Paste the confirmation email and we'll fill in what we can.</p>
        <a class="btn primary" href="#/new">Add your first ticket</a>
      </div>`}
    ${archived ? `<p><a href="#/archive">Finished and renewed tickets (${archived})</a></p>` : ''}
    <div class="card">
      <b>Backup</b>
      <p class="note" style="margin:4px 0 8px">Tickets are saved on this device only. Save a backup file now and then (email it to yourself), so a lost phone doesn't lose your tickets. Photos are not included.</p>
      <div class="row"><button class="btn small" id="backup-btn">Save backup file</button><label class="btn small" style="margin:0">Restore from file<input type="file" id="restore" accept="application/json,.json" class="hidden"></label><span id="backup-msg" class="note" aria-live="polite"></span></div>
    </div>
    <p class="note">Dates marked "estimate" come from our reading of the state's rules; the dates on your actual ticket always win.</p>`;
  const icsBtn = $('#ics-btn');
  if (icsBtn) icsBtn.onclick = () => downloadIcs(items);
  $('#lang-btn').onclick = () => { setLang(getLang() === 'es' ? 'en' : 'es'); renderList(); };
  $('#backup-btn').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'locate-tracker', version: 1, savedAt: new Date().toISOString(), tickets: load() }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `811-tickets-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  $('#restore').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const msg = await restoreBackup(await f.text());
    renderList();
    $('#backup-msg').textContent = msg;
  };
}

async function restoreBackup(text) {
  const r = mergeBackup(load(), text);
  if (r.error) return r.error;
  save(r.list);
  return `Restored. ${r.added} new ticket${r.added === 1 ? '' : 's'} added.${r.skipped ? ` ${r.skipped} unreadable ticket${r.skipped === 1 ? '' : 's'} skipped.` : ''}`;
}

function renderArchive() {
  const items = load().filter((t) => t.archived);
  $('#view').innerHTML = `
    <a href="#/" class="note">← All tickets</a>
    <h1>Finished and renewed tickets</h1>
    ${items.length ? items.map((t) => `<div class="card"><b>${esc(t.job || t.address || 'Untitled job')}</b>
      <div class="meta">Ticket ${esc(t.ticketNumber || '—')} · ${esc(STATES[t.state].name)} · ${t.archived === 'renewed' ? 'renewed' : 'job done'}</div>
      <div class="row" style="margin-top:8px"><button class="btn small" data-restore="${esc(t.id)}">Move back to active</button><button class="btn small danger" data-del="${esc(t.id)}">Delete</button></div></div>`).join('')
      : '<p class="note">Nothing here.</p>'}`;
  $('#view').onclick = async (e) => {
    const r = e.target.dataset.restore;
    const d = e.target.dataset.del;
    if (!r && !d) return;
    const list = load();
    if (r) list.find((t) => t.id === r).archived = false;
    if (d) {
      if (!confirm('Delete this ticket and its photos?')) return;
      await deletePhotosFor(d).catch(() => {});
    }
    save(d ? list.filter((t) => t.id !== d) : list);
    $('#view').onclick = null;
    renderArchive();
  };
}

function downloadIcs(items) {
  const ics = buildIcs(items.filter((x) => x.s.code !== 'expired').map(({ t, s }) => ({ ticket: t, status: s })));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = '811-tickets.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const RESP_OPTS = [['pending', 'Pending'], ['marked', 'Marked'], ['clear', 'Clear'], ['conflict', 'Problem']];
function respRow(r = { name: '', status: 'pending' }) {
  return `<div class="resp"><input aria-label="Utility name" placeholder="Utility (e.g. gas, AT&T)" value="${esc(r.name)}">
    <select aria-label="Response">${RESP_OPTS.map(([v, l]) => `<option value="${v}" ${r.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <button type="button" class="btn small danger" aria-label="Remove">✕</button></div>`;
}

function renderForm(id, renewFromId) {
  const list = load();
  const existing = id ? list.find((t) => t.id === id) : null;
  if (id && !existing) { location.hash = '#/'; return; }
  const renewFrom = renewFromId ? list.find((t) => t.id === renewFromId) : null;
  if (renewFromId && !renewFrom) { location.hash = '#/'; return; }
  if (!existing && !renewFrom && !license()) {
    const active = activeCount(list);
    if (active >= FREE_LIMIT) {
      $('#view').innerHTML = `<div class="card"><h1>Free plan limit reached</h1>
        <p>The free plan tracks ${FREE_LIMIT} active tickets. Expired tickets don't count. Upgrade for unlimited tickets.</p>
        <div class="row"><a class="btn primary" href="/#pricing">See plans</a><a class="btn" href="#/">Back</a></div></div>`;
      return;
    }
  }
  // Renewal: a new ticket for the same job, with fresh dates and every utility back to pending.
  const t = existing || (renewFrom ? {
    state: renewFrom.state, job: renewFrom.job, address: renewFrom.address,
    notifiedAt: nowIn(STATES[renewFrom.state].tz), notes: renewFrom.notes,
    renewOf: renewFrom.ticketNumber || renewFrom.id,
    responses: (renewFrom.responses || []).map((r) => ({ name: r.name, status: 'pending' })),
  } : { state: 'TX', responses: [] });
  const opt = STATE_LIST.map((s) => `<option value="${s.code}" ${t.state === s.code ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  $('#view').innerHTML = `
    <h1>${existing ? 'Edit ticket' : renewFrom ? 'Renew ticket' : 'Add a ticket'}</h1>
    ${renewFrom ? `<p class="note">New ticket for the same job, replacing ticket ${esc(renewFrom.ticketNumber || '')}. Enter the new ticket number and the time you called. Utilities are reset to pending.</p>` : ''}
    <form id="tform" class="card" autocomplete="off">
      <label for="paste">Paste the ticket email or portal text <small>(optional)</small></label>
      <textarea id="paste" placeholder="Paste your 811 confirmation here and press Fill in"></textarea>
      <div class="row" style="margin:8px 0 16px"><button type="button" class="btn" id="fill">Fill in from paste</button><span id="fillmsg" class="note"></span></div>
      <div class="grid2">
        <div><label for="state">State</label><select id="state" name="state">${opt}</select>
          <div id="tzwrap" style="margin-top:8px"></div></div>
        <div><label for="ticketNumber">Ticket number</label><input id="ticketNumber" name="ticketNumber" value="${esc(t.ticketNumber)}" inputmode="text"></div>
        <div><label for="job">Job name <small>(customer, job #)</small></label><input id="job" name="job" value="${esc(t.job)}"></div>
        <div><label for="address">Dig site address</label><input id="address" name="address" value="${esc(t.address)}"></div>
        <div><label for="notifiedAt">When you called / submitted</label><input type="datetime-local" id="notifiedAt" name="notifiedAt" value="${esc(t.notifiedAt)}" required></div>
        <div><label for="printedStart">Start date on ticket <small>(if shown)</small></label><input type="datetime-local" id="printedStart" name="printedStart" value="${esc(t.printedStart)}"></div>
        <div><label for="printedExpires">Expiration on ticket <small>(if shown)</small></label><div class="row" style="flex-wrap:nowrap"><input type="date" id="printedExpires" name="printedExpires" value="${esc((t.printedExpires || '').slice(0, 10))}"><input type="time" id="printedExpiresTime" name="printedExpiresTime" aria-label="Expiration time on ticket (optional)" style="max-width:9.5em" value="${esc((t.printedExpires || '').slice(11, 16))}"></div><small class="note">Add the time only if the ticket shows one.</small></div>
      </div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:12px;font-weight:600"><input type="checkbox" id="workStarted" name="workStarted" style="width:auto;min-height:0" ${t.workStarted ? 'checked' : ''}> Digging has started on this ticket</label>
      <div id="preview" class="warnbox" style="margin-top:12px" aria-live="polite"></div>
      <h2>Utility responses</h2>
      <p class="note">List each utility on the ticket and update as they respond.</p>
      <div id="resps">${(t.responses || []).map(respRow).join('')}</div>
      <button type="button" class="btn small" id="addresp">+ Add utility</button>
      <label for="notes" style="margin-top:16px">Notes</label>
      <input id="notes" name="notes" value="${esc(t.notes)}">
      <div class="row" style="margin-top:16px">
        <button class="btn primary" type="submit">Save ticket</button>
        <a class="btn" href="#/">Cancel</a>
        ${existing ? '<button type="button" class="btn danger" id="del">Delete</button>' : ''}
      </div>
    </form>`;

  const form = $('#tform');
  const readForm = () => ({
    ...t,
    state: form.state.value,
    tz: form.tz ? form.tz.value : undefined,
    ticketNumber: form.ticketNumber.value.trim(),
    job: form.job.value.trim(),
    address: form.address.value.trim(),
    notifiedAt: form.notifiedAt.value,
    printedStart: form.printedStart.value || undefined,
    printedExpires: form.printedExpires.value
      ? (form.printedExpiresTime.value ? `${form.printedExpires.value}T${form.printedExpiresTime.value}` : form.printedExpires.value)
      : undefined,
    notes: form.notes.value.trim(),
    workStarted: form.workStarted.checked,
    responses: [...form.querySelectorAll('.resp')].map((row) => ({ name: $('input', row).value.trim(), status: $('select', row).value })).filter((r) => r.name),
  });
  const preview = () => {
    const d = readForm();
    if (!d.notifiedAt) { $('#preview').innerHTML = 'Enter when you called or submitted to see the dates.'; return; }
    const s = ticketStatus(d, nowFor(d));
    const st = STATES[d.state];
    $('#preview').innerHTML = `<b>${esc(st.name)}:</b> dig from <b>${fmtDT(s.start)}</b> ${srcNote(s.startSource)} · renew by <b>${fmtD(s.renewBy)}</b> · ${(() => { const e = endDate(s); return `${e.label.toLowerCase()} <b>${e.date ? fmtD(e.date) : e.text}</b> ${e.date ? srcNote(e.source) : ''}`; })()}
      ${st.conflicts.length ? `<br><span class="note">Sources disagree for ${esc(st.name)}: ${esc(st.conflicts[0])}</span>` : ''}
      ${!s.lastValidDay ? `<br><span class="note">${esc(st.life.text)}</span>` : ''}`;
  };
  form.addEventListener('input', preview);
  form.addEventListener('change', preview);
  // Time zone picker for states that span two zones.
  const zonePicker = () => {
    const z = ZONES[form.state.value];
    const cur = form.tz ? form.tz.value : t.tz;
    $('#tzwrap').innerHTML = z ? `<label for="tz">Time zone at the dig site <small>(this state has two)</small></label>
      <select id="tz" name="tz">${z.map(([id, l]) => `<option value="${id}" ${id === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : '';
  };
  form.state.addEventListener('change', () => { zonePicker(); preview(); });
  zonePicker();
  preview();

  $('#addresp').onclick = () => { $('#resps').insertAdjacentHTML('beforeend', respRow()); };
  $('#resps').addEventListener('click', (e) => { if (e.target.closest('.btn.danger')) { e.target.closest('.resp').remove(); preview(); } });
  $('#fill').onclick = () => {
    const p = parseTicket($('#paste').value);
    const got = [];
    if (p.state) { form.state.value = p.state; got.push('state'); }
    const NAMES = { ticketNumber: 'ticket number', address: 'address', notifiedAt: 'call time', printedStart: 'start date' };
    for (const k of Object.keys(NAMES)) if (p[k]) { form[k].value = p[k]; got.push(NAMES[k]); }
    if (p.printedExpires) {
      form.printedExpires.value = p.printedExpires.slice(0, 10);
      form.printedExpiresTime.value = p.printedExpires.slice(11, 16);
      got.push('expiration');
    }
    if (p.responses) { $('#resps').innerHTML = p.responses.map(respRow).join(''); got.push(`${p.responses.length} utilities`); }
    $('#fillmsg').textContent = got.length ? `Filled: ${got.join(', ')}. Check every field against your ticket.` : "Couldn't recognize this format. Please type the fields in.";
    preview();
  };
  if ($('#del')) $('#del').onclick = () => {
    if (!confirm('Delete this ticket?')) return;
    save(load().filter((x) => x.id !== id));
    deletePhotosFor(id).catch(() => {});
    location.hash = '#/';
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const d = readForm();
    if (!d.notifiedAt) { form.notifiedAt.focus(); return; }
    const all = load();
    if (existing) all[all.findIndex((x) => x.id === id)] = d;
    else {
      all.push({ ...d, id: newId() });
      if (renewFrom) {
        const old = all.find((x) => x.id === renewFrom.id);
        if (old) old.archived = 'renewed';
      }
    }
    save(all);
    location.hash = '#/';
  };
}

function ruleLine(rule) {
  return `${esc(rule.text)} <span class="tag ${rule.status}">${rule.status === 'excerpt' ? 'search excerpt, pending official text' : rule.status}</span>`;
}

function renderSite(id) {
  const t = load().find((x) => x.id === id);
  if (!t) { location.hash = '#/'; return; }
  renderSiteView(t, false);
}

function renderShared(data) {
  const t = decodeTicket(data);
  if (!t) {
    $('#view').innerHTML = '<div class="card"><h1>This share link is broken</h1><p>Ask for the link again, or add the ticket yourself.</p><a class="btn primary" href="#/">Your tickets</a></div>';
    return;
  }
  renderSiteView(t, true);
}

async function shareTicket(t) {
  const url = `${location.origin}/app.html${getLang() === 'es' ? '?lang=es' : ''}#/shared/${encodeTicket(t)}`;
  const title = `811 ticket ${t.ticketNumber || ''} ${t.job || ''}`.trim();
  try {
    if (navigator.share) { await navigator.share({ title, url }); return 'Shared.'; }
  } catch { /* cancelled: fall back to copy */ }
  try { await navigator.clipboard.writeText(url); return 'Link copied. Text it to your crew.'; } catch { /* no clipboard */ }
  window.prompt('Copy this link and send it to your crew:', url);
  return '';
}

function renderSiteView(t, shared) {
  const id = t.id;
  const s = ticketStatus(t, nowFor(t));
  const st = STATES[t.state];
  const lang = getLang();
  const x = translator(lang);
  const fd = (d) => (d ? (lang === 'es' ? fmtDateEs(d) : fmtDate(d)) : '—');
  const fdt = (d) => (d ? (d.getUTCHours() || d.getUTCMinutes() ? (lang === 'es' ? fmtDateTimeEs(d) : fmtDateTime(d)) : fd(d)) : '—');
  const note = (src) => (src === 'estimate' ? `<span class="est">${x('estimate - check your ticket')}</span>` : src === 'ticket' ? `<span class="est">${x('from ticket')}</span>` : '');
  const e = endDate(s);
  const rule = (r) => `${lang === 'es' ? `<span class="note">${x('Rule text in English, from the source:')}</span> ` : ''}${ruleLine(r)}`;
  $('#view').innerHTML = `
    <div class="site">
      ${shared ? `<div class="warnbox" style="margin-bottom:8px">${x('Shared ticket, as of when the link was sent. Changes here are not saved.')} <button class="btn small" id="save-shared">${x('Save to my tickets')}</button></div>` : `<a href="#/" class="note">← ${x('All tickets')}</a>`}
      <div class="row no-print" style="justify-content:flex-end"><button class="btn small" id="lang-btn" aria-label="Language">${lang === 'es' ? 'English' : 'Español'}</button></div>
      <div class="card">
        <span class="badge s-${s.code}">${x(s.canDig ? 'OK' : 'STOP')}</span>
        <div class="big">${esc(statusText(s, lang))}</div>
        <div class="tnum">#${esc(t.ticketNumber || '—')}</div>
        <div>${esc(t.job || '')}</div>
        <div class="meta">${esc(t.address || '')}${t.address ? ` · <a href="https://maps.google.com/?q=${encodeURIComponent(t.address)}" target="_blank" rel="noopener">${x('map')}</a>` : ''}</div>
        <div class="dates">
          <div><b>${x('Dig from')}</b>${fdt(s.start)} ${note(s.startSource)}</div>
          <div><b>${x('Renew by')}</b>${fd(s.renewBy)}</div>
          <div><b>${x(e.label)}</b>${e.date ? fd(e.date) : x(e.text)} ${e.date ? note(e.source) : ''}</div>
        </div>
        <div class="row"><a class="btn primary" href="tel:811">${x('Call 811')}</a>${st.centerUrl ? `<a class="btn" href="${esc(st.centerUrl)}" target="_blank" rel="noopener">${esc(st.center.split(' (')[0])} ${x('site')}</a>` : ''}${shared ? '' : `<button class="btn" id="share-btn">${x('Share with crew')}</button>`}</div>
        ${shared ? '' : `<div class="row" style="margin-top:8px"><a class="btn small" href="#/renew/${encodeURIComponent(t.id)}">${x('Renew (new ticket)')}</a><button class="btn small" id="done-btn">${x('Job done')}</button><button class="btn small" id="print-btn">${x('Print for the truck')}</button></div>`}
        <p class="print-only note">Printed ${esc(fmtDT(parseWall(nowFor(t))))}. Status can change: check responses and dates again before digging.</p>
        <div id="share-msg" class="note" aria-live="polite"></div>
      </div>
      <div class="card">
        <h2 style="margin-top:0">${x('Utility responses')}</h2>
        <div id="site-resps">${(t.responses || []).length ? t.responses.map((r, i) => `
          <div class="resp"><span>${esc(r.name)}</span>
            <span class="print-only"><b>${esc(x((RESP_OPTS.find(([v]) => v === r.status) || RESP_OPTS[0])[1]))}</b> ☐</span>
            <select class="no-print" data-i="${i}" aria-label="Response from ${esc(r.name)}">${RESP_OPTS.map(([v, l]) => `<option value="${v}" ${r.status === v ? 'selected' : ''}>${x(l)}</option>`).join('')}</select></div>`).join('')
            : shared ? `<p class="note">${x('No utilities listed.')}</p>` : '<p class="note">No utilities listed. <a href="#/edit/' + encodeURIComponent(t.id) + '">Add them</a> from your ticket.</p>'}</div>
      </div>
      <div class="card">
        <h2 style="margin-top:0">${esc(st.name)}: ${x('reminders')}</h2>
        <p><b>${x('Tolerance zone')}:</b> ${rule(st.tolerance)}</p>
        <p><b>${x('Positive response')}:</b> ${rule(st.positiveResponse)}</p>
        <p><b>${x('Renewal')}:</b> ${rule(st.renew)}</p>
        <p class="note">${x('Full rules and sources')}: <a href="/states/${st.slug}.html">${esc(st.name)} 811</a>. ${x('Not legal advice. Your ticket and your one-call center are the authority.')}</p>
      </div>
      ${shared ? '' : `<div class="card photos-card">
        <h2 style="margin-top:0">${x('Photos of the marks')}</h2>
        <p class="note" style="margin-top:0">${x('Snap the paint and flags before you dig. Photos stay on this phone.')}</p>
        <label class="btn small" style="margin:0">${x('+ Add photo')}<input type="file" id="photo-in" accept="image/*" capture="environment" class="hidden"></label>
        <div id="photos" class="row" style="margin-top:10px"></div>
      </div>`}
      ${t.notes ? `<div class="card"><b>${x('Notes')}:</b> ${esc(t.notes)}</div>` : ''}
    </div>`;
  $('#site-resps').addEventListener('change', (e) => {
    const i = +e.target.dataset.i;
    if (shared) { t.responses[i].status = e.target.value; renderSiteView(t, true); return; }
    const list = load();
    const tt = list.find((x) => x.id === id);
    tt.responses[i].status = e.target.value;
    save(list);
    renderSite(id);
  });
  if ($('#share-btn')) $('#share-btn').onclick = async () => { $('#share-msg').textContent = await shareTicket(t); };
  if ($('#print-btn')) $('#print-btn').onclick = () => window.print();
  $('#lang-btn').onclick = () => {
    const next = getLang() === 'es' ? 'en' : 'es';
    setLang(next);
    if (new URLSearchParams(location.search).has('lang')) {
      const u = new URL(location.href);
      u.searchParams.set('lang', next);
      history.replaceState(null, '', u);
    }
    renderSiteView(t, shared);
  };
  if ($('#done-btn')) $('#done-btn').onclick = () => {
    const list = load();
    list.find((x) => x.id === id).archived = 'done';
    save(list);
    location.hash = '#/';
  };
  if (!shared) {
    const showPhotos = async () => {
      const box = $('#photos');
      if (!box) return;
      const photos = await listPhotos(id);
      box.innerHTML = photos.length ? '' : `<span class="note">${translator(getLang())('No photos yet.')}</span>`;
      for (const ph of photos) {
        const url = URL.createObjectURL(ph.blob);
        box.insertAdjacentHTML('beforeend', `<div class="photo"><a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="Marks photo ${esc(ph.takenAt.slice(0, 10))}"></a><button class="btn small danger" data-ph="${ph.id}" aria-label="Delete photo">✕</button></div>`);
      }
    };
    $('#photo-in').onchange = async (e) => {
      for (const f of e.target.files) await addPhoto(id, f).catch(() => alert('Could not save the photo on this device.'));
      e.target.value = '';
      showPhotos();
    };
    $('#photos').onclick = async (e) => {
      const pid = e.target.dataset.ph;
      if (!pid || !confirm('Delete this photo?')) return;
      await deletePhoto(+pid);
      showPhotos();
    };
    showPhotos();
  }
  if ($('#save-shared')) $('#save-shared').onclick = () => {
    const list = load();
    const active = withStatus(list).filter((x) => x.s.code !== 'expired').length;
    if (!license() && active >= FREE_LIMIT) { location.hash = '#/new'; return; }
    const nid = newId();
    list.push({ ...t, id: nid });
    save(list);
    location.hash = `#/site/${nid}`;
  };
}

function route() {
  const h = location.hash || '#/';
  let m;
  if (h === '#/new') renderForm(null);
  else if (h === '#/archive') renderArchive();
  else if ((m = /^#\/renew\/(.+)$/.exec(h))) renderForm(null, decodeURIComponent(m[1]));
  else if ((m = /^#\/edit\/(.+)$/.exec(h))) renderForm(decodeURIComponent(m[1]));
  else if ((m = /^#\/site\/(.+)$/.exec(h))) renderSite(decodeURIComponent(m[1]));
  else if ((m = /^#\/shared\/(.+)$/.exec(h))) renderShared(m[1]);
  else renderList();
  window.scrollTo(0, 0);
}

// Return from Stripe Checkout: exchange the session for a license token.
async function claimLicense() {
  const sid = new URLSearchParams(location.search).get('session_id');
  if (!sid) return;
  try {
    const r = await fetch(`/api/license?session_id=${encodeURIComponent(sid)}`);
    const j = await r.json();
    if (j.token) { localStorage.setItem(LICENSE_KEY, j.token); history.replaceState(null, '', '/app.html#/'); }
  } catch { /* offline or static hosting: ignore */ }
}

if (typeof window !== 'undefined' && document.getElementById('view')) {
  window.addEventListener('hashchange', route);
  claimLicense().finally(route);
}
