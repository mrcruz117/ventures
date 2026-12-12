import { html, raw, page, statusBadge, BRAND } from './html.js';
import { OVERRIDE_BOUNDS, COOK_CATEGORIES, REHEAT_CATEGORIES, RECEIVING_CATEGORIES, CORRECTIVE_ACTIONS, EDITION, LOCAL_NOTE, COOLING, coolingStatus, nextCoolingCheck, fmtF, showT } from './rules.js';
import { fmtTime, fmtDateTime, addDays } from './time.js';
import { refTable } from './seo.js';
import { formatCode } from './db.js';
import { tr, langOf } from './i18n.js';

export const unitsOf = (loc) => { try { return JSON.parse(loc.settings || '{}').units === 'C' ? 'C' : 'F'; } catch { return 'F'; } };
export const locLimits = (loc) => { try { return JSON.parse(loc.settings || '{}').limits || {}; } catch { return {}; } };

export const LOG_TYPES = {
  equipment: { label: 'Cooler / freezer check', icon: '❄️' },
  hot_hold: { label: 'Hot holding', icon: '🔥' },
  cold_hold: { label: 'Cold holding (food)', icon: '🥗' },
  cook: { label: 'Cooking temp', icon: '🍗' },
  reheat: { label: 'Reheating', icon: '♨️' },
  sanitizer: { label: 'Sanitizer check', icon: '🧪' },
  receive: { label: 'Receiving', icon: '📦' },
};
export const TYPE_LABEL = { cooler: 'Cooler', freezer: 'Freezer', hot_hold: 'Hot holding', cold_hold: 'Cold holding', cook: 'Cooking', reheat: 'Reheating', sanitizer: 'Sanitizer', receive: 'Receiving', cleaning: 'Cleaning' };

const verdictText = (T, r) => (T('OK') === 'OK' && T('Save') === 'Save' ? r.message : T({ ok: 'Within limit', warn: 'Check this reading', fail: 'Out of range' }[r.status]));
const coolText = (T, st) => (T('Save') === 'Save' ? st.message : T({ in_progress: 'Still cooling', done: 'Reached 41°F in time', fail: 'Did not cool in time' }[st.status]));
const flashBox = (f) => (f ? html`<div class="flash ${f.kind || 'ok'}" role="status">${f.text}</div>` : '');

export function landing(base, billingEnabled) {
  return page({
    title: `${BRAND}: food safety logs on your phone, for small kitchens`,
    description: 'Phone-first temperature, cooling, holding and sanitizer logs for independent restaurants, food trucks and caterers. FDA Food Code limits built in. Inspection-ready reports. $19/month.',
    canonical: `${base}/`,
    body: String(html`
<section class="hero">
  <h1>Ditch the clipboard. Keep the inspector happy.</h1>
  <p class="lead">Food-safety logs your crew fills in from their own phones: cooler temps, cooking, cooling, holding, sanitizer. Every reading is checked against the FDA Food Code as it's typed, and you can hand the inspector a complete report in ten seconds.</p>
  <p>Built for food trucks, caterers, cafés and one-location restaurants. Works in the walk-in with no signal. <strong>$19/month</strong>, not $100+.</p>
  <p><a class="btn big" href="/signup">Start free, 30 days</a> <a class="btn ghost" href="/free-logs">Get free printable logs</a></p>
  <p class="muted">No card needed. No app to install. No sensors to buy.</p>
</section>
<section class="features">
  <div><h3>No logins for staff</h3><p>Post your private kitchen link or bookmark it on the line phone. Cooks log with their initials in three taps.</p></div>
  <div><h3>Instant pass/fail</h3><p>Every reading is checked against the FDA Food Code 2022 limit, with the section number. Out of range? It won't save without a corrective action.</p></div>
  <div><h3>Cooling timer</h3><p>Start a batch and see "70°F by 4:12pm, 41°F by 8:12pm". Overdue batches turn red on every phone.</p></div>
  <div><h3>Inspection-ready report</h3><p>Any date range, every reading, who took it and what they did about it. Print it or save it as a PDF.</p></div>
</section>
<section id="pricing" class="pricing">
  <h2>Pricing</h2>
  <div class="price-card"><p class="price">$19<span>/month per location</span></p>
  <ul><li>Unlimited staff and logs</li><li>All log types + cooling timer</li><li>Reports, CSV export</li><li>Your records stay readable and exportable even if you cancel</li></ul>
  <a class="btn big" href="/signup">Start 30-day free trial</a></div>
  ${billingEnabled ? '' : html`<p class="muted">Early access: billing isn't switched on yet, so it's free for now.</p>`}
</section>
<section><h2>The limits we check against</h2>${refTable()}</section>
${faqSection()}`),
  });
}

export function authPage(kind, { error, values = {} } = {}) {
  const signup = kind === 'signup';
  return page({
    title: signup ? `Start your free trial | ${BRAND}` : `Log in | ${BRAND}`,
    body: String(html`<section class="narrow"><h1>${signup ? 'Start your free trial' : 'Log in'}</h1>
      ${error ? html`<div class="flash fail">${error}</div>` : ''}
      <form method="post" action="/${kind}" class="stack">
        ${signup ? html`<label>Business name<input name="name" required maxlength="80" value="${values.name || ''}" placeholder="Rosa's Tacos"></label>` : ''}
        <label>Email<input name="email" type="email" required autocomplete="email" value="${values.email || ''}"></label>
        <label>Password<input name="password" type="password" required minlength="8" autocomplete="${signup ? 'new-password' : 'current-password'}"></label>
        ${signup ? html`<label class="check"><input type="checkbox" name="agree" value="1" required> I understand ${BRAND} is a record-keeping tool, not food-safety or legal advice, and I agree to the <a href="/terms" target="_blank">Terms</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</label>` : ''}
        ${signup ? html`<input type="hidden" name="tz" id="tz"><script>document.getElementById('tz').value=Intl.DateTimeFormat().resolvedOptions().timeZone</script>` : ''}
        <button class="btn big" type="submit">${signup ? 'Create my kitchen' : 'Log in'}</button>
      </form>
      <p>${signup ? html`Already have an account? <a href="/login">Log in</a>` : html`New here? <a href="/signup">Start a free trial</a>`}</p></section>`),
  });
}

function coolingCard(b, tz, k, now, u, T = (x) => x) {
  const st = coolingStatus({ startedAt: b.started_at, startTemp: b.start_temp, ambient: !!b.ambient, readings: b.readings.map((r) => ({ at: r.at, temp: r.temp })) }, now);
  const last = b.readings[b.readings.length - 1];
  const next = nextCoolingCheck({ startedAt: b.started_at, ambient: !!b.ambient, readings: b.readings }, now);
  return html`<li class="cool ${st.status}${next?.overdue ? ' due' : ''}"><a href="/k/${k}/cooling/${b.id}">
    <strong>${b.item}</strong> ${statusBadge(st.status, T)}
    ${next ? html`<span class="next">${next.overdue ? html`<b>${T('Reading due now')}</b>` : html`${T('Next reading by')} <b>${fmtTime(next.due, tz)}</b>`}</span>` : ''}
    <span>${T('Last:')} ${showT(last.temp, u)} ${T('at')} ${fmtTime(last.at, tz)}</span>
    ${st.stage1Deadline ? html`<span>≤70°F ${T('by')} <b>${fmtTime(st.stage1Deadline, tz)}</b></span>` : ''}
    <span>≤41°F ${T('by')} <b>${fmtTime(st.finalDeadline, tz)}</b></span></a></li>`;
}

export function kitchenHome({ loc, k, equipment, todayEntries, cooling, flash, locked, now }) {
  const lastByEq = new Map();
  for (const e of todayEntries) if (e.equipment_id) lastByEq.set(e.equipment_id, e);
  const units = equipment.filter((e) => e.kind !== 'hot_hold');
  const fails = todayEntries.filter((e) => e.status === 'fail').length;
  const T = tr(loc);
  return page({
    lang: langOf(loc),
    title: `${loc.name} | ${BRAND}`, nav: false, head: cooling.length ? '<meta http-equiv="refresh" content="180">' : '',
    body: String(html`<header class="kbar"><span>${loc.name}</span><span class="kbar-links">${langLink(loc, k, '')}<a href="/k/${k}/today">${T("Today's log")}</a></span></header>
    ${flashBox(flash)}
    <div id="offline-status" hidden></div>
    ${locked ? html`<div class="flash fail">${T("This kitchen's trial has ended. The owner can turn logging back on from their account. Past records are still available.")}</div>` : ''}
    <nav class="grid">${Object.entries(LOG_TYPES).map(([t, v]) => html`<a class="tile" href="/k/${k}/log/${t}"><span class="ico">${v.icon}</span>${T(v.label)}</a>`)}
      <a class="tile" href="/k/${k}/cooling/new"><span class="ico">⏱️</span>${T('Start cooling')}</a>
      <a class="tile" href="/k/${k}/cleaning"><span class="ico">🧽</span>${T('Cleaning checklist')}</a></nav>
    <section><h2>${T('Cooling in progress')}</h2>
      ${cooling.length ? html`<ul class="list">${cooling.map((b) => coolingCard(b, loc.tz, k, now, unitsOf(loc), T))}</ul>` : html`<p class="muted">${T('Nothing cooling right now.')}</p>`}</section>
    <section><h2>${T('Units checked today')}</h2><ul class="list">${units.map((u) => {
      const e = lastByEq.get(u.id);
      return html`<li class="unit"><span>${u.name}</span>${e ? html`<span>${showT(e.temp, unitsOf(loc))} · ${fmtTime(e.created_at, loc.tz)} ${statusBadge(e.status, T)}</span>` : html`<span class="badge none">${T('NOT CHECKED')}</span>`}</li>`;
    })}</ul>
    <p class="muted">${todayEntries.length} ${T('entries today')}${fails ? html`, <strong class="red">${fails} ${T('out of range')}</strong>` : ''}.</p></section>
    <script type="module" src="/offline.js"></script>`),
  });
}

function caFields(type, values, required, T = (x) => x) {
  const opts = type === 'equipment' ? [...new Set([...CORRECTIVE_ACTIONS.cooler, ...CORRECTIVE_ACTIONS.freezer])] : (CORRECTIVE_ACTIONS[type] || []);
  return html`<fieldset id="ca" class="ca ${required ? '' : 'hidden'}"><legend>${T('Corrective action (required when out of range)')}</legend>
    <select name="corrective_action" id="ca_select"><option value="">${T('Choose what you did…')}</option>
      ${opts.map((o) => html`<option value="${o}" ${values.corrective_action === o ? raw('selected') : ''}>${T(o)}</option>`)}<option value="other" ${values.corrective_action === 'other' ? raw('selected') : ''}>${T('Other (describe below)')}</option></select>
    <label>${T('Notes')}<textarea name="note" rows="2" maxlength="300">${values.note || ''}</textarea></label></fieldset>`;
}

function initialsField(values, T = (x) => x) {
  return html`<label>${T('Your initials')}<input name="initials" required maxlength="4" autocomplete="off" autocapitalize="characters" value="${values.initials || ''}" class="initials"></label>`;
}

export function logForm({ loc, k, type, equipment, values = {}, error, result }) {
  const t = LOG_TYPES[type];
  const caType = type;
  const T = tr(loc);
  const U = unitsOf(loc);
  let fields;
  if (type === 'equipment') {
    const units = equipment.filter((e) => e.kind !== 'hot_hold');
    fields = html`<label>${T('Unit')}<select name="equipment_id" id="unit" required>${units.map((u) => html`<option value="${u.id}" data-kind="${u.kind}" ${String(values.equipment_id) === String(u.id) ? raw('selected') : ''}>${u.name}</option>`)}</select></label>
      ${tempField(values, U, T)}`;
  } else if (type === 'hot_hold' || type === 'cold_hold') {
    fields = html`<label>${T('Food item')}<input name="item" required maxlength="80" value="${values.item || ''}" placeholder="${T(type === 'hot_hold' ? 'Rice, beans…' : 'Salsa, sliced tomatoes…')}"></label>
      ${tempField(values, U, T)}
      ${type === 'hot_hold' ? html`<label class="check"><input type="checkbox" name="roast" value="1" ${values.roast ? raw('checked') : ''}> ${T('Whole roast cooked per §3-401.11(B) (130°F allowed)')}</label>` : ''}`;
  } else if (type === 'cook' || type === 'reheat') {
    const cats = type === 'cook' ? COOK_CATEGORIES : REHEAT_CATEGORIES;
    fields = html`<label>${T('Food item')}<input name="item" required maxlength="80" value="${values.item || ''}" placeholder="${T('Chicken thighs')}"></label>
      <label>${T('Type of food')}<select name="category" required>${Object.entries(cats).map(([key, c]) => html`<option value="${key}" ${values.category === key ? raw('selected') : ''}>${catLabel(T, key, c.label)}: ${c.min}°F</option>`)}</select></label>
      ${tempField(values, U, T)}`;
  } else if (type === 'receive') {
    fields = html`<label>${T('Food item')}<input name="item" required maxlength="80" value="${values.item || ''}" placeholder="${T('Chicken breast, 2 cases')}"></label>
      <label>${T('Supplier (optional)')}<input name="supplier" maxlength="60" value="${values.supplier || ''}"></label>
      <label>${T('Type of food')}<select name="category" required>${Object.entries(RECEIVING_CATEGORIES).map(([key, c]) => html`<option value="${key}" ${values.category === key ? raw('selected') : ''}>${catLabel(T, key, c.label)}</option>`)}</select></label>
      ${tempField(values, U, T)}
      <label class="check"><input type="checkbox" name="intact" value="1" ${(values._posted ? values.intact === '1' : true) ? raw('checked') : ''}> ${T('Packaging intact, no signs of thawing, leaks or temperature abuse')}</label>`;
  } else if (type === 'sanitizer') {
    fields = html`<label>${T('Where')}<input name="item" maxlength="60" value="${values.item || ''}" placeholder="${T('3-compartment sink, bucket at prep line')}"></label>
      <label>${T('Sanitizer')}<select name="chemical" id="chemical">${[['chlorine', 'Chlorine (bleach)'], ['quat', 'Quat (quaternary ammonium)'], ['iodine', 'Iodine']].map(([v, l]) => html`<option value="${v}" ${values.chemical === v ? raw('selected') : ''}>${T(l)}</option>`)}</select></label>
      <label>${T('Test strip reading (ppm)')}<input name="ppm" type="number" inputmode="decimal" step="any" required value="${values.ppm ?? ''}" class="temp"></label>
      <label>${T('Water temperature')} °${U} ${T('(optional)')}<input name="waterTemp" type="number" inputmode="decimal" step="any" value="${values.waterTemp ?? ''}"></label>
      <div id="quatlabel" class="row ${values.chemical === 'quat' ? '' : 'hidden'}"><label>${T('Label min ppm')}<input name="labelMin" type="number" value="${values.labelMin ?? 200}"></label><label>${T('Label max ppm')}<input name="labelMax" type="number" value="${values.labelMax ?? 400}"></label></div>`;
  }
  return page({
    lang: langOf(loc),
    title: `${T(t.label)} | ${loc.name}`, nav: false,
    body: String(html`<header class="kbar"><a href="/k/${k}">← ${loc.name}</a>${langLink(loc, k, `/log/${type}`)}</header>
    <h1>${t.icon} ${T(t.label)}</h1>
    ${error ? html`<div class="flash fail">${T(error)}</div>` : ''}
    <form method="post" class="stack" id="logform" data-offline="1" data-type="${type}" data-limits="${JSON.stringify(locLimits(loc))}" data-units="${U}" data-lang="${langOf(loc)}">
      ${fields}
      <div id="verdict" class="verdict ${result ? result.status : 'hidden'}" aria-live="polite">${result ? html`${statusBadge(result.status, T)} ${verdictText(T, result)}<small>${T('Limit')}: ${result.limit} · ${result.cite}</small>` : ''}</div>
      ${caFields(caType, values, result && result.status !== 'ok', T)}
      ${initialsField(values, T)}
      <input type="hidden" name="client_id" value="${values.client_id || ''}"><input type="hidden" name="recorded_at" value="">
      <button class="btn big" type="submit">${T('Save')}</button>
    </form>
    <p class="source">${T(LOCAL_NOTE)}</p>
    <script type="module" src="/form.js"></script>`),
  });
}

function tempField(values, u = 'F', T = (x) => x) {
  return html`<label>${T('Temperature')} °${u}<input name="temp" id="temp" type="number" inputmode="decimal" step="any" required value="${values.temp ?? ''}" class="temp" autofocus></label>`;
}

export function cleaningForm({ loc, k, tasks, doneToday, values = {}, error }) {
  const T = tr(loc);
  return page({
    lang: langOf(loc),
    title: `${T('Cleaning checklist')} | ${loc.name}`, nav: false,
    body: String(html`<header class="kbar"><a href="/k/${k}">← ${loc.name}</a>${langLink(loc, k, '/cleaning')}</header><h1>🧽 ${T('Cleaning checklist')}</h1>
    ${error ? html`<div class="flash fail">${T(error)}</div>` : ''}
    <form method="post" class="stack" data-offline="1">
      ${tasks.map((t) => {
        const d = doneToday.get(t.name);
        return html`<label class="check task"><input type="checkbox" name="task" value="${t.name}"> ${t.name} ${d ? html`<small class="muted">${T('done')} ${fmtTime(d.created_at, loc.tz)} ${T('By').toLowerCase()} ${d.initials}</small>` : ''}</label>`;
      })}
      ${initialsField(values, T)}
      <button class="btn big" type="submit">${T('Save checked tasks')}</button></form>
    <script type="module" src="/offline.js"></script>`),
  });
}

export function coolingNew({ loc, k, values = {}, error }) {
  const T = tr(loc);
  return page({
    lang: langOf(loc),
    title: `${T('Start cooling')} | ${loc.name}`, nav: false,
    body: String(html`<header class="kbar"><a href="/k/${k}">← ${loc.name}</a>${langLink(loc, k, '/cooling/new')}</header><h1>⏱️ ${T('Start cooling')}</h1>
    ${error ? html`<div class="flash fail">${T(error)}</div>` : ''}
    <p>${T(`Start the clock when cooked food is at or just below ${COOLING.startMin}°F. You'll get both deadlines.`)}</p>
    <form method="post" class="stack">
      <label>${T('Food item')}<input name="item" required maxlength="80" value="${values.item || ''}" placeholder="${T('Chili, 4-inch hotel pan')}"></label>
      <label>${T('Starting temperature')} °${unitsOf(loc)}<input name="temp" type="number" inputmode="decimal" step="any" required value="${values.temp ?? ''}" class="temp"></label>
      <label class="check"><input type="checkbox" name="ambient" value="1" ${values.ambient ? raw('checked') : ''}> ${T('Made from room-temperature ingredients (one stage: 41°F within 4 hours)')}</label>
      ${initialsField(values, T)}
      <button class="btn big" type="submit">${T('Start timer')}</button></form>
    <p class="source">${EDITION} §3-501.14. ${T(LOCAL_NOTE)}</p>`),
  });
}

export function coolingView({ loc, k, b, st, values = {}, error, now }) {
  const closed = b.status !== 'in_progress';
  const needCA = !closed && st.status === 'fail';
  const T = tr(loc);
  return page({
    lang: langOf(loc),
    title: `Cooling: ${b.item} | ${loc.name}`, nav: false,
    head: closed ? '' : '<meta http-equiv="refresh" content="120">',
    body: String(html`<header class="kbar"><a href="/k/${k}">← ${loc.name}</a>${langLink(loc, k, `/cooling/${b.id}`)}</header>
    <h1>⏱️ ${b.item} ${statusBadge(closed ? b.status : st.status, T)}</h1>
    ${error ? html`<div class="flash fail">${T(error)}</div>` : ''}
    <dl class="deadlines">
      <dt>${T('Started')}</dt><dd>${fmtTime(b.started_at, loc.tz)} ${T('at')} ${showT(b.start_temp, unitsOf(loc))} (${b.initials})</dd>
      ${st.stage1Deadline ? html`<dt>${T('Stage 1: ≤ 70°F by')}</dt><dd class="${now > st.stage1Deadline ? 'past' : ''}"><b>${fmtTime(st.stage1Deadline, loc.tz)}</b></dd>` : ''}
      <dt>${T(b.ambient ? 'Must be ≤ 41°F by' : 'Stage 2: ≤ 41°F by')}</dt><dd class="${now > st.finalDeadline ? 'past' : ''}"><b>${fmtTime(st.finalDeadline, loc.tz)}</b></dd>
    </dl>
    <p>${coolText(T, st)}. <small class="muted">${st.cite}</small></p>
    <table class="readings"><thead><tr><th>${T('Time')}</th><th>${T('Temp')}</th><th>${T('By')}</th></tr></thead><tbody>
      ${b.readings.map((r) => html`<tr><td>${fmtTime(r.at, loc.tz)}</td><td>${showT(r.temp, unitsOf(loc))}</td><td>${r.initials}</td></tr>`)}</tbody></table>
    ${closed ? html`<p class="muted">${T('Closed')} ${fmtDateTime(b.closed_at, loc.tz)}${b.corrective_action ? html`. ${T('Corrective action')}: ${T(b.corrective_action)}${b.note ? ` (${b.note})` : ''}` : ''}.</p>`
      : needCA ? html`<form method="post" action="/k/${k}/cooling/${b.id}/close" class="stack"><div class="flash fail">${T('Cooling deadline missed. Record what you did.')}</div>${caFields('cooling', values, true, T)}${initialsField(values, T)}<button class="btn big">${T('Close batch')}</button></form>`
      : html`<form method="post" class="stack" data-offline="1"><label>${T('New temperature')} °${unitsOf(loc)}<input name="temp" type="number" inputmode="decimal" step="any" required class="temp" autofocus></label>${initialsField(values, T)}<button class="btn big">${T('Add reading')}</button></form>`}
    <script type="module" src="/offline.js"></script>`),
  });
}

export function lockedPage(k) {
  return page({ title: 'Trial ended', nav: false, body: String(html`<div class="flash fail">This kitchen's free trial has ended. The owner can subscribe from their account to keep logging. <a href="/k/${k}">Back</a></div>`) });
}

export function todayPage({ loc, k, entries }) {
  return page({
    title: `Today | ${loc.name}`, nav: false,
    body: String(html`<header class="kbar"><a href="/k/${k}">← ${loc.name}</a></header><h1>Today's log</h1>${entriesTable(entries, loc.tz, false, unitsOf(loc))}`),
  });
}

export function entryWhat(e) {
  return [e.equipment_name, e.item, e.category && (COOK_CATEGORIES[e.category] || REHEAT_CATEGORIES[e.category] || (e.type === 'receive' && RECEIVING_CATEGORIES[e.category]))?.label, e.data && JSON.parse(e.data).supplier && `from ${JSON.parse(e.data).supplier}`].filter(Boolean).join(' · ');
}
export function entryValue(e, u = 'F') {
  if (e.type === 'sanitizer') { const d = e.data ? JSON.parse(e.data) : {}; return `${d.chemical || ''} ${d.ppm ?? ''} ppm${d.waterTemp != null && d.waterTemp !== '' ? `, water ${showT(d.waterTemp, u)}` : ''}`; }
  if (e.type === 'cleaning') return 'Done';
  return showT(e.temp, u);
}

export function entriesTable(entries, tz, withDate = true, u = 'F') {
  if (!entries.length) return html`<p class="muted">No entries.</p>`;
  return html`<table class="report"><thead><tr><th>${withDate ? 'Date/time' : 'Time'}</th><th>Log</th><th>What</th><th>Reading</th><th>Status</th><th>Limit / source</th><th>Corrective action</th><th>By</th></tr></thead><tbody>
    ${entries.map((e) => html`<tr class="${e.status}"><td>${withDate ? fmtDateTime(e.created_at, tz) : fmtTime(e.created_at, tz)}${e.synced_at ? html`<br><small class="muted">offline, synced ${fmtDateTime(e.synced_at, tz)}</small>` : ''}</td><td>${TYPE_LABEL[e.type] || e.type}</td><td>${entryWhat(e)}</td><td>${entryValue(e, u)}</td><td>${statusBadge(e.status)}</td><td><small>${e.limit_text || ''}${e.cite ? html`<br>${e.cite}` : ''}</small></td><td>${e.corrective_action || ''}${e.note ? html` <small>(${e.note})</small>` : ''}</td><td>${e.initials}</td></tr>`)}
  </tbody></table>`;
}

export function ownerDash({ loc, user, base, todayEntries, cooling, equipment, tasks, counts = { entries: 0, equipmentChecks: 0, cooling: 0 }, emailEnabled = false, billing, canLogNow, flash, now }) {
  const kurl = `${base}/k/${formatCode(loc.kitchen_token)}`;
  const limits = locLimits(loc);
  const checked = new Set(todayEntries.filter((e) => e.equipment_id).map((e) => e.equipment_id));
  const unchecked = equipment.filter((e) => e.kind !== 'hot_hold' && !checked.has(e.id));
  const overdue = cooling.filter((b) => coolingStatus({ startedAt: b.started_at, ambient: !!b.ambient, readings: b.readings }, now).status === 'fail');
  const missedFails = todayEntries.filter((e) => e.status === 'fail' && !e.corrective_action).length;
  const daysLeft = Math.max(0, Math.ceil((loc.trial_ends - now) / 86400_000));
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: loc.tz }).format(new Date(now));
  return page({
    title: `${loc.name} | ${BRAND}`,
    body: String(html`<h1>${loc.name}</h1>${flashBox(flash)}
    ${onboarding(loc, counts)}
    ${overdue.length ? html`<div class="flash fail">⏱️ ${overdue.length} cooling batch(es) missed a deadline: ${overdue.map((b) => b.item).join(', ')}. Staff must record a corrective action.</div>` : ''}
    ${unchecked.length ? html`<div class="flash warn">Not checked yet today: ${unchecked.map((u) => u.name).join(', ')}.</div>` : html`<div class="flash">All coolers and freezers checked today.</div>`}
    ${missedFails ? html`<div class="flash fail">${missedFails} out-of-range entries without a corrective action.</div>` : ''}
    <section class="card"><h2>Your kitchen link</h2>
      <p>Anyone with this link can add log entries (no login). Bookmark it on the kitchen phone or share it with your crew. Don't post it publicly.</p>
      <p class="kurl"><input readonly value="${kurl}" id="kurl" onclick="this.select()"> <button class="btn" type="button" onclick="navigator.clipboard.writeText(document.getElementById('kurl').value);this.textContent='Copied'">Copy</button> <a class="btn ghost" href="${kurl}">Open</a></p>
      <p><a class="btn ghost" href="/app/poster">Print a kitchen poster</a></p>
      <form method="post" action="/app/reset-link" onsubmit="return confirm('Old link will stop working. Continue?')"><button class="linkish">Reset link (if it was shared by mistake)</button></form></section>
    <section class="card"><h2>Inspection report</h2>
      <p><a href="/app/week">Week at a glance →</a></p><form action="/app/report" class="row"><label>From<input type="date" name="from" value="${today}"></label><label>To<input type="date" name="to" value="${today}"></label><button class="btn">View report</button></form></section>
    <section class="card"><h2>Today</h2>
      ${cooling.length ? html`<p><strong>${cooling.length}</strong> cooling batch(es) in progress.</p>` : ''}
      ${entriesTable(todayEntries, loc.tz, false, unitsOf(loc))}</section>
    <section class="card"><h2>Plan</h2>
      ${!billing.enabled ? html`<p>Billing is off on this server: logging is free and unlimited.</p>`
        : loc.plan_status === 'active' ? html`<p>Subscribed. Thank you!</p>${loc.stripe_customer ? html`<form method="post" action="/app/billing/portal"><button class="btn ghost">Manage billing</button></form>` : ''}`
        : html`<p>${canLogNow ? `Free trial: ${daysLeft} day(s) left.` : 'Your trial has ended. Records stay readable; subscribe to keep logging.'}</p><form method="post" action="/app/billing/checkout"><button class="btn">Subscribe: $19/month</button></form>`}</section>
    <section class="card"><h2>Coolers, freezers, hot holding</h2>
      <ul class="list">${equipment.map((e) => html`<li class="unit"><span>${e.name} <small class="muted">${TYPE_LABEL[e.kind]}</small></span><form method="post" action="/app/equipment/${e.id}/archive"><button class="linkish">Remove</button></form></li>`)}</ul>
      <form method="post" action="/app/equipment" class="row"><input name="name" placeholder="e.g. Prep table cooler" required maxlength="60"><select name="kind"><option value="cooler">Cooler</option><option value="freezer">Freezer</option><option value="hot_hold">Hot holding</option></select><button class="btn">Add</button></form></section>
    <section class="card"><h2>Cleaning tasks</h2>
      <ul class="list">${tasks.map((t) => html`<li class="unit"><span>${t.name}</span><form method="post" action="/app/tasks/${t.id}/archive"><button class="linkish">Remove</button></form></li>`)}</ul>
      <form method="post" action="/app/tasks" class="row"><input name="name" placeholder="New task" required maxlength="100"><button class="btn">Add</button></form></section>
    <section class="card"><h2>Local limits</h2>
      <p>Defaults follow the FDA Food Code 2022. You can make them stricter (for example a colder cooler target or hotter hot holding) but not looser than the Food Code. Changed limits are labelled "Local limit set by owner" on every record.</p>
      <form method="post" action="/app/limits" class="row">${Object.entries(OVERRIDE_BOUNDS).map(([key, b]) => html`<label>${b.label}<input type="number" name="${key}" min="${b.min}" max="${b.max}" step="1" value="${limits[key] ?? b.default}"></label>`)}<button class="btn">Save limits</button></form>
      ${Object.keys(limits).length ? html`<form method="post" action="/app/limits"><input type="hidden" name="reset" value="1"><button class="linkish">Reset to Food Code defaults</button></form>` : ''}</section>
    <section class="card"><h2>Settings</h2><form method="post" action="/app/settings" class="stack">
      <label>Business name<input name="name" value="${loc.name}" maxlength="80"></label>
      <label>Time zone<input name="tz" value="${loc.tz}"></label>
      <label class="check"><input type="checkbox" name="alerts" value="1" ${(() => { try { return JSON.parse(loc.settings || '{}').alerts !== false; } catch { return true; } })() ? raw('checked') : ''}> Email me when cooling misses a deadline or a cooler/freezer isn't checked by 2pm${emailEnabled ? '' : ' (email isn\'t set up on this server yet)'}</label>
      <label>Also send alerts to (up to 3 emails, e.g. your kitchen manager)<input name="alert_emails" maxlength="200" value="${(() => { try { return (JSON.parse(loc.settings || '{}').alertEmails || []).join(', '); } catch { return ''; } })()}" placeholder="manager@example.com"></label>
      <label>Temperature units<select name="units"><option value="F" ${unitsOf(loc) === 'F' ? raw('selected') : ''}>°F (Fahrenheit)</option><option value="C" ${unitsOf(loc) === 'C' ? raw('selected') : ''}>°C (Celsius)</option></select></label><button class="btn ghost">Save</button></form>
      <p class="muted">Signed in as ${user.email}.</p><form method="post" action="/logout"><button class="linkish">Log out</button></form></section>`),
  });
}

export function reportPage({ loc, from, to, entries, batches, generatedAt, equipment = [], today = to }) {
  const fails = entries.filter((e) => e.status === 'fail');
  const fixed = fails.filter((e) => e.corrective_action).length;
  return page({
    title: `Food safety records ${from} to ${to} | ${loc.name}`, bodyClass: 'report-page', nav: false,
    body: String(html`<p class="no-print"><a href="/app">← Back</a> · <button class="btn" onclick="window.print()">Print / save PDF</button> · <a class="btn ghost" href="/app/report.csv?from=${from}&to=${to}">Download CSV</a></p>
    <h1>${loc.name}: food safety records</h1>
    <p>${from === to ? from : `${from} to ${to}`} · generated ${fmtDateTime(generatedAt, loc.tz)} (${loc.tz})</p>
    <p class="summary">${entries.length} log entries · ${fails.length} out of range · ${fixed} with corrective action recorded · ${batches.length} cooling batches</p>
    ${unitSummary(entries, unitsOf(loc))}
    ${missedDays({ loc, from, to, today, entries, equipment })}
    <h2>Log entries</h2>${entriesTable(entries, loc.tz, true, unitsOf(loc))}
    <h2>Cooling</h2>
    ${batches.length ? html`<table class="report"><thead><tr><th>Started</th><th>Food</th><th>Readings</th><th>Result</th><th>Corrective action</th></tr></thead><tbody>
      ${batches.map((b) => html`<tr class="${b._status}"><td>${fmtDateTime(b.started_at, loc.tz)} (${b.initials})</td><td>${b.item}${b.ambient ? ' (room-temp ingredients)' : ''}</td><td>${b.readings.map((r) => `${fmtTime(r.at, loc.tz)} ${showT(r.temp, unitsOf(loc))} ${r.initials}`).join(' → ')}</td><td>${statusBadge(b._status)}</td><td>${b.corrective_action || ''}${b.note ? ` (${b.note})` : ''}</td></tr>`)}</tbody></table>` : html`<p class="muted">No cooling batches.</p>`}
    <p class="source">Limits: ${EDITION}; section shown per entry. Cooling: §3-501.14 (${fmtF(135)} → ${fmtF(70)} in 2 h, → ${fmtF(41)} in 6 h total). ${LOCAL_NOTE}</p>`),
  });
}

export function posterPage({ loc, kurl }) {
  return page({
    title: `Kitchen poster | ${loc.name}`, nav: false, bodyClass: 'poster-page',
    body: String(html`<p class="no-print"><a href="/app">← Back</a> · <button class="btn" onclick="window.print()">Print poster</button></p>
    <section class="poster">
      <h1>${loc.name}: food safety log</h1>
      <p class="poster-lead">Log temps on your phone. No login, just your initials.</p>
      <p class="poster-url">${kurl}</p>
      <ol><li>Open the link above (bookmark it on the line phone).</li><li>Tap what you're checking: cooler, cooking, cooling, sanitizer…</li><li>Enter the temperature and your initials. If it's red, write what you did.</li></ol>
      <table class="ref"><tbody>
        <tr><td>Cold holding</td><td><b>41°F or below</b></td></tr><tr><td>Hot holding</td><td><b>135°F or above</b></td></tr>
        <tr><td>Cook poultry / reheat leftovers</td><td><b>165°F</b></td></tr><tr><td>Cook ground meat</td><td><b>155°F</b></td></tr>
        <tr><td>Cook steaks, pork, fish, eggs to order</td><td><b>145°F</b></td></tr>
        <tr><td>Cooling</td><td><b>135→70°F in 2 h, →41°F in 6 h total</b></td></tr>
        <tr><td>Chlorine sanitizer</td><td><b>50–100 ppm (max 200)</b></td></tr></tbody></table>
      <p class="source">${EDITION}. ${LOCAL_NOTE} Keep this link private: anyone with it can add entries.</p>
    </section>`),
  });
}

function onboarding(loc, counts) {
  let seen = {};
  try { seen = JSON.parse(loc.settings || '{}').seen || {}; } catch {}
  const steps = [
    [seen.poster, 'Print the kitchen poster and put it by the cooler', '/app/poster'],
    [counts.equipmentChecks > 0, 'Log your first cooler or freezer check (open the kitchen link on your phone)', null],
    [counts.cooling > 0 || counts.entries > 1, 'Log a cooking temp or start a cooling batch', null],
    [seen.report, 'Open the inspection report to see what an inspector would see', '/app/report'],
  ];
  const done = steps.filter((s) => s[0]).length;
  if (done === steps.length) return '';
  return html`<section class="card onboard"><h2>Get set up (${done}/${steps.length})</h2><ol>${steps.map(([ok, text, href]) => html`<li class="${ok ? 'done' : ''}">${ok ? '✅ ' : ''}${href && !ok ? html`<a href="${href}">${text}</a>` : text}</li>`)}</ol></section>`;
}

// Week at a glance: one row per check type / unit, one column per day.
export function weekPage({ loc, days, equipment, entries, batches, prev, next }) {
  const dayOf = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: loc.tz }).format(new Date(ms));
  const worst = (list) => (list.some((e) => e.status === 'fail') ? 'fail' : list.some((e) => e.status === 'warn') ? 'warn' : 'ok');
  const rows = [
    ...equipment.filter((e) => e.kind !== 'hot_hold').map((u) => ({ label: u.name, pick: (d) => entries.filter((e) => e.equipment_id === u.id && dayOf(e.created_at) === d), need: 2 })),
    ...[['hot_hold', 'Hot holding'], ['cold_hold', 'Cold holding'], ['cook', 'Cooking'], ['reheat', 'Reheating'], ['receive', 'Receiving'], ['sanitizer', 'Sanitizer'], ['cleaning', 'Cleaning tasks']]
      .map(([type, label]) => ({ label, pick: (d) => entries.filter((e) => e.type === type && dayOf(e.created_at) === d), need: 0 })),
    { label: 'Cooling batches', pick: (d) => batches.filter((b) => dayOf(b.started_at) === d).map((b) => ({ status: b._status === 'fail' ? 'fail' : 'ok' })), need: 0 },
  ];
  const head = (d) => new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  return page({
    title: `Week at a glance | ${loc.name}`,
    body: String(html`<p class="no-print"><a href="/app">← Back</a></p><h1>Week at a glance</h1>
    <p class="row no-print"><a class="btn ghost" href="/app/week?start=${prev}">← Previous week</a> <a class="btn ghost" href="/app/week?start=${next}">Next week →</a> <a class="btn" href="/app/report?from=${days[0]}&to=${days[6]}">Full report for this week</a></p>
    <p class="muted">Number of entries per day. We suggest checking coolers and freezers at least twice a day (opening and closing); fewer shows in yellow. The Food Code doesn't set a frequency, but your inspector may. Red means something was out of range.</p>
    <div class="weekwrap"><table class="week"><thead><tr><th></th>${days.map((d) => html`<th>${head(d)}</th>`)}</tr></thead><tbody>
      ${rows.map((r) => html`<tr><th>${r.label}</th>${days.map((d) => {
        const list = r.pick(d);
        const before = d < dayOf(loc.created_at);
        const cls = list.length ? worst(list) : (r.need && !before ? 'missing' : 'none');
        const short = r.need && list.length > 0 && list.length < r.need && cls === 'ok' ? 'warn' : cls;
        return html`<td class="cell ${short}">${list.length || (r.need && !before ? '0' : '·')}</td>`;
      })}</tr>`)}
    </tbody></table></div>`),
  });
}

export const FAQ = [
  ['Do my cooks need an account or an app?', 'No. You get a private kitchen link (a short code like /k/QPUX-BJFV). Anyone with it can log from their own phone with their initials. Nothing to install; it can be added to the home screen.'],
  ['What happens if there is no signal in the walk-in?', 'The entry is saved on the phone and sent automatically when the signal comes back. The report shows it was entered offline and when it synced.'],
  ['Where do the temperature limits come from?', 'From the FDA Food Code 2022, with the section number shown on every reading. If your health department or your own policy is stricter, you can tighten the cold holding, hot holding and freezer limits; they are labelled as local limits. Limits cannot be loosened below the Food Code.'],
  ['Will this pass my health inspection?', 'TempLog helps you keep complete, readable records with corrective actions, which is what inspectors ask to see. It is a record-keeping tool, not food-safety advice: your inspector and local code decide what is required.'],
  ['Do I need temperature sensors?', 'No. TempLog works with the probe thermometer you already have.'],
  ['What happens to my records if I cancel?', 'They stay readable and exportable (PDF and CSV). Only new logging stops.'],
  ['Does it work for food trucks and caterers?', 'Yes. It is built for one location with a small crew: food trucks, carts, caterers, cafés and independent restaurants.'],
];

function faqSection() {
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return html`<section class="faq"><h2>Questions</h2>${FAQ.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}
  <script type="application/ld+json">${raw(JSON.stringify(ld).replace(/</g, '\\u003c'))}</script></section>`;
}

// Report header: one row per cooler/freezer with count, min, max and out-of-range readings.
function unitSummary(entries, u) {
  const by = new Map();
  for (const e of entries) {
    if (!e.equipment_id || e.temp == null) continue;
    const r = by.get(e.equipment_id) || { name: e.equipment_name, type: e.type, n: 0, min: Infinity, max: -Infinity, fails: 0, fixed: 0 };
    r.n++; r.min = Math.min(r.min, e.temp); r.max = Math.max(r.max, e.temp);
    if (e.status === 'fail') { r.fails++; if (e.corrective_action) r.fixed++; }
    by.set(e.equipment_id, r);
  }
  if (!by.size) return '';
  return html`<h2>Coolers and freezers</h2><table class="report summary-table"><thead><tr><th>Unit</th><th>Readings</th><th>Lowest</th><th>Highest</th><th>Out of range</th></tr></thead><tbody>
    ${[...by.values()].map((r) => html`<tr class="${r.fails ? 'fail' : ''}"><td>${r.name}</td><td>${r.n}</td><td>${showT(r.min, u)}</td><td>${showT(r.max, u)}</td><td>${r.fails ? `${r.fails} (${r.fixed} with corrective action)` : '0'}</td></tr>`)}
  </tbody></table>`;
}

function catLabel(T, key, english) { const x = T(`cat:${key}`); return x.startsWith('cat:') ? english : x; }
function langLink(loc, k, back) {
  const es = langOf(loc) === 'es';
  return html`<a class="lang" href="/k/${k}/lang?to=${es ? 'en' : 'es'}&back=${encodeURIComponent(back)}" lang="${es ? 'en' : 'es'}">${es ? 'English' : 'Español'}</a>`;
}

// Days in the range (since signup, up to today) where a cooler/freezer has no reading at all.
function missedDays({ loc, from, to, today, entries, equipment }) {
  const units = equipment.filter((e) => e.kind !== 'hot_hold');
  if (!units.length) return '';
  const dayOf = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: loc.tz }).format(new Date(ms));
  const start = [from, dayOf(loc.created_at)].sort()[1];
  const end = [to, today].sort()[0];
  const seen = new Set(entries.filter((e) => e.equipment_id).map((e) => `${dayOf(e.created_at)}|${e.equipment_id}`));
  const rows = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const miss = units.filter((u) => !seen.has(`${d}|${u.id}`));
    if (miss.length) rows.push([d, miss.map((u) => u.name).join(', ')]);
  }
  if (start > end) return '';
  if (!rows.length) return html`<p class="muted">Every cooler and freezer has at least one reading on every day in this range.</p>`;
  return html`<h2>Days with no reading</h2><table class="report"><thead><tr><th>Date</th><th>No reading logged for</th></tr></thead><tbody>
    ${rows.map(([d, names]) => html`<tr><td>${d}</td><td>${names}</td></tr>`)}</tbody></table>`;
}
