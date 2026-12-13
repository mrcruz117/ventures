import { plan, SPEEDS, defaultSetting, SETTINGS } from './engine.js';
import { manualFor, STATE_NAMES } from './states.js';
import { crewSummaryEs } from './es.js';
import { PHASE_FIELDS, MAX_PHASES, phaseChanges, inputFrom, planKey, combinedKey, encodePhases, decodePhases } from './phases.js';

export { planKey };

// Paid mode is switched on by the server (/api/config) once Stripe is set up. Until a plan is
// bought, its sheet carries a watermark and the print button becomes a buy button.
let paidMode = false;
let priceCents = 2900;

const form = document.getElementById('form');
const sheet = document.getElementById('sheet');
const errorsEl = document.getElementById('errors');
const tabsEl = document.getElementById('phasetabs');
let phases = [];
let cur = 0;
const speedSel = form.elements.speed;

for (const s of SPEEDS) speedSel.add(new Option(`${s} mph`, s));
for (const [code, name] of Object.entries(STATE_NAMES)) form.elements.state.add(new Option(name, code));
speedSel.value = '35';

const FIELDS = ['state', 'setting', 'speed', 'road', 'closure', 'detour', 'walkwayInRoad', 'minorStreet', 'pilotCar', 'encroach', 'side', 'laneWidth', 'shoulderWidth', 'workLength', 'night', 'label', 'spanish', 'company', 'location', 'dates', 'permit', 'phone'];

function tokens() {
  try { return JSON.parse(localStorage.getItem('coneplan.tokens') || '{}'); } catch { return {}; }
}
function saveToken(key, token) {
  const t = tokens();
  t[key] = token;
  try { localStorage.setItem('coneplan.tokens', JSON.stringify(t)); } catch { /* private mode: unlock lasts this page only */ }
  sessionTokens[key] = token;
}
const sessionTokens = {};
const unlocked = (key) => !paidMode || Boolean(tokens()[key] || sessionTokens[key]);

function writeHash(input) {
  const q = new URLSearchParams();
  for (const f of FIELDS) {
    const v = input[f];
    if (v === '' || v === false) continue;
    q.set(f, v === true ? '1' : v);
  }
  if (phases.length > 1) { q.set('ph', encodePhases(phases)); q.set('cur', String(cur)); }
  history.replaceState(null, '', `${location.pathname}${location.search}#${q}`);
}

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  for (const f of FIELDS) {
    if (!q.has(f)) continue;
    const el = form.elements[f];
    if (el instanceof RadioNodeList) { for (const r of el) r.checked = r.value === q.get(f); }
    else if (el.type === 'checkbox') el.checked = q.get(f) === '1';
    else el.value = q.get(f);
  }
  const saved = decodePhases(q.get('ph'));
  if (saved.length > 1) {
    phases = saved;
    cur = Math.min(Math.max(Number(q.get('cur')) || 0, 0), phases.length - 1);
    loadPhase(phases[cur]);
  } else {
    phases = [phaseOf(formRaw())];
    cur = 0;
  }
}

function formRaw() {
  const raw = {};
  for (const f of FIELDS) {
    const el = form.elements[f];
    raw[f] = el.type === 'checkbox' ? el.checked : el.value;
  }
  return raw;
}

function phaseOf(raw) {
  const p = {};
  for (const f of PHASE_FIELDS) p[f] = raw[f];
  return p;
}

function loadPhase(p) {
  for (const f of PHASE_FIELDS) {
    const el = form.elements[f];
    if (el instanceof RadioNodeList) { if (p[f] !== undefined) for (const r of el) r.checked = r.value === p[f]; }
    else if (el.type === 'checkbox') el.checked = Boolean(p[f]);
    else if (p[f] !== undefined) el.value = p[f];
  }
}

async function buy(key) {
  const btn = sheet.querySelector('button.print');
  btn.disabled = true;
  btn.textContent = 'Opening checkout…';
  try {
    const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planKey: key, hash: location.hash }) });
    const j = await r.json();
    if (!r.ok || !j.url) throw new Error(j.error || 'checkout failed');
    location.href = j.url;
  } catch (e) {
    btn.disabled = false;
    btn.textContent = 'Checkout failed. Try again';
  }
}

const ft = (n) => `${Math.round(n).toLocaleString('en-US')} ft`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function readInput() {
  return inputFrom(formRaw());
}

function syncVisibility(input) {
  const show = (key, on) => { for (const el of form.querySelectorAll(`[data-for="${key}"]`)) el.hidden = !on; };
  const walk = input.closure === 'sidewalk';
  show('shoulder', input.closure === 'shoulder');
  show('sidewalk', walk);
  show('walkway', walk && input.detour === 'walkway');
  show('side', !(input.road === 'two-lane' && input.closure === 'lane'));
  show('road', !walk);
  show('minor', input.closure === 'lane' && input.road === 'two-lane');
  show('pilot', input.closure === 'lane' && input.road === 'two-lane' && !form.elements.minorStreet.checked);
  show('encroach', input.closure === 'shoulder' && input.road === 'two-lane');
  show('lane', !walk);
}

// ---------- drawing ----------

function diagram(p) {
  const W = 1000;
  const laneH = 34;
  const twoLane = p.input.road === 'two-lane';
  const shoulder = p.input.closure === 'shoulder';
  const lanesOurs = twoLane ? 1 : 2;
  const lanesOpp = twoLane ? 1 : 0;
  const top = 70;
  const shoulderH = 20;
  // Lanes drawn top to bottom: opposing lanes (if any), then our lanes. Our right side is the bottom.
  const roadTop = top + shoulderH;
  const nLanes = lanesOurs + lanesOpp;
  const roadBottom = roadTop + nLanes * laneH;
  const H = roadBottom + shoulderH + 152;

  // Segment widths are compressed (not to scale); labels carry the real distances.
  const segs = [
    { key: 'signs', len: p.signs[0].distanceBeforeTaper },
    { key: 'taper', len: p.upstreamTaper },
    { key: 'buffer', len: p.buffer },
    { key: 'work', len: p.workLength },
    { key: 'down', len: p.downstreamTaper },
    { key: 'end', len: 150 },
  ];
  const raw = segs.map((s) => Math.max(70, Math.min(s.key === 'signs' ? 240 : 320, Math.sqrt(s.len) * 6)));
  const total = raw.reduce((a, b) => a + b, 0);
  const left = 30;
  const usable = W - 2 * left;
  let x = left;
  for (let i = 0; i < segs.length; i++) {
    segs[i].x0 = x;
    x += (raw[i] / total) * usable;
    segs[i].x1 = x;
  }
  const seg = Object.fromEntries(segs.map((s) => [s.key, s]));

  // Which strip is closed (y range), and which edge the taper starts from.
  let closedTop, closedBottom, startEdge;
  if (shoulder) {
    const enc = Math.round(laneH * (p.encroach || 0) / p.input.laneWidth);
    if (p.side === 'right') { closedTop = roadBottom - enc; closedBottom = roadBottom + shoulderH; startEdge = closedBottom; }
    else { closedTop = twoLane ? top : roadTop + lanesOpp * laneH - shoulderH; closedBottom = closedTop + shoulderH + enc; startEdge = closedTop; }
  } else if (twoLane || p.side === 'right') {
    closedTop = roadBottom - laneH; closedBottom = roadBottom; startEdge = roadBottom;
  } else {
    closedTop = roadTop + lanesOpp * laneH; closedBottom = closedTop + laneH; startEdge = closedTop;
  }
  const innerEdge = startEdge === closedBottom ? closedTop : closedBottom;

  const parts = [];
  const add = (s) => parts.push(s);

  // shoulders and road
  add(`<rect x="0" y="${top}" width="${W}" height="${roadBottom + shoulderH - top}" fill="var(--shoulder)"/>`);
  add(`<rect x="0" y="${roadTop}" width="${W}" height="${nLanes * laneH}" fill="var(--asphalt)"/>`);
  add(`<line x1="0" x2="${W}" y1="${roadTop}" y2="${roadTop}" stroke="var(--paint)" stroke-width="2"/>`);
  add(`<line x1="0" x2="${W}" y1="${roadBottom}" y2="${roadBottom}" stroke="var(--paint)" stroke-width="2"/>`);
  for (let i = 1; i < nLanes; i++) {
    const y = roadTop + i * laneH;
    const isCenter = twoLane && i === lanesOpp;
    add(isCenter
      ? `<line x1="0" x2="${W}" y1="${y - 2}" y2="${y - 2}" stroke="var(--yellow)" stroke-width="2"/><line x1="0" x2="${W}" y1="${y + 2}" y2="${y + 2}" stroke="var(--yellow)" stroke-width="2"/>`
      : `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--paint)" stroke-width="2" stroke-dasharray="14 18"/>`);
  }
  if (!twoLane) add(`<text x="${W / 2}" y="${top + 14}" text-anchor="middle" class="small onroad">Median side</text>`);

  // traffic arrows
  const ourLaneMid = (i) => roadTop + (lanesOpp + i) * laneH + laneH / 2;
  for (let i = 0; i < lanesOurs; i++) add(arrow(left + 6, ourLaneMid(i), 1));
  if (twoLane) add(arrow(W - left - 6, roadTop + laneH / 2, -1));

  // closed area
  const cx0 = seg.taper.x0, cx1 = seg.down.x1;
  add(`<polygon points="${cx0},${startEdge} ${seg.taper.x1},${innerEdge} ${seg.down.x0},${innerEdge} ${cx1},${startEdge}" fill="url(#hatch)"/>`);
  add(`<rect x="${seg.work.x0}" y="${Math.min(closedTop, closedBottom) + 5}" width="${seg.work.x1 - seg.work.x0}" height="${Math.abs(closedBottom - closedTop) - 10}" rx="4" fill="var(--work)"/>`);
  add(`<text x="${(seg.work.x0 + seg.work.x1) / 2}" y="${(closedTop + closedBottom) / 2 + 4}" text-anchor="middle" class="worklabel">WORK</text>`);

  // cones along taper, tangent, downstream taper
  const cones = [];
  const nT = 6;
  for (let i = 0; i <= nT; i++) cones.push([cx0 + (seg.taper.x1 - cx0) * (i / nT), startEdge + (innerEdge - startEdge) * (i / nT)]);
  for (let xx = seg.taper.x1 + 14; xx < seg.down.x0; xx += 16) cones.push([xx, innerEdge]);
  for (let i = 0; i <= 3; i++) cones.push([seg.down.x0 + (cx1 - seg.down.x0) * (i / 3), innerEdge + (startEdge - innerEdge) * (i / 3)]);
  for (const [cx, cy] of cones) add(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.4" fill="var(--cone)" stroke="#fff" stroke-width="1"/>`);

  // arrow board
  if (p.arrowBoard !== 'none') {
    add(`<rect x="${cx0 + 6}" y="${startEdge === roadBottom ? roadBottom + 2 : top + 2}" width="26" height="14" rx="2" fill="#111"/><text x="${cx0 + 19}" y="${(startEdge === roadBottom ? roadBottom + 2 : top + 2) + 11}" text-anchor="middle" class="ab">${p.side === 'right' ? '◀' : '▶'}</text>`);
  }

  // flaggers
  if (p.flaggers) {
    add(flagger(cx0 - 26, roadBottom + shoulderH + 2));
    add(flagger(cx1 + 26, top - 14));
  }

  // signs (our direction, below the road on the right side or above for left)
  const signY = (p.side === 'left' && !twoLane) ? top - 34 : roadBottom + shoulderH + 4;
  const sx = (dist) => cx0 - (dist / p.signs[0].distanceBeforeTaper) * (cx0 - seg.signs.x0 - 10);
  for (const s of p.signs) add(signGlyph(sx(s.distanceBeforeTaper), signY, s.code));
  add(signGlyph((seg.end.x0 + seg.end.x1) / 2, signY, 'G20-2', true));
  if (twoLane && (!shoulder || p.bothWays)) {
    // mirror set for opposing traffic, on the far side, read right to left
    const mx = (dist) => cx1 + (dist / p.signs[0].distanceBeforeTaper) * (W - left - 10 - cx1);
    for (const s of p.signs) add(signGlyph(mx(s.distanceBeforeTaper), top - 34, s.code));
  }

  // dimension line
  const dimY = H - 30;
  let k = 0;
  for (const s of segs) {
    if (s.key === 'end') continue;
    const label = { signs: 'Advance signs', taper: 'Taper', buffer: 'Buffer', work: 'Work area', down: 'Down taper' }[s.key];
    const len = s.key === 'signs' ? p.signs[0].distanceBeforeTaper : s.len;
    add(`<line x1="${s.x0}" x2="${s.x1}" y1="${dimY}" y2="${dimY}" stroke="var(--ink2)" stroke-width="1"/>`);
    add(`<line x1="${s.x0}" x2="${s.x0}" y1="${dimY - 6}" y2="${dimY + 6}" stroke="var(--ink2)"/><line x1="${s.x1}" x2="${s.x1}" y1="${dimY - 6}" y2="${dimY + 6}" stroke="var(--ink2)"/>`);
    add(`<text x="${(s.x0 + s.x1) / 2}" y="${dimY - 8}" text-anchor="middle" class="dim">${ft(len)}</text>`);
    const narrow = s.x1 - s.x0 < 95;
    add(`<text x="${(s.x0 + s.x1) / 2}" y="${dimY + 18 + (narrow && k++ % 2 ? 14 : 0)}" text-anchor="middle" class="small">${label}</text>`);
  }

  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Layout of the traffic control zone, not to scale" class="diagram">
  <defs><pattern id="hatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="var(--closed)"/><line x1="0" y1="0" x2="0" y2="8" stroke="var(--cone)" stroke-width="2" opacity=".55"/></pattern></defs>
  ${parts.join('\n')}
  <text x="4" y="14" class="small">Not to scale. Distances in feet. Traffic in the closed direction flows left to right.</text>
</svg>`;
}

function arrow(x, y, dir) {
  const l = 26 * dir;
  return `<line x1="${x}" x2="${x + l}" y1="${y}" y2="${y}" stroke="var(--paint)" stroke-width="2.5"/><polygon points="${x + l},${y - 5} ${x + l + 8 * dir},${y} ${x + l},${y + 5}" fill="var(--paint)"/>`;
}

function signGlyph(x, y, code, guide = false) {
  const s = 11;
  const shape = guide
    ? `<rect x="${x - s}" y="${y}" width="${2 * s}" height="${s + 3}" rx="2" fill="var(--sign)" stroke="#111" stroke-width="1.2"/>`
    : `<polygon points="${x},${y} ${x + s},${y + s} ${x},${y + 2 * s} ${x - s},${y + s}" fill="var(--sign)" stroke="#111" stroke-width="1.2"/>`;
  return `${shape}<text x="${x}" y="${y + 2 * s + 12}" text-anchor="middle" class="code">${code}</text>`;
}

function flagger(x, y) {
  return `<g><circle cx="${x}" cy="${y + 5}" r="4.5" fill="var(--cone)"/><rect x="${x - 4}" y="${y + 10}" width="8" height="11" rx="2" fill="var(--cone)"/><text x="${x}" y="${y + 32}" text-anchor="middle" class="code">Flagger</text></g>`;
}

function sidewalkDiagram(p) {
  const W = 1000, H = 370;
  const swH = 26, laneH = 34;
  const top = 74;
  const roadTop = top + swH, roadBottom = roadTop + 2 * laneH, botSw = roadBottom;
  const xL = 150, xR = 850; // cross streets
  const streetW = 70;
  const closedOnBottom = p.side !== 'left';
  const swY = closedOnBottom ? botSw : top;
  const farY = closedOnBottom ? top : botSw;
  const c0 = 330, c1 = 670;
  const parts = [];
  const add = (x) => parts.push(x);
  add(`<rect x="0" y="${top}" width="${W}" height="${swH}" fill="var(--shoulder)"/>`);
  add(`<rect x="0" y="${botSw}" width="${W}" height="${swH}" fill="var(--shoulder)"/>`);
  add(`<rect x="0" y="${roadTop}" width="${W}" height="${2 * laneH}" fill="var(--asphalt)"/>`);
  for (const x of [xL, xR]) {
    add(`<rect x="${x - streetW / 2}" y="${top - 40}" width="${streetW}" height="${H - 110}" fill="var(--asphalt)"/>`);
    const cx = x === xL ? x + streetW / 2 + 6 : x - streetW / 2 - 6;
    for (let k = 0; k < 8; k++) add(`<rect x="${cx - 7}" y="${roadTop + 2 + k * 8.4}" width="14" height="4" fill="var(--paint)"/>`);
  }
  add(`<line x1="0" x2="${W}" y1="${roadTop + laneH}" y2="${roadTop + laneH}" stroke="var(--yellow)" stroke-width="2"/>`);
  // closed sidewalk and work area
  add(`<rect x="${c0}" y="${swY}" width="${c1 - c0}" height="${swH}" fill="url(#hatch2)"/>`);
  add(`<rect x="${c0 + 40}" y="${swY + 4}" width="${c1 - c0 - 80}" height="${swH - 8}" rx="3" fill="var(--work)"/>`);
  add(`<text x="${(c0 + c1) / 2}" y="${swY + swH / 2 + 4}" text-anchor="middle" class="worklabel">WORK</text>`);
  for (const x of [c0, c1]) add(`<rect x="${x - 3}" y="${swY}" width="6" height="${swH}" fill="var(--cone)" stroke="#111"/>`);
  const signAt = (x, y, label) => `<rect x="${x - 13}" y="${y}" width="26" height="16" rx="2" fill="#fff" stroke="#111"/><text x="${x}" y="${y + 11}" text-anchor="middle" class="code" style="font-size:8px">R9</text><text x="${x}" y="${y + 28}" text-anchor="middle" class="code">${label}</text>`;
  const signY = closedOnBottom ? botSw + swH + 6 : top - 40;
  add(signAt(c0, signY, 'R9-9'));
  add(signAt(c1, signY, 'R9-9'));
  if (p.detour === 'other-side') {
    add(signAt(xL + streetW / 2 + 18, signY, 'R9-11a'));
    add(signAt(xR - streetW / 2 - 18, signY, 'R9-11a'));
    const y1 = swY + swH / 2, y2 = farY + swH / 2;
    const path = `M ${c0 - 20} ${y1} L ${xL + streetW / 2 + 6} ${y1} L ${xL + streetW / 2 + 6} ${y2} L ${xR - streetW / 2 - 6} ${y2} L ${xR - streetW / 2 - 6} ${y1} L ${c1 + 20} ${y1}`;
    add(`<path d="${path}" fill="none" stroke="var(--up, #2f8f4e)" stroke-width="3" stroke-dasharray="8 6"/>`);
    add(`<text x="${W / 2}" y="${farY + swH / 2 + 4}" text-anchor="middle" class="small onroad">Pedestrian detour</text>`);
  } else {
    const inRoad = p.input.walkwayInRoad;
    const wy = inRoad ? (closedOnBottom ? roadBottom - laneH / 2 - 8 : roadTop + laneH / 2 - 8) : swY + (closedOnBottom ? swH - 9 : 1);
    add(`<rect x="${c0 - 30}" y="${wy}" width="${c1 - c0 + 60}" height="${inRoad ? 16 : 8}" fill="#2f8f4e" opacity=".85"/>`);
    add(`<text x="${(c0 + c1) / 2}" y="${H - 4}" text-anchor="middle" class="small">Temporary walkway, 60 in (48 in min.)${inRoad ? ', separated from traffic' : ''}</text>`);
    if (inRoad) for (let x = c0 - 30; x <= c1 + 30; x += 22) add(`<circle cx="${x}" cy="${closedOnBottom ? wy - 4 : wy + 20}" r="3.4" fill="var(--cone)" stroke="#fff"/>`);
  }
  // dimension
  const dimY = H - 52;
  add(`<line x1="${c0}" x2="${c1}" y1="${dimY}" y2="${dimY}" stroke="var(--ink2)"/><line x1="${c0}" x2="${c0}" y1="${dimY - 6}" y2="${dimY + 6}" stroke="var(--ink2)"/><line x1="${c1}" x2="${c1}" y1="${dimY - 6}" y2="${dimY + 6}" stroke="var(--ink2)"/>`);
  add(`<text x="${(c0 + c1) / 2}" y="${dimY - 8}" text-anchor="middle" class="dim">${ft(p.workLength)}</text><text x="${(c0 + c1) / 2}" y="${dimY + 18}" text-anchor="middle" class="small">Closed sidewalk</text>`);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sidewalk closure layout, not to scale" class="diagram">
  <defs><pattern id="hatch2" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="var(--closed)"/><line x1="0" y1="0" x2="0" y2="8" stroke="var(--cone)" stroke-width="2" opacity=".55"/></pattern></defs>
  <text x="4" y="14" class="small">Not to scale. Orange bars: detectable barricades. Green: pedestrian route.</text>
  ${parts.join('\n')}
</svg>`;
}

// ---------- sheet ----------

function esBlock(p) {
  const es = crewSummaryEs(p);
  return `<section class="es" lang="es"><h3>Resumen para la cuadrilla</h3>
    <ul class="es-rows">${es.rows.map(([k, v]) => `<li><span>${esc(k)}</span> <b>${esc(v)}</b></li>`).join('')}</ul>
    <p class="small">Señales, en el orden en que las ven los conductores: ${es.signs.map(([c, w]) => `<b>${esc(c)}</b> ${esc(w)}`).join(' · ')}</p></section>`;
}

function sheetHTML(p, man, { idx, n, locked, current, changes }) {
  const i = p.input;
  const notes = man ? [man.line, ...(man.extra ? [man.extra] : []), ...p.notes] : p.notes;
  const tb = [
    ['Company', i.company], ['Location', i.location], ['Work dates', i.dates], ['Permit #', i.permit], ['Contact', i.phone],
  ];
  return `
  ${locked ? '<div class="watermark" aria-hidden="true">PREVIEW</div>' : ''}
  <header class="sheet-head">
    <div>
      <p class="eyebrow">${n > 1 ? `Phase ${idx + 1} of ${n}${i.label ? `: ${esc(i.label)}` : ''} · ` : ''}Temporary traffic control plan · MUTCD ${p.ta}</p>
      <h2>${esc(p.title)}</h2>
      <p class="meta">${p.kind === 'sidewalk'
        ? `Pedestrian plan · ${esc(SETTINGS[i.setting])} · ${i.speed} mph next to the work · ${p.side} side`
        : `${esc(SETTINGS[i.setting])} · ${i.speed} mph posted · ${i.laneWidth} ft lanes`}${i.night ? ' · night work' : ''}</p>
      ${changes ? `<p class="meta changes">${changes.length ? `Changes from phase ${idx}: ${esc(changes.join('; '))}.` : `Same setup as phase ${idx}.`}</p>` : ''}
    </div>
    ${current ? `<div class="actions no-print">
      <button type="button" class="print">${locked ? `Get the clean PDF · $${(priceCents / 100).toFixed(0)}` : 'Print / save PDF'}</button>
      ${locked ? '<p class="small">One plan, no subscription. Preview free.</p>' : ''}
      <button type="button" class="link copy">Copy link to this plan</button>
    </div>` : ''}
  </header>

  <dl class="titleblock">${tb.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v) || '<span class="blank"></span>'}</dd></div>`).join('')}</dl>

  <div class="diagram-wrap">${p.kind === 'sidewalk' ? sidewalkDiagram(p) : diagram(p)}</div>

  <div class="cols">
    <section>
      <h3>Distances</h3>
      <table class="t dist">
        <tbody>${p.measurements.map((m) => `<tr><th>${esc(m.label)}</th><td class="num">${typeof m.value === 'number' ? ft(m.value) : esc(m.value)}</td><td class="how">${esc(m.how)}</td></tr>`).join('')}</tbody>
      </table>
      ${p.kind === 'sidewalk' ? `<h3>Signs</h3>
      <table class="t signs">
        <tbody>${p.signs.map((s) => `<tr><th>${s.code}</th><td>${esc(s.text)}</td><td>${esc(s.where)}</td></tr>`).join('')}</tbody>
      </table>` : `<h3>Signs, in the order drivers meet them</h3>
      <table class="t signs">
        <tbody>${p.signs.map((s) => `<tr><th>${s.code}</th><td>${esc(s.text)}</td><td class="num">${ft(s.distanceBeforeTaper)} before the taper</td></tr>`).join('')}
        <tr><th>G20-2</th><td>END ROAD WORK</td><td class="num">past the downstream taper</td></tr></tbody>
      </table>`}
    </section>
    <section>
      <h3>Bring</h3>
      <table class="t">
        <tbody>${p.equipment.map((e) => `<tr><td class="num qty">${e.qty}</td><td>${esc(e.item)}</td></tr>`).join('')}</tbody>
      </table>
      ${p.totalLength ? `<p class="small">Total zone length about ${ft(p.totalLength)}.</p>` : ''}
    </section>
    ${i.spanish ? esBlock(p) : ''}
    <section>
      <h3>Notes</h3>
      <ul class="notes">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    </section>
  </div>

  <footer class="sheet-foot">
    Based on MUTCD Part 6, typical application ${p.ta}${p.kind === 'sidewalk' ? ' (Figure 6P-28 in the 11th edition, 6H-28 in 2009) and the pedestrian provisions of Chapters 6D and 6K' : ''}, Chapters 6B and 6K of the 11th edition (2023, Rev. 1 2026), whose criteria match Tables 6C-1 to 6C-4 and Section 6F.63 of the 2009 edition. ${man && man.kind !== 'unknown' ? `In ${esc(man.name)}, check it against the ${esc(man.manual)}` : "Check your state's MUTCD edition or supplement"} and your permit agency's requirements; some require a certified technician's or engineer's signature. The user is responsible for site conditions, sight distance, driveways and intersections within the zone. Made with ConePlan.
  </footer>`;
}

let tabsHTML = '';
function renderTabs() {
  if (!tabsEl) return;
  const many = phases.length > 1;
  const html = `${many ? phases.map((ph, k) => `<button type="button" class="tab${k === cur ? ' on' : ''}" data-k="${k}" aria-pressed="${k === cur}">Phase ${k + 1}${ph.label ? ` · ${esc(ph.label)}` : ''}</button>`).join('') : '<span class="small">Work moves along the road?</span>'}
    ${phases.length < MAX_PHASES ? `<button type="button" class="link add">+ Add ${many ? 'a' : 'a second'} phase</button>` : ''}
    ${many ? '<button type="button" class="link remove">Remove this phase</button>' : ''}`;
  if (html !== tabsHTML) { tabsEl.innerHTML = html; tabsHTML = html; }
}

if (tabsEl) tabsEl.addEventListener('click', (ev) => {
  const b = ev.target.closest('button');
  if (!b) return;
  if (b.classList.contains('tab')) { cur = Number(b.dataset.k); loadPhase(phases[cur]); render(); }
  else if (b.classList.contains('add')) { phases.push({ ...phases[cur], label: '' }); cur = phases.length - 1; form.elements.label.value = ''; render(); form.elements.label.focus(); }
  else if (b.classList.contains('remove')) { phases.splice(cur, 1); cur = Math.max(0, cur - 1); loadPhase(phases[cur]); render(); }
});

function render() {
  const raw = formRaw();
  phases[cur] = phaseOf(raw);
  const shared = {};
  for (const [k, v] of Object.entries(raw)) if (!PHASE_FIELDS.includes(k)) shared[k] = v;
  const inputs = phases.map((ph) => inputFrom({ ...shared, ...ph }));
  const input = inputs[cur];
  syncVisibility(input);
  for (const el of form.querySelectorAll('[data-for="phases"]')) el.hidden = phases.length < 2;
  renderTabs();
  const plans = inputs.map((x) => plan(x));
  errorsEl.innerHTML = '';
  const p = plans[cur];
  if (p.errors) {
    errorsEl.innerHTML = p.errors.map((e) => `<li>${esc(e)}</li>`).join('');
    sheet.innerHTML = '<p class="empty">Fix the highlighted answers to see your plan.</p>';
    return;
  }
  const bad = plans.findIndex((x) => x.errors);
  if (bad !== -1) {
    errorsEl.innerHTML = plans[bad].errors.map((e) => `<li>Phase ${bad + 1}: ${esc(e)}</li>`).join('');
  }
  writeHash(input);
  const man = manualFor(input.state);
  const n = phases.length;
  const key = combinedKey(plans.map((x, k) => (x.errors ? inputs[k] : x.input)));
  const locked = !unlocked(key);
  sheet.innerHTML = plans.map((x, k) => (x.errors ? '' : `<div class="phase-page${k === cur ? '' : ' print-only'}">${sheetHTML(x, man, { idx: k, n, locked, current: k === cur, changes: k > 0 ? phaseChanges(inputs[k - 1], inputs[k]) : null })}</div>`)).join('');
  const btn = sheet.querySelector('button.print');
  if (bad !== -1) {
    btn.disabled = true;
    btn.textContent = `Fix phase ${bad + 1} first`;
  } else {
    btn.onclick = () => (locked ? buy(key) : window.print());
  }
  sheet.querySelector('button.copy').onclick = async (ev) => {
    try { await navigator.clipboard.writeText(location.href); ev.target.textContent = 'Link copied'; }
    catch { ev.target.textContent = 'Copy the address bar to share'; }
  };
}

form.elements.speed.addEventListener('change', () => {
  form.elements.setting.value = form.elements.setting.value === 'freeway' ? 'freeway' : defaultSetting(Number(form.elements.speed.value));
});
form.addEventListener('input', render);
form.addEventListener('change', render);

async function start() {
  try {
    const c = await (await fetch('/api/config')).json();
    paidMode = Boolean(c.paid);
    priceCents = c.priceCents || priceCents;
  } catch { /* static hosting: free mode */ }
  const params = new URLSearchParams(location.search);
  const sid = params.get('paid');
  if (paidMode && sid) {
    try {
      const r = await fetch(`/api/unlock?session_id=${encodeURIComponent(sid)}`);
      const j = await r.json();
      if (r.ok && j.token) saveToken(j.planKey, j.token);
    } catch { /* leave locked; the buyer can contact support */ }
    history.replaceState(null, '', `${location.pathname}${location.hash}`);
  }
  render();
}
readHash();
render();
start();
window.addEventListener('hashchange', () => { readHash(); render(); });
