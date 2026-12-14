type Kind = 'soap' | 'lotion' | 'balm' | 'bomb' | 'scrub';
type Unit = 'wt' | 'vol';
type Level = 'ok' | 'warn' | 'bad';
type Num = number | string;
type RecipeRow = [string, Num];
type InciEntry = [string] | [string, string] | [string, 1];
type Check = [Level, string, string, number?];

interface KindDef {
  n: string;
  d: string;
  ident: string;
  unit: Unit;
  name: string;
  claims: string[];
  rec: RecipeRow[];
  size: number;
  lw: number;
  lh: number;
}

interface State {
  kind: Kind;
  step: number;
  claims: string[];
  extra: string;
  rec: RecipeRow[];
  name: string;
  size: Num;
  unit: string;
  lw: Num;
  lh: Num;
  brand: string;
  city: string;
  contact: string;
  small: boolean;
}

interface Analysis {
  out: Check[];
  status: 'cosmetic' | 'drug' | 'soap';
  ts: string;
  a: number;
}

interface InciRow {
  name: string;
  p: number;
  color: boolean;
  skip?: boolean;
}

function $<T extends HTMLElement = HTMLElement>(s: string): T | null {
  return document.querySelector<T>(s);
}
function must<T extends HTMLElement = HTMLElement>(s: string): T {
  const e = $<T>(s);
  if (!e) throw new Error(`missing ${s}`);
  return e;
}
const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => ENT[c] ?? c);

const INCI: Record<string, InciEntry> = {
  'Olive oil': ['Olea Europaea (Olive) Fruit Oil', 'Sodium Olivate'],
  'Coconut oil': ['Cocos Nucifera (Coconut) Oil', 'Sodium Cocoate'],
  'Palm oil': ['Elaeis Guineensis (Palm) Oil', 'Sodium Palmate'],
  'Shea butter': ['Butyrospermum Parkii (Shea) Butter', 'Sodium Shea Butterate'],
  'Cocoa butter': ['Theobroma Cacao (Cocoa) Seed Butter', 'Sodium Cocoa Butterate'],
  'Castor oil': ['Ricinus Communis (Castor) Seed Oil', 'Sodium Castorate'],
  'Sweet almond oil': ['Prunus Amygdalus Dulcis (Sweet Almond) Oil', 'Sodium Sweet Almondate'],
  'Avocado oil': ['Persea Gratissima (Avocado) Oil', 'Sodium Avocadoate'],
  'Sunflower oil': ['Helianthus Annuus (Sunflower) Seed Oil', 'Sodium Sunflowerseedate'],
  'Jojoba oil': ['Simmondsia Chinensis (Jojoba) Seed Oil'],
  Beeswax: ['Beeswax'],
  'Candelilla wax': ['Euphorbia Cerifera (Candelilla) Wax'],
  Water: ['Water'],
  'Distilled water': ['Water'],
  Glycerin: ['Glycerin'],
  'Aloe vera juice': ['Aloe Barbadensis Leaf Juice'],
  'Emulsifying wax NF': ['Cetearyl Alcohol, Polysorbate 60'],
  'Stearic acid': ['Stearic Acid'],
  'Cetyl alcohol': ['Cetyl Alcohol'],
  'Vitamin E': ['Tocopherol'],
  Optiphen: ['Phenoxyethanol, Caprylyl Glycol'],
  'Lavender essential oil': ['Lavandula Angustifolia (Lavender) Oil'],
  'Peppermint essential oil': ['Mentha Piperita (Peppermint) Oil'],
  'Tea tree oil': ['Melaleuca Alternifolia (Tea Tree) Leaf Oil'],
  'Fragrance oil': ['Fragrance'],
  'Baking soda': ['Sodium Bicarbonate'],
  'Citric acid': ['Citric Acid'],
  'Epsom salt': ['Magnesium Sulfate'],
  Cornstarch: ['Zea Mays (Corn) Starch'],
  SLSa: ['Sodium Lauryl Sulfoacetate'],
  'Cocamidopropyl betaine': ['Cocamidopropyl Betaine'],
  Sugar: ['Sucrose'],
  'Sea salt': ['Sodium Chloride'],
  'Kaolin clay': ['Kaolin'],
  'Colloidal oatmeal': ['Avena Sativa (Oat) Kernel Flour'],
  Honey: ['Honey'],
  Mica: ['Mica', 1],
  'Iron oxides': ['Iron Oxides (CI 77491)', 1],
  'Ultramarine blue': ['Ultramarines (CI 77007)', 1],
  'Sodium hydroxide (lye)': ['Sodium Hydroxide'],
};
const FOAMERS = ['SLSa', 'Cocamidopropyl betaine'];
const KINDS: Record<Kind, KindDef> = {
  soap: { n: 'Bar soap', d: 'Cold or hot process', ident: 'Soap', unit: 'wt', name: 'Lavender Oat Bar', claims: ['Gently cleans'],
    rec: [['Olive oil', 36], ['Coconut oil', 22], ['Shea butter', 10], ['Castor oil', 4], ['Sodium hydroxide (lye)', 10], ['Distilled water', 14.5], ['Lavender essential oil', 2.5], ['Colloidal oatmeal', 0.7], ['Ultramarine blue', 0.3]], size: 4, lw: 2.5, lh: 3 },
  lotion: { n: 'Lotion or cream', d: 'Water plus oils', ident: 'Body Lotion', unit: 'vol', name: 'Whipped Honey Lotion', claims: ['Moisturizes'],
    rec: [['Distilled water', 68], ['Sweet almond oil', 12], ['Emulsifying wax NF', 6], ['Shea butter', 5], ['Glycerin', 4], ['Cetyl alcohol', 2], ['Optiphen', 1], ['Vitamin E', 0.5], ['Honey', 1], ['Fragrance oil', 0.5]], size: 8, lw: 3, lh: 4 },
  balm: { n: 'Lip balm', d: 'Wax and butters', ident: 'Lip Balm', unit: 'wt', name: 'Peppermint Lip Balm', claims: ['Softens lips'],
    rec: [['Beeswax', 30], ['Coconut oil', 30], ['Shea butter', 25], ['Sweet almond oil', 13], ['Peppermint essential oil', 1], ['Vitamin E', 1]], size: 0.15, lw: 2, lh: 0.6 },
  bomb: { n: 'Bath bomb', d: 'Fizzing, foaming', ident: 'Bath Bomb', unit: 'wt', name: 'Eucalyptus Fizz', claims: ['Relaxing soak'],
    rec: [['Baking soda', 50], ['Citric acid', 25], ['Cornstarch', 8], ['SLSa', 8], ['Epsom salt', 5], ['Coconut oil', 2.5], ['Fragrance oil', 1], ['Mica', 0.5]], size: 5, lw: 3, lh: 3 },
  scrub: { n: 'Sugar scrub', d: 'Sugar plus oils', ident: 'Body Scrub', unit: 'wt', name: 'Brown Sugar Scrub', claims: ['Exfoliates'],
    rec: [['Sugar', 60], ['Coconut oil', 20], ['Sweet almond oil', 15], ['Vitamin E', 1], ['Fragrance oil', 1.5], ['Optiphen', 1], ['Iron oxides', 0.2]], size: 8, lw: 3, lh: 3 },
};
const isKind = (k: unknown): k is Kind => typeof k === 'string' && Object.hasOwn(KINDS, k);
const CLAIMS = ['Gently cleans', 'Moisturizes', 'Softens lips', 'Exfoliates', 'Relaxing soak', 'Smells amazing', 'Anti-aging', 'Heals eczema', 'Treats acne', 'Relieves pain', 'Antibacterial', 'SPF 15', 'Organic'];
const DRUG = /(eczema|psoriasis|acne|heal|cure|treat|relie|pain|spf|sunscreen|antibacterial|antiseptic|germ|anti-?inflamm|dandruff|rash|wound|infection|hair growth|itch)/i;

const fresh = (k: Kind): State => ({
  kind: k, step: 0, claims: [...KINDS[k].claims], extra: '', rec: KINDS[k].rec.map((r): RecipeRow => [...r]),
  name: KINDS[k].name, size: KINDS[k].size, unit: KINDS[k].unit, lw: KINDS[k].lw, lh: KINDS[k].lh,
  brand: 'Little Fern Soap Co.', city: 'Asheville, NC 28801', contact: '(828) 555-0147', small: true,
});
let S: State = fresh('lotion');
try {
  const saved: unknown = JSON.parse(localStorage.getItem('batchmark2') || 'null');
  if (saved && typeof saved === 'object' && isKind((saved as { kind?: unknown }).kind)) S = saved as State;
} catch {}
const save = (): void => {
  try { localStorage.setItem('batchmark2', JSON.stringify(S)); } catch {}
};
const STEPS = ['kind', 'claims', 'recipe', 'pack', 'biz', 'label'] as const;
type StepName = (typeof STEPS)[number];

function analyse(): Analysis {
  const out: Check[] = [];
  const drug = [...S.claims, ...(S.extra ? [S.extra] : [])].filter((c) => DRUG.test(c));
  const onlyClean = S.claims.every((c) => /clean|smell/i.test(c)) && !S.extra;
  let status: Analysis['status'] = 'cosmetic';
  if (drug.length) status = 'drug';
  else if (S.kind === 'soap' && onlyClean) status = 'soap';
  if (drug.length) out.push(['bad', `"${drug.join('", "')}" makes this a drug`, 'A product that claims to treat or prevent a condition is a drug under the FD&C Act §201(g), not a cosmetic. Drugs need an OTC monograph, a Drug Facts panel and FDA registration. Remove the claim; "soothes dry skin" or "moisturizes" stays cosmetic.', 1]);
  if (S.claims.includes('Anti-aging')) out.push(['warn', '"Anti-aging" is fine only about looks', '"Reduces the look of fine lines" is a cosmetic claim. "Boosts collagen" or "repairs skin" is a drug claim.']);
  if (S.claims.includes('Organic')) out.push(['warn', '"Organic" is a USDA term', 'Calling the product organic needs USDA National Organic Program certification if the ingredients are farm products. Naming one certified-organic ingredient in the list is fine.']);
  if (status === 'soap') out.push(['ok', 'This is true soap, regulated by CPSC, not FDA', "21 CFR 701.20: mostly alkali salts of fatty acids, sold only as soap. FDA label rules don't apply, but the ingredient list is good practice and the label keeps it."]);
  if (S.kind === 'soap' && status !== 'soap' && !drug.length) out.push(['warn', 'Your claims make this soap a cosmetic', '21 CFR 701.20(b): once a soap claims more than cleaning, such as moisturizing or deodorizing, it is a cosmetic and every rule below applies.']);
  const tot = S.rec.reduce((a, r) => a + (+r[1] || 0), 0);
  if (Math.abs(tot - 100) > 0.05) out.push(['bad', `Recipe adds up to ${+tot.toFixed(2)}%, not 100%`, 'Order of ingredients depends on the real amounts, so the recipe must total 100%.', 2]);
  else out.push(['ok', 'Ingredients in the right order, with the right names', '21 CFR 701.3: descending order above 1%, then 1% and below in any order, then colors. Names are INCI names.']);
  const unk = S.rec.filter((r) => !INCI[r[0]]);
  if (unk.length) out.push(['warn', `Check the name of ${unk.map((r) => r[0]).join(', ')}`, 'Not in the ingredient library yet; printed as typed. The product looks up the INCI name.']);
  if (S.kind === 'bomb' && S.rec.some((r) => FOAMERS.includes(r[0]))) out.push(['ok', 'Foaming bath caution added', '21 CFR 740.17: bath products with a foaming detergent like SLSa must carry this caution, unless labeled for adults only.']);
  const a = +S.lw * +S.lh;
  const ts = a <= 5 ? '1/16' : a <= 25 ? '1/8' : a <= 100 ? '3/16' : a <= 400 ? '1/4' : '1/2';
  out.push(['ok', `Net quantity in both units, at least ${ts} in tall`, `21 CFR 701.13: front panel is ${+a.toFixed(2)} sq in, so the figures must be at least ${ts} inch high${a > 5 ? ', in the bottom 30% of the front' : ''}.`]);
  if (!S.city || !/\d{5}/.test(S.city)) out.push(['bad', 'Add city, state and ZIP', '21 CFR 701.12: the label needs the name and place of business. Street address can be left off if you are in a public directory.', 4]);
  else out.push(['ok', 'Name and place of business', '21 CFR 701.12.']);
  if (status !== 'soap') {
    if (!S.contact) out.push(['bad', 'Add a phone, address or website for reactions', 'MoCRA (FD&C Act §609) requires a US address, phone or web contact on the label for adverse event reports, since Dec 29, 2024. Small businesses are not exempt.', 4]);
    else out.push(['ok', 'Contact for adverse reactions', 'MoCRA, FD&C Act §609.']);
    out.push([S.small ? 'ok' : 'warn', S.small ? 'No FDA registration needed under $1M sales' : 'Register your facility and list this product with FDA', S.small ? 'MoCRA exempts businesses averaging under $1M a year in cosmetic sales from registration, listing and GMP rules, except for eye-area, injected or long-lasting products.' : 'MoCRA §607: Cosmetics Direct facility registration and product listing.']);
  }
  return { out, status, ts, a };
}

function inciList(): string {
  const soapish = S.kind === 'soap';
  const lyeUsed = soapish && S.rec.some((r) => /lye/i.test(r[0]));
  let rows: InciRow[] = S.rec.filter((r) => r[0] && +r[1] > 0).map(([n, p]): InciRow => {
    const e = INCI[n];
    let name = e ? e[0] : n;
    if (lyeUsed && e && typeof e[1] === 'string') name = e[1];
    return { name, p: +p, color: !!e && e[1] === 1, skip: lyeUsed && /lye/i.test(n) };
  }).filter((r) => !r.skip);
  if (lyeUsed) rows = rows.map((r) => (r.name === 'Water' ? { ...r, p: 0.9 } : r)).concat([{ name: 'Glycerin', p: 1.01, color: false }]);
  const merged: Record<string, InciRow> = {};
  for (const r of rows) {
    const prev = merged[r.name];
    merged[r.name] = prev ? { ...r, p: prev.p + r.p } : r;
  }
  rows = Object.values(merged);
  const big = rows.filter((r) => !r.color && r.p > 1).sort((a, b) => b.p - a.p);
  const small = rows.filter((r) => !r.color && r.p <= 1);
  const col = rows.filter((r) => r.color);
  return [...big, ...small, ...col].map((r) => r.name).join(', ');
}
function netTxt(): string {
  const s = +S.size || 0;
  return S.unit === 'wt' ? `Net Wt ${s} oz (${Math.round(s * 28.3495 * 10) / 10} g)` : `${s} fl oz (${Math.round(s * 29.5735)} mL)`;
}

const DIRECTIONS: Record<Kind, string> = {
  soap: 'Lather with water, rinse well.',
  lotion: 'Smooth onto clean skin as needed.',
  balm: 'Apply to lips as needed.',
  bomb: 'Drop into a warm bath and enjoy the fizz.',
  scrub: 'Massage onto damp skin, rinse. Tub may be slippery.',
};

function label(A: Analysis): string {
  const K = KINDS[S.kind];
  const dir = DIRECTIONS[S.kind];
  const caut = S.kind === 'bomb' && S.rec.some((r) => FOAMERS.includes(r[0])) ? `<p class="caution"><b>Caution:</b> Use only as directed. Excessive use or prolonged exposure may cause irritation to skin and urinary tract. Discontinue use if rash, redness, or itching occurs. Consult your physician if irritation persists. Keep out of reach of children.</p>` : '';
  const claims = S.claims.filter((c) => !DRUG.test(c) && c !== 'Organic').slice(0, 2).join(' · ');
  const ar = Math.max(0.55, Math.min(1.6, +S.lw / +S.lh));
  return `<div class="labels"><div class="lab front" style="--ar:${ar}"><span class="tag">Front</span><div><div class="brand">${esc(S.brand)}</div><div class="pname">${esc(S.name)}</div><div class="ident">${esc(K.ident)}</div><div class="small" style="color:#6c5f4d;margin-top:6px">${esc(claims)}</div><svg width="54" height="28" viewBox="0 0 54 28" aria-hidden="true" style="margin:10px auto 0;display:block"><path d="M27 26C27 14 20 6 6 4c2 12 9 20 21 22zM27 26c0-12 7-20 21-22-2 12-9 20-21 22z" fill="#1f4d3f" opacity=".85"/><path d="M27 26V8" stroke="#f6efe4" stroke-width="1.5"/></svg></div><div class="net">${esc(netTxt())}</div></div>
  <div class="lab back"><span class="tag">Back</span><p><b>Ingredients:</b> ${esc(inciList())}.</p><p><b>Directions:</b> ${dir}</p>${caut}<p>For external use only. Discontinue if irritation occurs.</p><p>Made by ${esc(S.brand)}, ${esc(S.city)}${A.status !== 'soap' && S.contact ? `<br>Questions or reactions: ${esc(S.contact)}` : ''}</p></div></div>`;
}

const V: Record<StepName, (A: Analysis) => string> = {
  kind: () => `<h1 class="q">What are you making?</h1><p class="sub">Pick one product. A sample recipe loads; you'll swap in yours.</p>
 <div class="cards">${Object.entries(KINDS).map(([k, v]) => `<button type="button" class="card" data-kind="${k}" aria-pressed="${S.kind === k}">${v.n}<span>${v.d}</span></button>`).join('')}</div>
 <label for="pname">Product name</label><input id="pname" value="${esc(S.name)}">`,
  claims: (A) => `<h1 class="q">What will the label say it does?</h1><p class="sub">Tap every claim you make, on the label, your shop page or social posts. The words decide which rules apply.</p>
 <div class="chips">${CLAIMS.map((c) => `<button type="button" class="chip" data-claim="${esc(c)}" aria-pressed="${S.claims.includes(c)}">${esc(c)}</button>`).join('')}</div>
 <label for="extra">Anything else you say about it</label><input id="extra" value="${esc(S.extra)}" placeholder="e.g. calms irritated skin">
 <div id="cflags">${cflags(A)}</div>`,
  recipe: () => `<h1 class="q">What's in it?</h1><p class="sub">Ingredient and percent of the batch. Use everyday names; Batchmark converts them.</p>
 <datalist id="lib">${Object.keys(INCI).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
 <div id="recs">${S.rec.map((r, i) => `<div class="ing"><input aria-label="Ingredient ${i + 1}" list="lib" data-r="${i}" data-c="0" value="${esc(r[0])}"><input aria-label="Percent" type="number" inputmode="decimal" step="0.1" data-r="${i}" data-c="1" value="${esc(r[1])}"><button type="button" class="del" data-del="${i}" aria-label="Remove ${esc(r[0])}">×</button></div>`).join('')}</div>
 <div class="tot"><span>Total</span><span id="tot"></span></div>
 <button type="button" class="add" id="addr">Add ingredient</button>`,
  pack: (A) => `<h1 class="q">How is it packed?</h1><p class="sub">The front label's size sets how big the net weight must print.</p>
 <div class="two"><div><label for="size">Amount</label><input id="size" type="number" inputmode="decimal" step="0.05" value="${esc(S.size)}"></div>
 <div><label for="unit">Measured by</label><select id="unit"><option value="wt"${S.unit === 'wt' ? ' selected' : ''}>Weight, oz</option><option value="vol"${S.unit === 'vol' ? ' selected' : ''}>Volume, fl oz</option></select></div></div>
 <div class="two"><div><label for="lw">Front label width, in</label><input id="lw" type="number" inputmode="decimal" step="0.25" value="${esc(S.lw)}"></div>
 <div><label for="lh">Front label height, in</label><input id="lh" type="number" inputmode="decimal" step="0.25" value="${esc(S.lh)}"></div></div>
 <div id="pflag">${pflag(A)}</div>`,
  biz: () => `<h1 class="q">Who makes it?</h1><p class="sub">Printed on every label.</p>
 <label for="brand">Business name</label><input id="brand" value="${esc(S.brand)}">
 <label for="city">City, state, ZIP</label><input id="city" value="${esc(S.city)}">
 <label for="contact">Phone, email or website for questions</label><input id="contact" value="${esc(S.contact)}">
 <label for="small">Cosmetic sales, average per year</label><select id="small"><option value="1"${S.small ? ' selected' : ''}>Under $1 million</option><option value="0"${!S.small ? ' selected' : ''}>$1 million or more</option></select>
`,
  label: (A) => {
    const bad = A.out.filter((o) => o[0] === 'bad').length;
    const warn = A.out.filter((o) => o[0] === 'warn').length;
    return `<h1 class="q">${esc(S.name)}</h1><p class="sub">${A.status === 'drug' ? 'As claimed, this is a drug. Fix the red items and the label is ready.' : A.status === 'soap' ? 'True soap. Label ready to print.' : bad ? 'Almost there. Fix the red items.' : 'FDA cosmetic label, ready to print.'}</p>
 ${label(A)}
 <p class="small" style="margin-top:10px">Print the net quantity at least ${A.ts} inch tall.</p>
 <p class="verdict" style="color:var(--${bad ? 'bad' : warn ? 'warn' : 'ok'})">${bad ? `${bad} thing${bad > 1 ? 's' : ''} to fix` : warn ? 'Ready, with notes' : 'Ready to print'}</p>
 <div class="checks">${A.out.map(([k, t, d, g]) => `<div class="ck ${k}"><span class="dot"></span><div><b>${esc(t)}</b><p>${d}</p>${k === 'bad' && g != null ? `<button type="button" class="fix" data-go="${g}">Fix this</button>` : ''}</div></div>`).join('')}</div>
 ${bad ? `<div class="pay"><h2>Fix ${bad > 1 ? 'the red items' : 'the red item'} to get your labels</h2><p style="margin:0">Tap Fix this to jump to the right question.</p></div>` : `<div class="pay"><h2>Your whole line · $49</h2><ul><li>Print-ready PDF for every product, at your label sizes</li><li>Avery and OnlineLabels templates</li><li>Rechecked when a rule changes, free for a year</li></ul><button type="button" class="btn" id="buy">Get my labels</button></div>`}
 <p class="small" style="margin-top:14px">Rules from 21 CFR 701, 740 and the Modernization of Cosmetics Regulation Act of 2022. Not legal advice.</p>`;
  },
};
function cflags(A: Analysis): string {
  const f = A.out.filter((o) => /drug|Anti-aging|Organic|soap/i.test(o[1]));
  if (!f.length) return `<div class="flag ok"><b>Cosmetic claims only</b>Standard cosmetic label rules apply.</div>`;
  return f.map(([k, t, d]) => `<div class="flag ${k}"><b>${esc(t)}</b>${d}</div>`).join('');
}
function pflag(A: Analysis): string {
  return `<div class="flag ok"><b>Front panel ${+A.a.toFixed(2)} sq in</b>Net quantity prints at least ${A.ts} inch tall${A.a > 5 ? ', in the bottom 30% of the front' : ''}: "${esc(netTxt())}".</div>`;
}
function peek(A: Analysis): string {
  return S.step >= 1 && S.step <= 4 ? `<div class="peek"><h2>Your label so far</h2>${label(A)}</div>` : '';
}

const view = must('#view');
function render(): void {
  const A = analyse();
  const st = STEPS[S.step] ?? 'kind';
  view.innerHTML = V[st](A) + peek(A);
  must('#prog').innerHTML = STEPS.slice(0, 5).map((_, i) => `<i class="${i <= S.step ? 'on' : ''}"></i>`).join('');
  must('#stepn').textContent = S.step < 5 ? `Step ${S.step + 1} of 5` : 'Your label';
  must('#back').style.visibility = S.step ? 'visible' : 'hidden';
  must('#next').textContent = S.step === 4 ? 'Make my label' : S.step === 5 ? 'Start another product' : 'Next';
  if (st === 'recipe') tot();
  const buy = $('#buy');
  if (st === 'label' && buy) buy.onclick = () => must<HTMLDialogElement>('#dlg').showModal();
  save();
}
function soft(): void {
  const A = analyse();
  const p = document.querySelector('.peek');
  if (p) p.outerHTML = peek(A);
  const c = $('#cflags');
  if (c) c.innerHTML = cflags(A);
  const pf = $('#pflag');
  if (pf) pf.innerHTML = pflag(A);
  save();
}
function tot(): void {
  const t = S.rec.reduce((a, r) => a + (+r[1] || 0), 0);
  const e = $('#tot');
  if (e) {
    e.textContent = +t.toFixed(2) + '%';
    e.style.color = Math.abs(t - 100) > 0.05 ? 'var(--bad)' : 'var(--ok)';
  }
}
view.addEventListener('click', (e) => {
  const b = e.target instanceof Element ? e.target.closest<HTMLButtonElement>('button') : null;
  if (!b) return;
  const d = b.dataset;
  if (d.go != null) {
    S.step = +d.go;
    render();
    scrollTo(0, 0);
  } else if (d.kind) {
    if (isKind(d.kind)) S = fresh(d.kind);
    render();
  } else if (d.claim) {
    const c = d.claim;
    const i = S.claims.indexOf(c);
    if (i < 0) S.claims.push(c);
    else S.claims.splice(i, 1);
    b.setAttribute('aria-pressed', String(i < 0));
    soft();
  } else if (d.del != null) {
    S.rec.splice(+d.del, 1);
    render();
  } else if (b.id === 'addr') {
    S.rec.push(['', 0]);
    render();
    const ins = document.querySelectorAll<HTMLInputElement>('#recs input[data-c="0"]');
    ins[ins.length - 1]?.focus();
  }
});
const FIELDS = {
  pname: 'name', extra: 'extra', size: 'size', unit: 'unit', lw: 'lw', lh: 'lh', brand: 'brand', city: 'city', contact: 'contact',
} as const satisfies Record<string, keyof State>;
const isField = (id: string): id is keyof typeof FIELDS => Object.hasOwn(FIELDS, id);
view.addEventListener('input', (e) => {
  const t = e.target;
  if (!(t instanceof HTMLInputElement || t instanceof HTMLSelectElement)) return;
  const { r, c } = t.dataset;
  if (r != null) {
    const row = S.rec[+r];
    if (row) {
      if (c === '1') row[1] = t.value;
      else row[0] = t.value;
    }
    tot();
    soft();
    return;
  }
  if (isField(t.id)) {
    S[FIELDS[t.id]] = t.value;
    soft();
  }
  if (t.id === 'small') {
    S.small = t.value === '1';
    soft();
  }
});
view.addEventListener('change', (e) => {
  const t = e.target;
  if (t instanceof Element && (t.id === 'unit' || t.id === 'small')) soft();
});
must('#next').onclick = () => {
  if (S.step === 5) S.step = 0;
  else S.step++;
  render();
  scrollTo(0, 0);
};
must('#back').onclick = () => {
  if (S.step > 0) S.step--;
  render();
  scrollTo(0, 0);
};
must('#dlgx').onclick = () => must<HTMLDialogElement>('#dlg').close();
render();
