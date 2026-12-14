import type * as Three from 'three';
import type { jsPDF as JsPDF } from 'jspdf';
import { design, ftin, DEPTH } from './engine.ts';
import type { Design, DeckInput, Lot, Result } from './engine.ts';
import { sheets } from './sheets.ts';
import type { Meta, SheetOpts } from './sheets.ts';
import { loadJsPDF } from '../../shared/jspdf-cdn.ts';
import { loadScript } from '../../shared/dom.ts';
import { downloads, errorCode } from '../../shared/claude.ts';

import type { Order, PaymentsHook, CheckoutResult } from './page.ts';
declare const THREE: typeof Three;
type SvgDoc = JsPDF & { svg(el: Element, o: { x: number; y: number; width: number; height: number }): Promise<unknown> };
type State = DeckInput & {
  shape: 'rect' | 'L'; wingSide: 'left' | 'right'; wingW: number; wingD: number; attach: string; state: string;
  soil: number; frost: number; snow: number; stairPos: number; lot: Lot;
};
type Key = keyof State & string;

const S: State = { shape: 'rect', wingSide: 'right', wingW: 10, wingD: 18, width: 15, depth: 12, height: 48, attach: 'ledger', decking: 'composite', stairs: 'front', species: 'southernPine', soil: 2000, frost: 24, snow: 40, stairPos: 0.72, state: '', lot: { lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, deckX: 12, street: '', rearReq: null, sideReq: null } };
try { Object.assign(S, JSON.parse(localStorage.getItem('deckwright') || '{}') as Partial<State>); } catch { /* bad saved state */ }
const NUMK: string[] = ['wingW', 'wingD', 'width', 'depth', 'height', 'soil', 'frost', 'snow', 'stairPos'];
const ENUMK: Record<string, string[]> = { shape: ['rect', 'L'], wingSide: ['left', 'right'], attach: ['ledger', 'free'], decking: ['wood54', 'wood2x', 'composite'], stairs: ['none', 'front', 'left', 'right'], species: ['southernPine', 'douglasFirLarch_hemFir_sprucePineFir', 'redwood_westernCedars_ponderosaPine_redPine'], state: ['', 'FL', 'CA', 'WA', 'other'] };
function prefill(o: Record<string, unknown> | null | undefined) {
  for (const [k, v] of Object.entries(o || {})) {
    if (NUMK.includes(k) && isFinite(Number(v))) (S as Record<string, unknown>)[k] = Number(v);
    else if (ENUMK[k] && ENUMK[k].includes(String(v))) (S as Record<string, unknown>)[k] = String(v);
    else if (k.startsWith('lot.')) { const kk = k.slice(4); S.lot = { ...(S.lot || {}), [kk]: kk === 'street' ? String(v).slice(0, 60) : Number(v) }; }
  }
}
try { const q = new URLSearchParams(location.search); if ([...q.keys()].length) prefill(Object.fromEntries(q)); } catch { /* no query */ }
addEventListener('message', (e: MessageEvent<{ type?: string; values?: Record<string, unknown> } | null>) => { if (e.data && e.data.type === 'deckwright:prefill') { prefill(e.data.values); if (window.deckApp) run(); } });
let D: Design | null = null, tab = 'A1', sheetList: { id: string; svg: string }[] = [];
const $ = <T extends HTMLElement = HTMLElement>(q: string): T => document.querySelector(q) as T;
const inputOf = (e: Event) => e.target as HTMLInputElement;
const LOTK: (keyof Lot)[] = ['lotW', 'lotD', 'houseW', 'houseD', 'houseL', 'front', 'deckX', 'street', 'rearReq', 'sideReq'];
const STEPS = ['Footings', 'Posts', 'Beam', 'Ledger and joists', 'Decking', 'Guards', 'Stairs'];

function bindControls() {
  document.querySelectorAll<HTMLElement>('.num').forEach((n) => {
    const k = n.dataset.k as Key, [dn, up] = n.querySelectorAll('button');
    const st = Number(n.dataset.step);
    dn.onclick = () => set(k, Math.max(Number(n.dataset.min), Number(S[k]) - st));
    up.onclick = () => set(k, Math.min(Number(n.dataset.max), Number(S[k]) + st));
  });
  document.querySelectorAll<HTMLElement>('.seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.onclick = () => set(g.dataset.k as Key, b.dataset.v)));
  for (const id of ['species', 'soil', 'frost', 'snow']) $('#' + id).onchange = (e) => set(id, id === 'species' ? inputOf(e).value : Number(inputOf(e).value));
  $('#state').onchange = (e) => { set('state', inputOf(e).value); paintOrder(); };
  for (const id of LOTK) $('#' + id).oninput = (e) => { const v = inputOf(e).value; S.lot = { ...(S.lot || {}), [id]: id === 'street' ? v : (v === '' ? null : Number(v)) }; set('lot', S.lot); };
  $('#zoom').onclick = () => $('#sheetwrap').classList.toggle('zoom');
  $('#pay').onclick = openCheckout;
  $('#mclose').onclick = () => $('#modal').classList.remove('on');
  $<HTMLFormElement>('#co').onsubmit = submitCheckout;
  $('#pdf').onclick = () => void downloadPdf();
  $('#step').oninput = (e) => showStep(Number(inputOf(e).value), true);
}
function syncControls() {
  document.querySelectorAll<HTMLElement>('.num').forEach((n) => { const k = n.dataset.k as Key, v = S[k] as unknown; n.querySelector('output')!.textContent = n.dataset.u === 'ft' ? `${v}'` : `${v}"`; });
  document.querySelectorAll<HTMLElement>('.seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(S[g.dataset.k as Key] === b.dataset.v))));
  $('#wingbox').style.display = S.shape === 'L' ? 'block' : 'none';
  $<HTMLSelectElement>('#species').value = S.species; $<HTMLSelectElement>('#state').value = S.state || ''; for (const id of LOTK) { const v = (S.lot || {})[id]; if (v != null && document.activeElement !== $('#' + id)) $<HTMLInputElement>('#' + id).value = String(v); } $<HTMLSelectElement>('#soil').value = String(S.soil); $<HTMLSelectElement>('#frost').value = String(S.frost); $<HTMLSelectElement>('#snow').value = String(S.snow || 40);
}
function set(k: string, v: unknown) { (S as Record<string, unknown>)[k] = v; try { localStorage.setItem('deckwright', JSON.stringify(S)); } catch { /* storage full */ } run(); }

function refused(reason: string, field?: string) {
  D = null; sheetList = [];
  $('#err').style.display = 'block'; $('#err').textContent = 'Outside the code tables. See why below.';
  const cell = document.createElement('div'); cell.className = 'no';
  const b = document.createElement('b'); b.textContent = 'No plan set';
  const sp = document.createElement('span'); sp.textContent = reason + ' Change that setting to see your plans.';
  cell.append(b, sp); $('#res').replaceChildren(cell);
  for (const id of ['#plans', '#buy']) $(id).style.display = 'none';
  const site = document.querySelector<HTMLDetailsElement>('details#site'), el = field ? document.getElementById(field) : null;
  if (site && (el ? site.contains(el) : /snow|soil|wind|exposure|seismic|lumber|frost/i.test(reason))) site.open = true;
}
function run() {
  syncControls();
  let r: Result; try { r = design(S); } catch { r = { ok: false, reason: 'Could not size this deck. Try other dimensions.' }; }
  $('#title').firstChild!.textContent = deckName();
  if (!r.ok) { refused(r.reason); return; }
  $('#err').style.display = 'none';
  for (const id of ['#plans', '#buy']) $(id).style.display = '';
  D = r;
  const warn = ({ FL: 'Florida requires deck plans sealed by a licensed engineer or architect, with wind-load design. This set is not engineered, so we don\'t sell it for Florida permits. Preview it free; engineer-sealed Florida plans are on the way.', CA: 'California guards are 42" in some cities, such as San Diego. Check your city\'s amendments.', WA: 'Some Washington cities, such as Seattle, use a 60 psf deck live load. Check your city\'s amendments.' } as Record<string, string>)[S.state];
  $('#warn').style.display = warn ? 'block' : 'none'; $('#warn').textContent = warn || '';
  const pass = r.checks.filter((c) => c.ok).length;
  const fl = r.footings.length;
  $('#res').innerHTML = [
    [`${r.joist.size.replace('x', '×')} @ ${r.spacing}"`, `Joists, ${ftin(r.joist.J)} span`],
    [r.beams.length > 1 ? `${r.beams.length} beams` : `(${r.beam.plies}) ${r.beam.size.replace('x', '×')}`, r.beams.length > 1 ? Object.entries(r.beams.reduce((m: Record<string, number>, b) => { const k = `(${b.spec.plies}) ${b.spec.size.replace('x', '×')}`; m[k] = (m[k] || 0) + 1; return m; }, {})).map(([k, n]) => n > 1 ? `${n} × ${k}` : k).join(', ') : `Beam on ${r.beam.n} posts`],
    [`${fl} × ${r.footings[0].dia}"`, `Footings, ${r.footings[0].depth}" deep`],
    [`$${Math.round(r.total).toLocaleString()}`, `Materials, ${r.mats.length} items`],
    [`${pass}/${r.checks.length}`, 'Code checks pass']
  ].map(([b, s], i) => `<div class="${i === 4 ? 'ok' : ''}"><b>${b}</b><span>${s}</span></div>`).join('');
  sheetList = sheets(r, meta());
  paintOrder();
  renderTabs();
  build3d(r);
}
function meta(_forPdf?: boolean): SheetOpts {
  const o = order();
  return { project: deckName(), date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), preview: !o && !window.__dwPaid, owner: o ? o.name : undefined, address: o ? o.addr : undefined };
}
function deckName() { return S.shape === 'L' ? `L-shaped deck, ${S.width + S.wingW}' wide` : `${S.width}' × ${S.depth}' deck`; }
function designKey() { return ['shape', 'wingSide', 'wingW', 'wingD', 'width', 'depth', 'height', 'attach', 'decking', 'stairs', 'species', 'soil', 'frost', 'snow'].map((k) => S[k as Key]).join('|'); }
function order(): Order | null { if (window.DeckwrightPayments) return null; try { const o = JSON.parse(localStorage.getItem('deckwright-order') || 'null') as Order | null; return o || window.__order || null; } catch { return window.__order || null; } }
function paintOrder() {
  const o = order();
  $('#paid').style.display = o ? 'block' : 'none';
  $('header .price').textContent = o ? 'Paid' : S.state === 'FL' ? 'Free preview' : '$79 plan set';
  $('#paid').textContent = o ? `Paid. Order ${o.id}. Your set is unlocked: no watermark, your name and address on every sheet.` : '';
  $('#pdf').textContent = o ? 'Download plan set PDF' : 'Download preview PDF';
  $('#pdfmsg').textContent = o ? '10 sheets, 11×17, ready to print or attach to a permit application.' : 'Free preview carries a watermark.';
  const fl = !o && S.state === 'FL';
  $('#buybox').innerHTML = o ? '<div class="big">Paid</div><button class="btn red" id="pay2" style="margin-top:10px;width:100%">Download plan set PDF</button>' : fl ? '<div class="big">Not in Florida</div><p style="margin:8px 0 0;font-size:14px;line-height:1.4">Florida needs engineer-sealed deck plans. This set isn\'t, so it isn\'t for sale there. The preview stays free.</p>' : '<div class="big">$79</div><button class="btn red" id="pay" style="margin-top:10px;width:100%">Buy plan set</button>';
  if (o) $('#pay2').onclick = () => void downloadPdf(); else if (!fl) $('#pay').onclick = openCheckout;
}
const Payments: PaymentsHook = window.DeckwrightPayments || {
  mode: 'test',
  async checkout(): Promise<CheckoutResult> {
    await new Promise((r) => setTimeout(r, 1400));
    return { ok: true, id: 'DW-' + Math.random().toString(36).slice(2, 8).toUpperCase() };
  }
};
function openCheckout() {
  if (S.state === 'FL') return;
  if (!D) return;
  $('#sum').innerHTML = [[`${deckName()}, ${S.height}" high`, ''], ['10 plan sheets, 11×17 PDF', ''], ['Materials and cut list', ''], ['Free redraw if the city asks for changes', ''], ['Total', '<b>$79.00</b>']].map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
  $('#coerr').textContent = '';
  $('#modal').classList.add('on');
  $('#c-name').focus();
}
async function submitCheckout(e: SubmitEvent) {
  e.preventDefault();
  const name = $<HTMLInputElement>('#c-name').value.trim(), addr = $<HTMLInputElement>('#c-addr').value.trim(), email = $<HTMLInputElement>('#c-email').value.trim();
  if (!name || !addr || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#coerr').textContent = 'Add your name, the site address and a valid email.'; return; }
  $<HTMLButtonElement>('#paynow').disabled = true; $('#paynow').textContent = 'Processing…';
  const res = await Payments.checkout({ kind: 'deck', amount: 7900, currency: 'usd', email, name, addr, design: designKey(), S });
  $<HTMLButtonElement>('#paynow').disabled = false; $('#paynow').textContent = 'Pay $79';
  if (res.redirect) { $<HTMLButtonElement>('#paynow').disabled = true; location.href = res.redirect; return; }
  if (!res.ok) { $('#coerr').textContent = res.error || 'Payment did not go through. Nothing was charged.'; return; }
  const o: Order = { id: res.id || '', name, addr, email, key: designKey() };
  window.__order = o;
  try { localStorage.setItem('deckwright-order', JSON.stringify(o)); } catch { /* storage full */ }
  $('#modal').classList.remove('on');
  run();
  $('#plans').scrollIntoView({ behavior: 'smooth' });
}
async function makePdf() {
  const jsPDF = await loadJsPDF();
  if (!window.svg2pdf) await loadScript('https://cdn.jsdelivr.net/npm/svg2pdf.js@2.2.4/dist/svg2pdf.umd.min.js');
  if (!window.PDF_FONTS) await loadScript('pdffont.js');
  const FONTS = window.PDF_FONTS!;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'tabloid', compress: true }) as SvgDoc;
  doc.addFileToVFS('LS-R.ttf', FONTS.regular); doc.addFont('LS-R.ttf', 'LS', 'normal');
  doc.addFileToVFS('LS-B.ttf', FONTS.bold); doc.addFont('LS-B.ttf', 'LS', 'bold');
  const list = sheets(D!, meta(true));
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-9999px;top:0;width:1700px'; document.body.appendChild(host);
  for (let i = 0; i < list.length; i++) {
    if (i) doc.addPage('tabloid', 'landscape');
    host.innerHTML = list[i].svg.replace(/font-family="[^"]*"/g, 'font-family="LS"').replace(/font-weight="800"/g, 'font-weight="bold"').replace(/font-weight="700"/g, 'font-weight="bold"');
    await doc.svg(host.firstElementChild!, { x: 0, y: 0, width: 1224, height: 792 });
  }
  host.remove();
  const o = order();
  doc.setProperties({ title: `Deck plan set, ${S.width} x ${S.depth}`, creator: 'Deckwright', subject: o ? o.addr : 'Preview' });
  return doc.output('blob') as Blob;
}
async function downloadPdf() {
  const b = $('#pdf'), msg = $('#pdfmsg');
  const prev = msg.textContent; msg.textContent = 'Drawing PDF…';
  try {
    const blob = await makePdf();
    window.__lastPdf = blob;
    const name = `deck-plans-${S.width}x${S.depth}${order() ? '' : '-preview'}.pdf`;
    const dl = await downloads();
    if (dl) { await dl.save({ filename: name, data: blob }); msg.textContent = 'Saved.'; }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); msg.textContent = 'Downloaded.'; }
  } catch (err) { msg.textContent = errorCode(err) === 'declined' ? prev : 'Could not save the PDF here. Open the page in a browser to download.'; }
}
function renderTabs() {
  const names: Record<string, string> = { A0: 'Site', A1: 'Plan', A2: 'Elevations', S1: 'Framing', S2: 'Footings', S3: 'Section', D1: 'Details', D2: 'Schedules', M1: 'Materials', C1: 'Code' };
  $('#tabs').innerHTML = sheetList.map((s) => `<button role="tab" data-id="${s.id}" aria-selected="${s.id === tab}">${s.id} ${names[s.id]}</button>`).join('');
  $('#tabs').querySelectorAll('button').forEach((b) => b.onclick = () => { tab = b.dataset.id ?? tab; renderTabs(); });
  $('#sheetwrap').innerHTML = sheetList.find((s) => s.id === tab)!.svg;
}

let renderer: Three.WebGLRenderer, scene: Three.Scene, camera: Three.PerspectiveCamera, group: Three.Group | undefined, yaw = -0.75, pitch = 0.42, dist = 0, auto = true, meshesByStep: Three.Mesh[][] = [], stepShown = 6, anim: { m: Three.Mesh; z: number; t0: number }[] = [];
const target = new THREE.Vector3();
function init3d() {
  const el = $('#view');
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  el.insertBefore(renderer.domElement, el.firstChild);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x6b7a4a, 0.75));
  const sun = new THREE.DirectionalLight(0xfff4e0, 0.95);
  sun.position.set(-18, 30, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 120 });
  scene.add(sun);
  scene.fog = new THREE.Fog(0xdde9f0, 60, 160);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x6f8f4c }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const ro = new ResizeObserver(resize); ro.observe(el);
  let drag: { x: number; y: number } | null = null, pinch: number | null = null;
  el.addEventListener('pointerdown', (e) => { if (e.target instanceof Element && e.target.closest('#hud')) return; drag = { x: e.clientX, y: e.clientY }; auto = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.008; pitch = Math.min(1.35, Math.max(0.08, pitch + (e.clientY - drag.y) * 0.006)); drag = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.min(120, Math.max(8, dist * (1 + e.deltaY * 0.001))); }, { passive: false });
  el.addEventListener('touchmove', (e) => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) dist = Math.min(120, Math.max(8, dist * pinch / d)); pinch = d; drag = null; } }, { passive: true });
  el.addEventListener('touchend', () => { pinch = null; });
  window.deck3d = { setView: (y: number, p: number, d?: number) => { yaw = y; pitch = p; if (d) dist = d; auto = false; }, auto: (v: boolean) => auto = v };
  loop();
}
function resize() { const el = $('#view'); const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
const MAT: Record<number, Three.MeshLambertMaterial> = {};
function mat(c: number) { return MAT[c] ||= new THREE.MeshLambertMaterial({ color: c }); }
function box(step: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry((x1 - x0) / 12, (z1 - z0) / 12, (y1 - y0) / 12), mat(color));
  m.position.set((x0 + x1) / 24, (z0 + z1) / 24, (y0 + y1) / 24);
  m.castShadow = true; m.receiveShadow = true; m.userData.z = m.position.y;
  (meshesByStep[step] ||= []).push(m); group!.add(m); return m;
}
function build3d(d: Design) {
  if (group) scene.remove(group);
  const grp = new THREE.Group(); group = grp; meshesByStep = [];
  const W = d.W, Dp = d.D, H = d.H, jd = DEPTH[d.joist.size], bd = DEPTH[d.beam.size], t = d.dk.t;
  const lum = 0xc9b07e, lumDk = 0xb39a68, deckC = d.inp.decking === 'composite' ? 0x7a6450 : 0xc4a874, conc = 0xb8b8b8;
  const hw = W + 240, hh = Math.max(H + 110, 150);
  const house = new THREE.Mesh(new THREE.BoxGeometry(hw / 12, hh / 12, 20 / 12), mat(0xe8e2d6));
  house.position.set(W / 24, hh / 24, -10 / 12 - 0.01); house.receiveShadow = true; grp.add(house);
  const door = new THREE.Mesh(new THREE.BoxGeometry(72 / 12, 82 / 12, 0.1), mat(0x4a5a66));
  door.position.set(W / 24, (H + 41) / 12, 0.01); grp.add(door);
  for (let i = 0; i < 2; i++) { const win = new THREE.Mesh(new THREE.BoxGeometry(40 / 12, 50 / 12, 0.1), mat(0x6f8796)); win.position.set((W / 2 + (i ? 1 : -1) * (W / 2 + 60)) / 12, (H + 60) / 12, 0.01); grp.add(win); }
  for (const f of d.footings) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(5 / 12, 5 / 12, 3 / 12, 28), mat(conc));
    c.position.set(f.x / 12, 1 / 12, f.y / 12); c.castShadow = c.receiveShadow = true; c.userData.z = 0;
    (meshesByStep[0] ||= []).push(c); grp.add(c);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(f.dia / 24, f.dia / 24, 0.4 / 12, 36), mat(0x7d6e58));
    ring.position.set(f.x / 12, 0.02, f.y / 12); (meshesByStep[0]).push(ring); ring.userData.z = 0; grp.add(ring);
  }
  const ps = d.post.size === '6x6' ? 5.5 : 3.5;
  const bBot = H - t - jd - bd;
  for (const p of d.posts) { const bm = d.beams.find((q) => q.y === p.y)!; box(1, p.x - ps / 2, p.y - ps / 2, 2, p.x + ps / 2, p.y + ps / 2, H - t - (bm.spec.flush ? 0 : jd) - DEPTH[bm.spec.size], lumDk); }
  for (const bm of d.beams) { const bdd = DEPTH[bm.spec.size], bb = H - t - (bm.spec.flush ? 0 : jd) - bdd; for (let i = 0; i < bm.spec.plies; i++) { const y0 = bm.y - bm.spec.plies * 0.75 + i * 1.5; box(2, bm.x0 ?? 0, y0, bb, bm.x1 ?? W, y0 + 1.5, bb + bdd, i % 2 ? lum : lumDk); } }
  const jBot = H - t - jd, y0 = d.attached ? 1.5 : 0;
  const bw = 5.5;
  for (const z of d.zones || [d]) {
    const ox = z.ox || 0, zW = z.W, zD = z.D, zjd = DEPTH[z.joist.size], zjb = H - t - zjd;
    if (d.attached) box(3, ox, 0, zjb - 0.75, ox + zW, 1.5, H - t, lumDk);
    for (const x of z.joistXs) box(3, ox + x - 0.75, y0, zjb, ox + x + 0.75, zD - 1.5, H - t, lum);
    box(3, ox, zD - 1.5, zjb, ox + zW, zD, H - t, lumDk);
    for (let r = 0; r < z.rows; r++) {
      const yy = r * z.pitch, y1 = Math.min(yy + bw, zD + 1);
      const br = [-1, ...z.breaksPerRow[r].map((b) => b - 1), zW + 1];
      for (let i = 0; i < br.length - 1; i++) box(4, ox + Math.max(br[i] + (i ? 0.06 : 0), d.zones && d.zones.length > 1 && ox > 0 && i === 0 ? 0 : -1), yy, H - t, ox + Math.min(br[i + 1] - 0.06, d.zones && d.zones.length > 1 && ox === 0 && i === br.length - 2 ? zW : zW + 1), y1, H, r % 5 === 2 ? deckC - 0x060606 : deckC);
    }
  }
  const rail = 0xf1efe9;
  if (d.guardReq) for (const g of d.guards) {
    const [ax, ay] = g.a, [bx, by] = g.b;
    const L = Math.hypot(bx - ax, by - ay), nb = Math.max(1, Math.ceil(L / 72));
    const along = (s: number): [number, number] => [ax + (bx - ax) * s, ay + (by - ay) * s];
    const inX = ax === bx;
    const off = (v: [number, number], o: number): [number, number] => inX ? [v[0] + (ax === 0 ? o : -o), v[1]] : [v[0], v[1] + (ay === 0 ? o : -o)];
    for (let i = 0; i <= nb; i++) { const [px, py] = off(along(i / nb), 1.75); box(5, px - 1.75, py - 1.75, jBot, px + 1.75, py + 1.75, H + 36, rail); }
    const [p0x, p0y] = off(g.a, 2), [p1x, p1y] = off(g.b, 2);
    const mnx = Math.min(p0x, p1x), mxx = Math.max(p0x, p1x), mny = Math.min(p0y, p1y), mxy = Math.max(p0y, p1y);
    if (inX) { box(5, mnx - 2.75, mny, H + 36, mnx + 2.75, mxy, H + 37.5, rail); box(5, mnx - 0.75, mny, H + 32, mnx + 0.75, mxy, H + 35.5, rail); box(5, mnx - 0.75, mny, H + 2, mnx + 0.75, mxy, H + 5.5, rail); }
    else { box(5, mnx, mny - 2.75, H + 36, mxx, mny + 2.75, H + 37.5, rail); box(5, mnx, mny - 0.75, H + 32, mxx, mny + 0.75, H + 35.5, rail); box(5, mnx, mny - 0.75, H + 2, mxx, mny + 0.75, H + 5.5, rail); }
    const nbal = Math.floor(L / 5.375);
    for (let i = 1; i < nbal; i++) { const [px, py] = off(along(i / nbal), 2); box(5, px - 0.75, py - 0.75, H + 5.5, px + 0.75, py + 0.75, H + 32, rail); }
  }
  const st = d.stairs;
  if (st) {
    const n = st.risers;
    for (let i = 1; i < n; i++) {
      const top = H - i * st.riser, a = (i - 1) * st.run, b = a + st.run + 1;
      if (st.side === 'front') box(6, st.x0, (st.fy ?? Dp) + a, top - 1, st.x0 + st.width, (st.fy ?? Dp) + b, top, deckC);
      else if (st.side === 'left') box(6, -b, st.x0, top - 1, -a, st.x0 + st.width, top, deckC);
      else box(6, W + a, st.x0, top - 1, W + b, st.x0 + st.width, top, deckC);
    }
    const run = st.totalRun;
    for (let k = 0; k < st.stringers; k++) {
      const o = 1 + k * (st.width - 3) / (st.stringers - 1);
      const geo = new THREE.BoxGeometry(1.5 / 12, 9 / 12, Math.hypot(run + st.run, H) / 12);
      const m = new THREE.Mesh(geo, mat(lumDk));
      const ang = Math.atan2(H, run + st.run);
      if (st.side === 'front') { m.position.set((st.x0 + o) / 12, (H / 2 - st.riser - 5) / 12, ((st.fy ?? Dp) + (run + st.run) / 2) / 12); m.rotation.x = ang; }
      else if (st.side === 'left') { m.position.set(-(run + st.run) / 24, (H / 2 - st.riser - 5) / 12, (st.x0 + o) / 12); m.rotation.y = Math.PI / 2; m.rotation.x = ang; }
      else { m.position.set((W + (run + st.run) / 2) / 12, (H / 2 - st.riser - 5) / 12, (st.x0 + o) / 12); m.rotation.y = -Math.PI / 2; m.rotation.x = ang; }
      m.castShadow = true; m.userData.z = H / 24; (meshesByStep[6] ||= []).push(m); grp.add(m);
    }
    if (st.handrail) for (const e of [0, st.width]) {
      const R2 = run + st.run;
      const hr = new THREE.Mesh(new THREE.BoxGeometry(2 / 12, 2 / 12, Math.hypot(R2, H) / 12), mat(rail));
      const ang = Math.atan2(H, R2);
      if (st.side === 'front') { hr.position.set((st.x0 + e) / 12, (H / 2 + 36) / 12, (Dp + R2 / 2) / 12); hr.rotation.x = ang; }
      else if (st.side === 'left') { hr.position.set(-R2 / 24, (H / 2 + 36) / 12, (st.x0 + e) / 12); hr.rotation.y = Math.PI / 2; hr.rotation.x = ang; }
      else { hr.position.set((W + R2 / 2) / 12, (H / 2 + 36) / 12, (st.x0 + e) / 12); hr.rotation.y = -Math.PI / 2; hr.rotation.x = ang; }
      const pe = R2 - 8;
      if (st.side === 'front') box(6, st.x0 + e - 1.75, Dp + pe - 1.75, 0, st.x0 + e + 1.75, Dp + pe + 1.75, 40, rail);
      else if (st.side === 'left') box(6, -pe - 1.75, st.x0 + e - 1.75, 0, -pe + 1.75, st.x0 + e + 1.75, 40, rail);
      else box(6, W + pe - 1.75, st.x0 + e - 1.75, 0, W + pe + 1.75, st.x0 + e + 1.75, 40, rail);
      hr.castShadow = true; hr.userData.z = H / 12; (meshesByStep[6]).push(hr); grp.add(hr);
    }
  }
  scene.add(grp);
  const x0 = st && st.side === 'left' ? -st.totalRun - 12 : 0, x1 = W + (st && st.side === 'right' ? st.totalRun + 12 : 0), z1 = Math.max(Dp, st && st.side === 'front' ? (st.fy ?? Dp) + st.totalRun + 12 : 0);
  target.set((x0 + x1) / 24, H / 30, z1 / 24);
  const r = Math.hypot(x1 - x0, z1, H + 40) / 24;
  const vf = camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * camera.aspect);
  const want = r / Math.sin(Math.min(vf, hf)) * 1.3;
  if (!dist || Math.abs(dist - want) > want * 0.35) dist = want;
  const fog = scene.fog as Three.Fog; fog.near = dist * 1.1; fog.far = dist * 3;
  showStep(stepShown, false);
}
function showStep(s: number, animate: boolean) {
  const prev = stepShown; stepShown = s;
  $<HTMLInputElement>('#step').value = String(s);
  $('#stepname').textContent = `${s + 1}. ${STEPS[s]}${s === 6 ? ' (finished)' : ''}`;
  meshesByStep.forEach((ms, i) => (ms || []).forEach((m) => {
    m.visible = i <= s;
    if (animate && i === s && s > prev) { m.position.y = m.userData.z + 3; anim.push({ m, z: m.userData.z, t0: performance.now() + Math.random() * 300 }); }
  }));
}
function loop() {
  requestAnimationFrame(loop);
  if (auto) yaw += 0.0025;
  const now = performance.now();
  anim = anim.filter((a) => { const k = Math.min(1, Math.max(0, (now - a.t0) / 450)); a.m.position.y = a.z + 3 * (1 - k) ** 3; return k < 1; });
  camera.position.set(target.x + dist * Math.cos(pitch) * Math.sin(yaw), target.y + dist * Math.sin(pitch), target.z + dist * Math.cos(pitch) * Math.cos(yaw));
  camera.lookAt(target);
  renderer.render(scene, camera);
}

bindControls();
init3d(); run(); window.Deckwright = { prefill: (o) => { prefill(o); run(); } }; window.deckApp = { S, set, showStep, tab: (t: string) => { tab = t; renderTabs(); } };
