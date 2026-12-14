import { AIRLINES, airlineByCode } from '../data/airlines.ts';
import { AIRPORTS, searchAirports } from '../data/airports.ts';
import { countryName } from '../rules/eu261.ts';
import { evaluate, money } from '../rules/evaluate.ts';
import { BANDS, inUS, legsOf } from '../rules/geo.ts';
import type { Airline, Airport, Claim, DelayBand, Disruption, Earlier, Notice, Reason, Verdict, Zone } from '../rules/types.ts';
import { letterText, nextStepText } from '../letter/letter.ts';
import { checkout, fetchLetter, MODE, PRICE_LABEL } from './pay.ts';

type Step =
  | 'start' | 'from' | 'to' | 'stops' | 'bad' | 'air' | 'date' | 'what' | 'vol' | 'notice' | 'delay' | 'early' | 'reason' | 'pax' | 'fare'
  | 'result' | 'pay' | 'letter';

interface State {
  from?: Airport;
  to?: Airport;
  stops: Airport[];
  addingStop: boolean;
  bad: number;
  air?: Airline;
  date?: string;
  what?: Disruption;
  vol?: boolean;
  notice?: Notice;
  arrival?: DelayBand;
  early?: Earlier;
  reason?: Reason;
  pax: number;
  fare?: number;
  names: string;
  ref: string;
  fn: string;
  paidLetter?: string;
}

const ORDER: Step[] = ['from', 'to', 'stops', 'bad', 'air', 'date', 'what', 'vol', 'notice', 'delay', 'early', 'reason', 'pax', 'fare', 'result'];
const REASON_LABELS: [Reason, string][] = [
  ['tech', 'Technical problem'],
  ['crew', 'Crew or staff shortage'],
  ['strike', 'Strike by the airline’s own staff'],
  ['knock', 'The plane was late from an earlier flight'],
  ['weather', 'Bad weather'],
  ['atc', 'Air traffic control or airport problem'],
  ['passenger', 'A disruptive passenger'],
  ['other', 'Bird strike, medical or security'],
  ['none', 'They didn’t say']
];
const REGIME_NAME = { EU: 'European rules (EU 261)', UK: 'UK rules (UK 261)', CA: 'Canadian rules (APPR)', US: 'US rules (DOT)' } as const;
const LEVEL = { strong: 'Strong claim', likely: 'Good chance', longshot: 'Long shot', none: 'No cash owed' } as const;

const fresh = (): State => ({ stops: [], addingStop: false, bad: 0, pax: 1, names: '', ref: '', fn: '' });
let S: State = fresh();
let cur: Step = 'start';
let hist: Step[] = [];
let results: Verdict[] = [];

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};
const maybe = <T extends HTMLElement = HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;
const esc = (v: unknown): string =>
  String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

function legs(): { from: Airport; to: Airport }[] {
  return S.from && S.to ? legsOf({ origin: S.from, destination: S.to, stops: S.stops }) : [];
}

function claimOf(): Claim | null {
  if (!S.from || !S.to || !S.air || !S.date || !S.what) return null;
  const c: Claim = { origin: S.from, destination: S.to, stops: S.stops, badLeg: S.bad, airline: S.air, date: S.date, what: S.what, passengers: S.pax };
  if (S.vol !== undefined) c.volunteered = S.vol;
  if (S.notice) c.notice = S.notice;
  if (S.arrival) c.arrival = S.arrival;
  if (S.early !== undefined) c.earlierBy = S.early;
  if (S.reason) c.reason = S.reason;
  if (S.fare) c.fareUsd = S.fare;
  return c;
}

function skip(n: Step): boolean {
  const arr = BANDS.find(b => b.band === S.arrival);
  switch (n) {
    case 'bad': return legs().length < 2;
    case 'vol': return S.what !== 'bumped';
    case 'notice': return S.what !== 'cancelled';
    case 'delay': return S.vol === true || (S.what === 'cancelled' && S.notice === '14plus');
    case 'early': return !(S.what === 'cancelled' && S.notice !== '14plus' && arr && arr.band !== 'never' && arr.hi <= 4);
    case 'reason': return S.what === 'bumped' || S.notice === '14plus';
    case 'fare': {
      const leg = legs()[S.bad];
      return !(S.what === 'bumped' && !S.vol && leg && inUS(leg.from.country));
    }
    default: return false;
  }
}

function nextOf(k: Step): Step {
  const i = ORDER.indexOf(k);
  for (const n of ORDER.slice(i + 1)) if (!skip(n)) return n;
  return 'result';
}
function go(n: Step): void {
  hist.push(cur);
  cur = n;
  render();
  window.scrollTo(0, 0);
}
const next = (): void => go(nextOf(cur));

function trip(): string {
  const f = S.from;
  const t = S.to;
  if (!f) return '';
  const d = S.date ? new Date(`${S.date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
  const parts = [`${esc(f.code)}${t ? ` → ${esc(t.code)}` : ''}`, S.air?.name ? esc(S.air.name) : '', d, S.pax > 1 ? `${S.pax} people` : ''].filter(Boolean);
  return `<p class="trip">${parts.join(' · ')}</p>`;
}

const search = (ph: string): string =>
  `<input id="a" type="search" autocomplete="off" placeholder="${ph}" aria-label="${ph}"><div class="list" id="aL"></div>`;
const btn = (attr: string, label: string, sub = ''): string => `<button class="b" ${attr}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`;

function regionName(c: string): string {
  return countryName(c);
}

const Q: Record<Step, () => string> = {
  start: () => `<div class="home"><h1>Flight late or cancelled?</h1>
<p class="lede">See what the airline owes you, and get the letter to claim it.</p>
<button class="b go" id="s">Check my flight</button>
<p class="fine">Free to check. Up to €600 a person.</p></div>`,
  from: () => `<h2>Where did you fly from?</h2>${search('City or airport')}`,
  to: () => `<h2>Where were you going in the end?</h2><p>Your final stop, even if you changed planes.</p>${search('City or airport')}`,
  stops: () => {
    const chips = S.stops.length
      ? `<div class="chips">${S.stops.map((s, i) => `<span class="chip">${esc(s.city)} ${esc(s.code)}<button data-i="${i}" aria-label="Remove ${esc(s.city)}">×</button></span>`).join('')}</div>`
      : '';
    if (!S.addingStop && !S.stops.length) {
      return `<h2>Did you change planes?</h2>${btn('id="dir"', 'No, it was direct')}${btn('id="yes"', 'Yes, I changed planes')}`;
    }
    return `<h2>Did you change planes?</h2>${chips}${S.stops.length < 3 ? search(S.stops.length ? 'Add another stop' : 'Where did you change?') : ''}<button class="b go" id="done">${S.stops.length ? 'That’s every stop' : 'Back to direct'}</button>`;
  },
  bad: () => `<h2>Which flight went wrong?</h2>${legs().map((l, i) => btn(`data-i="${i}"`, `${esc(l.from.city)} to ${esc(l.to.city)}`, `${esc(l.from.code)} → ${esc(l.to.code)}`)).join('')}`,
  air: () => {
    const l = legs()[S.bad];
    const which = legs().length > 1 && l ? `${esc(l.from.code)} to ${esc(l.to.code)}` : 'it';
    const zones: [Zone, string][] = [['EU', 'In Europe (EU, Norway, Iceland, Switzerland)'], ['UK', 'In the UK'], ['CA', 'In Canada'], ['US', 'In the US'], ['X', 'Somewhere else']];
    return `<h2>Which airline flew ${which}?</h2><p>The one named on the plane, if it differs from your ticket.</p>${search('Airline name or code, like BA')}
<details><summary class="lk">My airline isn’t listed</summary><p>Where is it based?</p>${zones.map(z => btn(`data-z="${z[0]}"`, z[1])).join('')}</details>`;
  },
  date: () => `<h2>When was the flight?</h2><label for="d">Departure date</label><input id="d" type="date" value="${esc(S.date ?? '')}"><div id="derr"></div><button class="b go" id="ok">Continue</button>`,
  what: () => `<h2>What happened?</h2>${btn('data-w="delayed"', 'It was late', 'You got there later than planned')}${btn('data-w="cancelled"', 'It was cancelled', 'Including a big last-minute schedule change')}${btn('data-w="bumped"', 'I was bumped', 'Refused boarding, often because it was overbooked')}`,
  vol: () => `<h2>Did you give up your seat by choice?</h2>${btn('data-v="0"', 'No, they made me', 'Even if they offered a voucher afterwards')}${btn('data-v="1"', 'Yes, I volunteered for a deal')}`,
  notice: () => `<h2>When did they tell you it was cancelled?</h2>${btn('data-n="lt7"', 'Less than 7 days before')}${btn('data-n="7to13"', '7 to 13 days before')}${btn('data-n="14plus"', '14 days or more before')}`,
  delay: () =>
    `<h2>How late did you reach ${esc(S.to?.city)}${S.what === 'delayed' ? '' : ' in the end'}?</h2><p>Count from when the doors opened at your final stop.</p>${BANDS.map(b =>
      btn(`data-k="${b.band}"`, b.band === 'never' ? (S.what === 'delayed' ? 'I gave up after 5+ hours and didn’t fly' : 'I never got there') : b.label)
    ).join('')}`,
  early: () => `<h2>Did the new flight leave earlier than your original one?</h2>${btn('data-e="0"', 'No, same time or later')}${btn('data-e="1"', 'Up to 1 hour earlier')}${btn('data-e="2"', '1 to 2 hours earlier')}${btn('data-e="3"', 'More than 2 hours earlier')}`,
  reason: () => `<h2>What reason did they give?</h2>${REASON_LABELS.map(([k, t]) => btn(`data-r="${k}"`, t)).join('')}`,
  pax: () => `<h2>How many people on your booking were on it?</h2><p>Every passenger is paid separately, children included.</p><div class="step"><button id="m" aria-label="Fewer">−</button><output id="pv">${S.pax}</output><button id="p" aria-label="More">+</button></div><button class="b go" id="ok">See what I’m owed</button>`,
  fare: () => `<h2>What did one ticket cost, one way?</h2><p>US payouts for bumping are a share of your fare.</p><label for="f">Price in US dollars</label><input id="f" inputmode="decimal" placeholder="For example 240" value="${esc(S.fare ?? '')}"><button class="b go" id="ok">Continue</button><button class="lk" id="skip">I don’t know</button>`,
  result: resultView,
  pay: () => {
    const al = esc(S.air?.name || 'the airline');
    return MODE === 'free'
      ? `<h2>Your letter is free while we launch</h2><p class="sub">A ready-to-send letter for ${al}, with the law it relies on. Later ${PRICE_LABEL} flat, and never a cut of what you’re paid.</p><button class="b go" id="paid">Get my letter</button>`
      : `<h2>One payment, then your letter</h2><p class="sub">A ready-to-send letter for ${al}, with the law it relies on. ${PRICE_LABEL} flat, and never a cut of what you’re paid.</p><div id="perr"></div><button class="b go" id="paid">Pay ${PRICE_LABEL} by card</button><p class="fine">Secure checkout by Stripe.</p>`;
  },
  letter: () => `<h2>Your claim letter</h2><p>Add your details and it’s ready to send.</p>
<label for="n">Names of everyone claiming</label><input id="n" placeholder="Ana Ruiz, Tom Ruiz" value="${esc(S.names)}">
<label for="br">Booking reference</label><input id="br" placeholder="6 letters, like K7PQ2M" value="${esc(S.ref)}" autocapitalize="characters">
<label for="fn">Flight number</label><input id="fn" placeholder="${esc(S.air?.code || 'AB')}1234" value="${esc(S.fn)}" autocapitalize="characters">
<div class="letter" id="lt"></div><button class="b go" id="cp">Copy letter</button>`
};

function resultView(): string {
  const c = claimOf();
  results = c ? evaluate(c) : [];
  const r = results[0];
  const al = esc(S.air?.name || 'the airline');
  if (!r || !c) {
    return `<h2>These rules don’t cover this trip.</h2><p>We check European, UK, Canadian and US passenger rules. A trip that starts and ends elsewhere, on an airline from elsewhere, falls outside all four.</p><p class="sub">You can still ask ${al} for a refund or vouchers under its own terms.</p><button class="lk" id="again">Check another flight</button>`;
  }
  const pay = r.total > 0;
  const level = r.strength === 'none' && r.refund ? 'Refund owed' : LEVEL[r.strength];
  const prefix = r.atLeast ? 'from' : r.capOnly || r.strength === 'longshot' ? 'up to' : '';
  const amt = pay ? money(r, r.total) : 'Full refund';
  const also = results.slice(1).filter(x => x.total > 0);
  const short = { EU: 'EU 261', UK: 'UK 261', CA: 'APPR', US: 'US DOT' }[r.regime];
  const basis = [short, r.distanceKm ? `${r.distanceKm.toLocaleString('en-US')} km` : ''].filter(Boolean).join(' · ');
  const cites = r.citations.map(x => x.label).join(' · ');
  const big = pay || r.refund ? `<div class="big">${prefix ? `<span class="pre">${prefix}</span>` : ''}${amt}</div>` : '';
  const sub = pay && (c.passengers > 1 || r.capOnly)
    ? `${money(r, r.perPerson)} each${r.capOnly ? ' at most' : ''}${c.passengers > 1 ? ` × ${c.passengers} people` : ''}, under ${REGIME_NAME[r.regime]}`
    : `Under ${REGIME_NAME[r.regime]}`;
  const act = pay || r.refund
    ? `<button class="b go" id="buy">${r.strength === 'longshot' ? 'Try anyway: get my letter' : pay ? 'Get my claim letter' : 'Get my refund letter'}</button><p class="fine">${MODE === 'free' ? 'Free while we launch.' : `${PRICE_LABEL} flat.`} No cut of your money.</p>`
    : '';
  return `<p class="tag ${r.strength === 'strong' ? 'strong' : ''}">${level}</p>${big}
  <p class="sub">${sub}${r.refundToo ? ', plus a full refund' : ''}.</p>
  ${act}
  <div class="card"><h3>Why</h3><ul class="why">${r.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul><details class="law"><summary>${esc(basis)} · Sources</summary><p>${esc(cites)}</p></details></div>
  ${pay || r.refund ? `<div class="card"><h3>What happens next</h3><ol class="next"><li>Send your letter to ${al}. Paste it into their claim form or email it.</li><li>${esc(nextStepText(r))} Turn down vouchers: you’re owed money.</li><li>If they say no, send the same letter to ${esc(r.escalateTo)}. It’s free.</li></ol>${r.claimWindow ? `<p class="law">${esc(r.claimWindow)}</p>` : ''}</div>` : ''}
  ${also.length ? `<div class="card"><h3>Also covered</h3><p>${also.map(a => `${REGIME_NAME[a.regime]}: ${money(a, a.total)}`).join('<br>')}. You can claim under one set of rules, not both. We picked the stronger one.</p></div>` : ''}
  ${r.care ? `<div class="card"><h3>${r.regime === 'CA' ? 'Also owed' : 'Owed no matter what'}</h3><p>${esc(r.care)}</p></div>` : ''}
  <div class="card"><button class="lk" id="again">Check another flight</button></div>`;
}

function toast(t: string): void {
  const e = $('toast');
  e.textContent = t;
  e.classList.add('on');
  setTimeout(() => e.classList.remove('on'), 1800);
}

function wireAirport(pick: (a: Airport) => void): void {
  const i = $<HTMLInputElement>('a');
  const L = $('aL');
  i.focus({ preventScroll: true });
  i.oninput = () => {
    const r = searchAirports(i.value);
    L.innerHTML =
      r.map((a, n) => btn(`data-n="${n}"`, `${esc(a.city)} ${esc(a.code)}`, `${esc(a.name)} · ${esc(regionName(a.country))}`)).join('') ||
      (i.value.trim().length > 1 ? '<p class="note">No airport found. Try the city name or the 3-letter code.</p>' : '');
    L.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
      b.onclick = () => {
        const a = r[Number(b.dataset['n'])];
        if (a) pick(a);
      };
    });
  };
}

function on(sel: string, fn: (b: HTMLElement) => void): void {
  $('q').querySelectorAll<HTMLElement>(sel).forEach(b => {
    b.onclick = () => fn(b);
  });
}

function today(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

function currentLetter(): string {
  const c = claimOf();
  const r = results[0];
  if (!c || !r) return '';
  return letterText(c, r, { names: S.names, bookingRef: S.ref, flightNumber: S.fn });
}

function render(): void {
  $('back').hidden = cur === 'start';
  const i = ORDER.indexOf(cur);
  $('prog').hidden = i < 0 || cur === 'result';
  $('bar').style.width = `${Math.max(6, ((i + 1) / 14) * 100)}%`;
  document.body.dataset['s'] = cur;
  $('q').innerHTML = Q[cur]();
  $('pass').innerHTML = cur === 'start' ? '' : trip();
  bind();
}

function bind(): void {
  switch (cur) {
    case 'start':
      $('s').onclick = () => go('from');
      break;
    case 'from':
      wireAirport(a => { S.from = a; next(); });
      break;
    case 'to':
      wireAirport(a => { S.to = a; next(); });
      break;
    case 'stops': {
      const dir = maybe('dir');
      if (dir) dir.onclick = () => { S.stops = []; S.addingStop = false; next(); };
      const yes = maybe('yes');
      if (yes) yes.onclick = () => { S.addingStop = true; render(); };
      if (maybe('a')) {
        wireAirport(a => {
          if (a.code !== S.from?.code && a.code !== S.to?.code && !S.stops.some(s => s.code === a.code)) S.stops.push(a);
          render();
        });
      }
      const done = maybe('done');
      if (done) done.onclick = () => { if (!S.stops.length) { S.addingStop = false; render(); } else next(); };
      on('.chip button', b => { S.stops.splice(Number(b.dataset['i']), 1); render(); });
      break;
    }
    case 'bad':
      on('[data-i]', b => { S.bad = Number(b.dataset['i']); next(); });
      break;
    case 'air': {
      const i = $<HTMLInputElement>('a');
      const L = $('aL');
      i.focus({ preventScroll: true });
      i.oninput = () => {
        const q = i.value.trim().toLowerCase();
        const r = q
          ? AIRLINES.filter(a => a.code.toLowerCase() === q || a.name.toLowerCase().includes(q))
              .sort((x, y) => Number(y.code.toLowerCase() === q) - Number(x.code.toLowerCase() === q))
              .slice(0, 6)
          : [];
        L.innerHTML = r.map((a, n) => btn(`data-n="${n}"`, esc(a.name), esc(a.code))).join('');
        L.querySelectorAll<HTMLButtonElement>('button').forEach(b => {
          b.onclick = () => {
            const a = r[Number(b.dataset['n'])];
            if (a) { S.air = a; next(); }
          };
        });
      };
      on('[data-z]', b => { S.air = { code: '', name: '', zone: (b.dataset['z'] ?? 'X') as Zone, slug: 'other' }; next(); });
      break;
    }
    case 'date':
      $('ok').onclick = () => {
        const v = $<HTMLInputElement>('d').value;
        const err = (m: string): void => { $('derr').innerHTML = `<div class="err">${m}</div>`; };
        if (!v) return err('Pick the date you flew.');
        if (v > today()) return err('That date hasn’t happened yet.');
        S.date = v;
        next();
      };
      break;
    case 'what':
      on('[data-w]', b => {
        S.what = b.dataset['w'] as Disruption;
        delete S.vol; delete S.notice; delete S.early; delete S.reason; delete S.arrival;
        next();
      });
      break;
    case 'vol':
      on('[data-v]', b => { S.vol = b.dataset['v'] === '1'; next(); });
      break;
    case 'notice':
      on('[data-n]', b => { S.notice = b.dataset['n'] as Notice; next(); });
      break;
    case 'delay':
      on('[data-k]', b => { S.arrival = b.dataset['k'] as DelayBand; next(); });
      break;
    case 'early':
      on('[data-e]', b => { S.early = Number(b.dataset['e']) as Earlier; next(); });
      break;
    case 'reason':
      on('[data-r]', b => { S.reason = b.dataset['r'] as Reason; next(); });
      break;
    case 'pax': {
      const u = (d: number): void => {
        S.pax = Math.min(9, Math.max(1, S.pax + d));
        $('pv').textContent = String(S.pax);
        $('pass').innerHTML = trip();
      };
      $('m').onclick = () => u(-1);
      $('p').onclick = () => u(1);
      $('ok').onclick = next;
      break;
    }
    case 'fare':
      $('ok').onclick = () => {
        const v = parseFloat($<HTMLInputElement>('f').value.replace(/[^0-9.]/g, ''));
        if (v > 0) S.fare = v; else delete S.fare;
        next();
      };
      $('skip').onclick = () => { delete S.fare; next(); };
      break;
    case 'result': {
      const buy = maybe('buy');
      if (buy) buy.onclick = () => go(MODE === 'free' ? 'letter' : 'pay');
      $('again').onclick = () => { S = fresh(); hist = []; cur = 'start'; render(); };
      break;
    }
    case 'pay':
      $('paid').onclick = async () => {
        if (MODE === 'free') return go('letter');
        const c = claimOf();
        if (!c) return;
        const b = $<HTMLButtonElement>('paid');
        b.disabled = true;
        b.textContent = 'Opening secure checkout…';
        try {
          sessionStorage.setItem('owed:state', JSON.stringify(S));
        } catch {
          S.paidLetter = '';
        }
        const res = await checkout(c);
        if (!res.ok) {
          b.disabled = false;
          b.textContent = `Pay ${PRICE_LABEL} by card`;
          $('perr').innerHTML = `<div class="err">${esc(res.message)}</div>`;
        }
      };
      break;
    case 'letter': {
      const up = (): void => {
        S.names = $<HTMLInputElement>('n').value;
        S.ref = $<HTMLInputElement>('br').value.toUpperCase();
        S.fn = $<HTMLInputElement>('fn').value.toUpperCase().replace(/\s/g, '');
        $('lt').textContent = MODE === 'free' ? currentLetter() : S.paidLetter ?? '';
      };
      ['n', 'br', 'fn'].forEach(id => { $(id).oninput = MODE === 'free' ? up : debounce(refreshPaid, 400); });
      up();
      $('cp').onclick = async () => {
        try {
          await navigator.clipboard.writeText($('lt').textContent ?? '');
          toast('Letter copied');
        } catch {
          const sel = getSelection();
          const rg = document.createRange();
          rg.selectNodeContents($('lt'));
          sel?.removeAllRanges();
          sel?.addRange(rg);
          toast('Selected. Tap copy.');
        }
      };
      break;
    }
  }
}

function debounce(fn: () => void, ms: number): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}

async function refreshPaid(): Promise<void> {
  S.names = $<HTMLInputElement>('n').value;
  S.ref = $<HTMLInputElement>('br').value;
  S.fn = $<HTMLInputElement>('fn').value;
  const c = claimOf();
  if (!c) return;
  const t = await fetchLetter(c, { names: S.names, bookingRef: S.ref, flightNumber: S.fn });
  if (t !== null) { S.paidLetter = t; $('lt').textContent = t; }
}

$('back').onclick = () => {
  cur = hist.pop() ?? 'start';
  render();
};

function prefill(): void {
  const params = new URLSearchParams(location.search);
  const h = location.hash.replace(/^#/, '').split('-');
  const pick = (k: string): string | null => {
    const i = h.indexOf(k);
    return params.get(k) ?? (i >= 0 ? h[i + 1] ?? null : null);
  };
  const ap = (code: string | null): Airport | undefined => (code ? AIRPORTS.find(a => a.code === code.toUpperCase()) : undefined);
  const from = ap(pick('from'));
  const to = ap(pick('to'));
  const al = pick('airline');
  const air = al ? airlineByCode(al) : undefined;
  if (from) S.from = from;
  if (to) S.to = to;
  if (air) S.air = air;
  if (from || to || air) {
    hist = ['start'];
    cur = !S.from ? 'from' : !S.to ? 'to' : 'stops';
  }
}

async function resumePaid(): Promise<void> {
  const sid = new URLSearchParams(location.search).get('paid');
  if (!sid) return;
  try {
    const saved = sessionStorage.getItem('owed:state');
    if (saved) S = { ...fresh(), ...(JSON.parse(saved) as Partial<State>) };
  } catch {
    return;
  }
  const c = claimOf();
  if (!c) return;
  results = evaluate(c);
  hist = ['result'];
  cur = 'letter';
  render();
  await refreshPaid();
}

prefill();
render();
window.addEventListener('hashchange', () => {
  S = fresh();
  hist = [];
  cur = 'start';
  prefill();
  render();
});
void resumePaid();
