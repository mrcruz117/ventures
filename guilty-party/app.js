{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SAMPLE = ['Maya', 'Jordan', 'Priya', 'Sam', 'Theo', 'Alex', 'Rosa', 'Kenji'];
const AV = ['#8a2a3c', '#2f5d62', '#a0522d', '#4b3b8f', '#1f6f50', '#9b3d74', '#3d5a99', '#7a5c1e', '#b0413e', '#2d6a8a', '#6b4e9b', '#5c7a29'];
let st = { view: 'home', theme: null, names: [], seed: 0, tab: 'guests', revealed: false, sheet: null, open: false };
try { const s = JSON.parse(localStorage.getItem('gp') || 'null'); if (s && s.names) st = { ...st, ...s, sheet: null, open: false }; } catch (e) {}
let game = null;
const BASE = 'https://claude.ai/artifact/LNuo9tcgefPSiYqBE49pwF';
const hex = s => Array.from(new TextEncoder().encode(s)).map(b => b.toString(16).padStart(2, '0')).join('');
const unhex = h => new TextDecoder().decode(new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16))));
const code = i => `card-${st.theme}-${st.seed.toString(36)}-${i}-${st.names.map(hex).join('z')}`;
let solo = null;
{
  const m = /^#card-(owl|pines|star)-([0-9a-z]+)-(\d+)-([0-9a-fz]+)$/.exec(location.hash);
  if (m) {
    const names = m[4].split('z').map(unhex);
    const g = names.length >= 6 && names.length <= 12 ? build(m[1], names, parseInt(m[2], 36)) : null;
    if (g && +m[3] < names.length) solo = { g, i: +m[3] };
  }
}
let toast = '';
const save = () => { try { localStorage.setItem('gp', JSON.stringify({ view: st.view === 'build' ? 'party' : st.view, theme: st.theme, names: st.names, seed: st.seed, tab: st.tab, revealed: st.revealed })); } catch (e) {} };

const ART = {
  owl: `<svg viewBox="0 0 400 170" aria-hidden="true"><rect width="400" height="170" fill="#1d1a2e"/><g fill="#e9b949"><path d="M200 170 L80 30 L320 30 Z" opacity=".12"/><path d="M200 170 L140 30 L260 30 Z" opacity=".14"/></g><g fill="none" stroke="#e9b949" stroke-width="3"><path d="M120 170 A80 80 0 0 1 280 170"/><path d="M140 170 A60 60 0 0 1 260 170"/><path d="M160 170 A40 40 0 0 1 240 170"/></g><g transform="translate(300 70)"><path d="M-22 0 L22 0 L0 30 Z" fill="#fbefe9" opacity=".9"/><rect x="-2" y="30" width="4" height="36" fill="#fbefe9" opacity=".9"/><rect x="-14" y="66" width="28" height="4" rx="2" fill="#fbefe9" opacity=".9"/><circle cx="6" cy="10" r="5" fill="#ff4f3a"/></g><g transform="translate(86 70)"><rect x="-3" y="22" width="6" height="74" fill="#8f87a8"/><rect x="-18" y="94" width="36" height="6" rx="3" fill="#8f87a8"/><path d="M-12 22 Q0 32 12 22" fill="none" stroke="#8f87a8" stroke-width="3"/><rect x="-11" y="-18" width="22" height="38" rx="11" fill="#e9b949"/><g stroke="#1d1a2e" stroke-width="2"><path d="M-11 -6 H11"/><path d="M-11 2 H11"/><path d="M-11 10 H11"/></g></g></svg>`,
  pines: `<svg viewBox="0 0 400 170" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2f4a"/><stop offset="1" stop-color="#4f6d8f"/></linearGradient></defs><rect width="400" height="170" fill="url(#sky)"/><path d="M0 120 L90 40 L170 110 L250 30 L400 130 V170 H0Z" fill="#c9d8e6"/><path d="M250 30 L285 55 L265 60 L250 50 L232 62Z" fill="#fff"/><path d="M90 40 L115 62 L98 64 L84 56Z" fill="#fff"/><path d="M0 140 Q200 110 400 145 V170 H0Z" fill="#f4f8fb"/><g fill="#173a2f"><path d="M40 150 L58 100 L76 150Z"/><path d="M330 152 L350 96 L370 152Z"/><path d="M360 156 L374 120 L388 156Z"/></g><g transform="translate(170 104)"><path d="M0 22 L35 0 L70 22Z" fill="#7a2e1f"/><rect x="6" y="22" width="58" height="30" fill="#5a3a26"/><rect x="16" y="30" width="12" height="10" fill="#ffcf6b"/><rect x="42" y="30" width="12" height="10" fill="#ffcf6b"/></g><g fill="#fff" opacity=".8"><circle cx="40" cy="30" r="2"/><circle cx="140" cy="20" r="1.6"/><circle cx="200" cy="60" r="2"/><circle cx="330" cy="40" r="1.6"/><circle cx="370" cy="80" r="2"/><circle cx="60" cy="80" r="1.6"/></g></svg>`,
  star: `<svg viewBox="0 0 400 170" aria-hidden="true"><rect width="400" height="170" fill="#0e0b24"/><circle cx="320" cy="150" r="90" fill="#e2745b"/><path d="M230 150 A90 90 0 0 1 410 150" fill="none" stroke="#ffb199" stroke-width="5" opacity=".6"/><ellipse cx="320" cy="140" rx="130" ry="16" fill="none" stroke="#f6d7a7" stroke-width="3" opacity=".7"/><g transform="translate(70 70) rotate(-12)"><path d="M0 20 Q60 -6 150 14 Q160 20 150 26 Q60 46 0 28Z" fill="#e8e4f2"/><path d="M0 28 Q60 46 150 26 Q60 34 0 28Z" fill="#a9a2c4"/><circle cx="50" cy="20" r="3" fill="#ffcf6b"/><circle cx="70" cy="19" r="3" fill="#ffcf6b"/><circle cx="90" cy="19" r="3" fill="#ffcf6b"/><path d="M0 18 L-24 12 L-24 34 L0 30Z" fill="#ff4f3a"/></g><g fill="#fff"><circle cx="30" cy="30" r="1.6"/><circle cx="120" cy="20" r="1.2"/><circle cx="210" cy="40" r="1.8"/><circle cx="260" cy="16" r="1.2"/><circle cx="380" cy="30" r="1.6"/><circle cx="40" cy="140" r="1.2"/><circle cx="170" cy="130" r="1.6"/></g></svg>`
};

const HERO = `<svg viewBox="0 0 360 250" role="img" aria-label="Party invitation cards with a wax seal"><defs><radialGradient id="spot" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#5a1a2b"/><stop offset="1" stop-color="#2a0a15" stop-opacity="0"/></radialGradient></defs><rect width="360" height="250" fill="url(#spot)"/><ellipse cx="180" cy="232" rx="130" ry="10" fill="#14040a" opacity=".7"/><g transform="translate(96 30) rotate(-14)"><rect width="120" height="170" rx="10" fill="#e9c9cf"/><rect x="10" y="10" width="100" height="150" rx="6" fill="none" stroke="#8a2a3c" stroke-width="1.5"/><text x="60" y="86" text-anchor="middle" font-family="DM Serif Display,serif" font-size="15" fill="#8a2a3c">The Heiress</text></g><g transform="translate(150 24) rotate(12)"><rect width="120" height="170" rx="10" fill="#f3ddd4"/><rect x="10" y="10" width="100" height="150" rx="6" fill="none" stroke="#8a2a3c" stroke-width="1.5"/><text x="60" y="86" text-anchor="middle" font-family="DM Serif Display,serif" font-size="15" fill="#8a2a3c">The Bandleader</text></g><g transform="translate(118 40)"><rect width="128" height="180" rx="10" fill="#fbefe9"/><rect x="10" y="10" width="108" height="160" rx="6" fill="none" stroke="#22100f" stroke-width="1.5"/><text x="64" y="52" text-anchor="middle" font-family="Inter,sans-serif" font-size="10" font-weight="600" fill="#8a5a62">YOU ARE</text><text x="64" y="80" text-anchor="middle" font-family="DM Serif Display,serif" font-size="22" fill="#22100f">The</text><text x="64" y="104" text-anchor="middle" font-family="DM Serif Display,serif" font-size="22" fill="#22100f">Magician</text><path d="M40 122 H88" stroke="#22100f" stroke-width="1"/><text x="64" y="140" text-anchor="middle" font-family="Inter,sans-serif" font-size="9" fill="#6b4a4f">Secret: do not show</text></g><g transform="translate(262 206)"><circle r="26" fill="#c8301f"/><circle r="26" fill="none" stroke="#a02314" stroke-width="5" stroke-dasharray="6 4"/><circle r="15" fill="#e0412d"/><text y="6" text-anchor="middle" font-family="DM Serif Display,serif" font-size="17" fill="#ffd9cf">GP</text></g></svg>`;

const VAULT = `<svg viewBox="0 0 150 150" aria-hidden="true"><rect x="22" y="40" width="106" height="96" rx="12" fill="#fbefe9"/><path d="M45 40 V28 A30 30 0 0 1 105 28 V40" fill="none" stroke="#fbefe9" stroke-width="12"/><circle cx="75" cy="80" r="11" fill="#2a0a15"/><path d="M70 86 L80 86 L84 112 L66 112Z" fill="#2a0a15"/></svg>`;

const av = (n, i) => `<span class="av" style="background:${AV[i % AV.length]}">${esc(n.charAt(0).toUpperCase())}</span>`;
const top = (back) => `<div class="top">${back ? `<button class="back" data-go="${back}">← Back</button>` : '<span></span>'}<span class="logo">Guilty <i>Party</i></span></div>`;

function home() {
  return `<div class="wrap hero">${top()}
  ${HERO}
  <h1>A murder mystery starring your friends</h1>
  <p class="lead">Add your guests. Get a whole party: characters, alibis, clues, a host script and a twist reveal. Ready in a minute.</p>
  <div class="how">
    <div><b>1</b><span>Pick a setting</span></div>
    <div><b>2</b><span>Type your guests' names</span></div>
    <div><b>3</b><span>Everyone gets a private card on their phone</span></div>
  </div>
  <button class="btn" data-go="theme">Plan my mystery night</button>
  <p class="fine">Every mystery is checked so exactly one guest can be the killer.</p>
  </div>`;
}

function themes() {
  return `<div class="wrap">${top('home')}
  <h2>Pick a setting</h2>
  <div class="themes">${Object.entries(THEMES).map(([k, t]) => `<button class="theme" data-theme="${k}">${ART[k]}<div><h3>${esc(t.name)}</h3><p>${esc(t.blurb)}</p></div></button>`).join('')}</div>
  </div>`;
}

function guests() {
  const n = st.names.length;
  return `<div class="wrap">${top('theme')}
  <h2>Who's coming?</h2>
  <p class="lead">6 to 12 guests. Everyone is a suspect, and one of them did it.</p>
  <form class="add" id="addf"><input id="nm" autocomplete="off" placeholder="Guest's first name" maxlength="16" ${n >= 12 ? 'disabled' : ''} aria-label="Guest name"><button type="submit" ${n >= 12 ? 'disabled' : ''}>Add</button></form>
  <div class="chips">${st.names.map((x, i) => `<span class="chip">${esc(x)}<button data-del="${i}" aria-label="Remove ${esc(x)}">×</button></span>`).join('')}</div>
  <div class="count"><span>${n} of 12 guests</span>${n ? '' : '<button class="link" id="sample" type="button">Use sample guests</button>'}</div>
  <div class="meter"><i style="width:${Math.min(100, n / 12 * 100)}%"></i></div>
  <button class="btn" id="go" ${n < 6 ? 'disabled' : ''}>${n < 6 ? `Add ${6 - n} more to start` : 'Build my mystery'}</button>
  </div>`;
}

function building() {
  return `<div class="wrap">${top()}
  <h2>Building your crime</h2>
  <p class="lead">Testing every guest as the killer. Only one story can survive.</p>
  <div class="lineup">${st.names.map((x, i) => `<div class="sus" id="s${i}">${esc(x)}</div>`).join('')}</div>
  <p class="status" id="stat">Writing alibis…</p>
  </div>`;
}

function party() {
  const T = THEMES[st.theme];
  const g = game;
  const tabs = [['guests', 'Guests'], ['night', 'The night'], ['reveal', 'Reveal']];
  let body = '';
  if (st.tab === 'guests') {
    body = `<p class="note">Tap Send to copy a guest's private link, then paste it in a message to them. Only their own card opens.</p>
    ${g.names.map((x, i) => `<div class="grow"><button class="guest" data-card="${i}">${av(x, i)}<span><b>${esc(x)}</b><span>${esc(g.cast[i].title)}</span></span></button><button class="send" data-send="${i}">${toast === i ? 'Copied' : 'Send'}</button></div>`).join('')}
    <div class="row"><button class="ghost" data-go="guests">Edit guests</button><button class="ghost" id="reroll">New mystery</button></div>`;
  } else if (st.tab === 'night') {
    const c = g.counts;
    const n = g.names.length;
    body = `<div class="narrow"><h3>Who could still have done it</h3>
      <div class="bars">${[['Start', n], ['Round 1', c[0]], ['Round 2', c[1]], ['Round 3', c[2]]].map(([l, v]) => `<div class="bar"><span>${l}</span><div><i style="width:${v / n * 100}%"></i></div><b>${v}</b></div>`).join('')}</div>
      <p class="note" style="margin:12px 0 0">The clues are timed so the room narrows it down together. Only one guest fits them all.</p></div>
      ${steps(T, g).map(s => `<div class="step"><span class="dot"></span><h3>${s.h}</h3><p>${s.p}</p>${s.read ? `<div class="read"><small>Read aloud</small>${s.read}</div>` : ''}</div>`).join('')}`;
  } else {
    if (!st.revealed) {
      body = `<div class="vault">${VAULT}<h3>The answer is sealed</h3><p>Open this only after everyone has named a suspect.</p><button class="btn" id="reveal">Reveal the killer</button></div>`;
    } else {
      const s = solution(g);
      body = `<div class="killer"><div class="kicker">The killer</div><h2>${esc(s.killer)}, ${esc(s.title.replace(/^The /,'the '))}</h2><p>In ${esc(s.room)}, at ${esc(T.time)}: ${esc(s.how)}.</p><p>From ${esc(s.killer)}'s card: “${esc(s.motive)}”</p></div>
      <h3>How to solve it</h3>
      <div class="chain">${s.steps.map(x => `<div>${esc(x)}</div>`).join('')}<div>${esc(s.killer)} lied, had ${esc(g.item.key)}, and nobody puts them anywhere else. Case closed.</div></div>
      <h3>Why everyone else is clear</h3>
      <div class="clear">${s.cleared.map(x => `<div><b>${esc(x.name)}</b><span>${esc(x.why)}</span></div>`).join('')}</div>
      <div class="row"><button class="ghost" id="hide">Seal it again</button></div>`;
    }
  }
  return `<div class="band"><div class="in">${top('guests')}<div class="kicker">${g.names.length} guests · ${esc(T.dress.split(':')[0])} dress</div><h2>${esc(T.name)}</h2>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${st.tab === k}" data-tab="${k}">${l}</button>`).join('')}</div></div></div>
  <div class="wrap">${body}</div>`;
}

function steps(T, g) {
  return [
    { h: 'Before the party', p: `Send each guest their card. Dress code: ${esc(T.dress)}.` },
    { h: 'Round 1 · The body', p: 'Read this, then everyone introduces their character and gives their alibi.', read: esc(T.open) },
    { h: 'Round 2 · The evidence', p: 'Read this, then guests share the Round 2 lines on their cards.', read: `${esc(T.victim)} died in ${esc(g.room)} at ${esc(T.time)}. Cause: ${esc(g.item.how)}.` },
    { h: 'Round 3 · Secrets', p: 'Guests share their last clues. Secrets come out. Let the arguing run.' },
    { h: 'Accuse', p: 'Everyone writes down one name. Then open Reveal and read it out, step by step.' }
  ];
}

function sheet(g0, i0) {
  const g = g0 || game;
  const i = g0 ? i0 : st.sheet;
  const c = guestCard(g, i);
  if (!g0 && !st.open) {
    return `<div class="sheet"><div class="wrap">${`<div class="top"><button class="back" id="close">← Back</button><span></span></div>`}
    <div class="gate">${av(c.name, i).replace('class="av"', 'class="av" style="width:76px;height:76px;font-size:36px;margin:0 auto;background:' + AV[i % AV.length] + '"')}
    <h2>For ${esc(c.name)} only</h2><p>This card says whether ${esc(c.name)} is the killer. Only ${esc(c.name)} should open it.</p>
    <button class="btn" id="open">I'm ${esc(c.name)}, open it</button></div></div></div>`;
  }
  const T = THEMES[g.theme];
  return `<div class="sheet"><div class="wrap"><div class="top">${g0 ? '<span></span>' : '<button class="back" id="close">← Back</button>'}<span class="logo" style="color:var(--ink)">Guilty <i>Party</i></span></div>
  <div class="card-top">${av(c.name, i)}<h2>${esc(c.name)}</h2><div class="role">${esc(c.title)}</div></div>
  <div class="brief ${c.killer ? 'k' : ''}">${esc(c.brief)}</div>
  <div class="meta"><span><b>Party:</b> ${esc(T.name)}</span><span><b>Wear:</b> ${esc(c.costume)}</span></div>
  ${c.rounds.map((r, j) => `<details ${j === 0 ? 'open' : ''}><summary>${esc(r.t)}</summary><ul>${r.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`).join('')}
  </div></div>`;
}

function render() {
  if (solo) { $('#app').innerHTML = sheet(solo.g, solo.i); document.title = 'Your Guilty Party card'; return; }
  const v = { home, theme: themes, guests, build: building, party }[st.view] || home;
  if (st.view === 'party' && !game) game = build(st.theme, st.names, st.seed);
  $('#app').innerHTML = v() + (st.sheet !== null && game ? sheet() : '') + (st.link ? `<div class="sheet"><div class="wrap"><div class="top"><button class="back" id="linkx">← Back</button><span></span></div><h2>Copy this invite</h2><p style="margin:12px 0">Select it all, copy, and paste it in a message to your guest.</p><textarea id="lk" readonly rows="7">${esc(st.link)}</textarea></div></div>` : '');
  save();
}

function go(view) { st.view = view; st.sheet = null; render(); window.scrollTo(0, 0); }

function startBuild() {
  st.seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  st.revealed = false; st.tab = 'guests';
  game = build(st.theme, st.names, st.seed);
  go('build');
  const n = st.names.length;
  const order = st.names.map((_, i) => i).filter(i => i !== game.K);
  const shuffled = order.sort(() => Math.random() - .5);
  const cut2 = n - game.counts[1];
  const fast = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const msgs = ['Writing alibis…', 'Hiding the clues…', 'Checking every story…'];
  let t = 0;
  const step = fast ? 0 : 260;
  shuffled.forEach((p, j) => {
    setTimeout(() => {
      const el = $('#s' + p); if (el) el.classList.add('out');
      const s = $('#stat'); if (s) s.textContent = msgs[Math.min(2, Math.floor(j / Math.max(1, shuffled.length / 3)))];
    }, (t += step) + (j === cut2 ? step * 2 : 0) + 500);
  });
  setTimeout(() => {
    const s = $('#stat'); if (s) s.textContent = 'One killer. Only the reveal knows who.';
    document.querySelectorAll('.sus:not(.out)').forEach(el => { el.classList.add('last'); el.textContent = '?'; });
  }, t + step * 3 + 600);
  setTimeout(() => { if (st.view === 'build') go('party'); }, t + step * 3 + (fast ? 1200 : 2400));
}

function addName(raw) {
  const v = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
  if (!v || st.names.length >= 12) return;
  if (st.names.some(x => x.toLowerCase() === v.toLowerCase())) return;
  st.names.push(v); game = null; render();
  const i = $('#nm'); if (i) i.focus();
}

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.go) return go(t.dataset.go);
  if (t.dataset.theme) { st.theme = t.dataset.theme; game = null; return go('guests'); }
  if (t.dataset.del) { st.names.splice(+t.dataset.del, 1); game = null; return render(); }
  if (t.dataset.tab) { st.tab = t.dataset.tab; return render(); }
  if (t.dataset.card) { st.sheet = +t.dataset.card; st.open = false; render(); return; }
  if (t.dataset.send) {
    const i = +t.dataset.send;
    const msg = `${game.names[i]}, you're invited to ${THEMES[st.theme].name}, a murder mystery party. Your secret character card (don't show anyone): ${BASE}#${code(i)}`;
    const done = () => { toast = i; render(); setTimeout(() => { if (toast === i) { toast = ''; render(); } }, 2500); };
    try { navigator.clipboard.writeText(msg).then(done, () => { st.link = msg; render(); }); } catch (err) { st.link = msg; render(); }
    return;
  }
  if (t.id === 'linkx') { st.link = null; return render(); }
  if (t.id === 'sample') { st.names = SAMPLE.slice(); game = null; return render(); }
  if (t.id === 'go') return startBuild();
  if (t.id === 'reroll') return startBuild();
  if (t.id === 'reveal') { st.revealed = true; return render(); }
  if (t.id === 'hide') { st.revealed = false; return render(); }
  if (t.id === 'open') { st.open = true; render(); $('.sheet').scrollTop = 0; return; }
  if (t.id === 'close') { st.sheet = null; st.open = false; return render(); }
});
document.addEventListener('submit', e => {
  if (e.target.id === 'addf') { e.preventDefault(); addName($('#nm').value); }
});
if (st.view === 'build') st.view = 'party';
if ((st.view === 'party' || st.view === 'guests') && !st.theme) st.view = 'home';
if (st.view === 'party' && st.names.length < 6) st.view = 'guests';
render();
}
