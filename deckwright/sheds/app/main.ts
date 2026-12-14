import type * as Three from 'three';
import type { jsPDF as JsPDF } from 'jspdf';
import { design, ftin } from './shed-engine.ts';
import type { ShedDesign, ShedInput, ShedRefusal } from './shed-engine.ts';
import { sheets, NAMES } from './shed-sheets-a.ts';
import type { ShedSheetOpts } from './shed-core.ts';
import { loadJsPDF } from '../../../shared/jspdf-cdn.ts';
import { loadScript } from '../../../shared/dom.ts';
import { downloads, errorCode } from '../../../shared/claude.ts';

import type { Order, PaymentsHook, CheckoutResult } from '../../app/page.ts';
declare const THREE: typeof Three;
type SvgDoc = JsPDF & { svg(el: Element, o: { x: number; y: number; width: number; height: number }): Promise<unknown> };
interface State {
  width: number; length: number; pitch: string; door: string; doorWall: string; windows: string; load: string; wind: string;
  exposure: string; sdc: string; species: string; state: string; hill: boolean; lot: Record<string, number | string | null>;
}
type Key = keyof State;
type XY = [number, number];
const inputOf = (e: Event) => e.target as HTMLInputElement;

const S: State = { width: 10, length: 12, pitch: '6', door: '48', doorWall: 'front', windows: '1', load: 'S30', wind: '115', exposure: 'B', sdc: 'B', species: 'SPF', state: '', hill: false, lot: { lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, shedRear: 10, shedLeft: 8, street: '' } };
try { Object.assign(S, JSON.parse(localStorage.getItem('deckwright-shed') || '{}') as Partial<State>); } catch { /* bad saved state */ }
const NUMK: string[] = ['width', 'length'];
const ENUMK: Record<string, string[]> = { pitch: ['4', '6', '8', '12'], door: ['36', '48', '60', '72'], doorWall: ['front', 'side'], windows: ['0', '1', '2'], load: ['LL20', 'S30', 'S50', 'S70', 'over'], wind: ['110', '115', '120', '130', '135', '140'], exposure: ['B', 'C', 'D'], sdc: ['B', 'D0', 'D1', 'D2', 'E'], species: ['SPF', 'DFL', 'HF', 'SP'], state: ['', 'FL', 'other'] };
function prefill(o: Record<string, unknown> | null | undefined) { for (const [k, v] of Object.entries(o || {})) { if (NUMK.includes(k) && isFinite(Number(v))) (S as unknown as Record<string, unknown>)[k] = Number(v); else if (ENUMK[k] && ENUMK[k].includes(String(v))) (S as unknown as Record<string, unknown>)[k] = String(v); } }
try { const q = new URLSearchParams(location.search); if ([...q.keys()].length) prefill(Object.fromEntries(q)); } catch { /* no query */ }
let D: ShedDesign | null = null, tab = 'A2', sheetList: { id: string; svg: string }[] = [];
const $ = <T extends HTMLElement = HTMLElement>(q: string): T => document.querySelector(q) as T;
const LOTK = ['lotW', 'lotD', 'houseW', 'houseD', 'houseL', 'front', 'shedRear', 'shedLeft', 'street'];
const SELK: Key[] = ['load', 'wind', 'exposure', 'sdc', 'species', 'state'];
const STEPS = ['Slab', 'Wall framing', 'Wall sheathing', 'Roof framing', 'Roof', 'Siding and trim'];
function bindControls() {
  document.querySelectorAll<HTMLElement>('.num').forEach((n) => { const k = n.dataset.k as Key, [dn, up] = n.querySelectorAll('button'), st = Number(n.dataset.step); dn.onclick = () => set(k, Math.max(Number(n.dataset.min), Number(S[k]) - st)); up.onclick = () => set(k, Math.min(Number(n.dataset.max), Number(S[k]) + st)); });
  document.querySelectorAll<HTMLElement>('.seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.onclick = () => set(g.dataset.k as Key, b.dataset.v)));
  for (const id of SELK) $('#' + id).onchange = (e) => { set(id, inputOf(e).value); paintOrder(); };
  $('#hill').onchange = (e) => set('hill', inputOf(e).checked);
  for (const id of LOTK) $('#' + id).oninput = (e) => { const v = inputOf(e).value; S.lot = { ...(S.lot || {}), [id]: id === 'street' ? v : (v === '' ? null : Number(v)) }; set('lot', S.lot); };
  $('#zoom').onclick = () => $('#sheetwrap').classList.toggle('zoom');
  $('#pay').onclick = openCheckout; $('#mclose').onclick = () => $('#modal').classList.remove('on'); $<HTMLFormElement>('#co').onsubmit = submitCheckout;
  $('#pdf').onclick = () => void downloadPdf(); $('#step').oninput = (e) => showStep(Number(inputOf(e).value), true);
}
function syncControls() {
  document.querySelectorAll<HTMLElement>('.num').forEach((n) => { n.querySelector('output')!.textContent = `${S[n.dataset.k as Key]}'`; });
  document.querySelectorAll<HTMLElement>('.seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(String(S[g.dataset.k as Key]) === b.dataset.v))));
  for (const id of SELK) $<HTMLInputElement>('#' + id).value = String(S[id] || '');
  $<HTMLInputElement>('#hill').checked = !!S.hill;
  for (const id of LOTK) { const v = (S.lot || {})[id]; if (v != null && document.activeElement !== $('#' + id)) $<HTMLInputElement>('#' + id).value = String(v); }
}
function set(k: string, v: unknown) { (S as unknown as Record<string, unknown>)[k] = v; try { localStorage.setItem('deckwright-shed', JSON.stringify(S)); } catch { /* storage full */ } run(); }
const shedName = () => `${S.width}' × ${S.length}' shed`;
function inputs(): ShedInput { return { ...S, wind: Number(S.wind), pitch: Number(S.pitch), door: Number(S.door), windows: Number(S.windows) }; }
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
  let r: ShedDesign | ShedRefusal | { ok: false; reason: string }; try { r = design(inputs()); } catch { r = { ok: false, reason: 'Could not size this shed. Try other dimensions.' }; }
  $('#title').firstChild!.textContent = shedName();
  if (!r.ok) { refused(r.reason, 'field' in r ? r.field : undefined); return; }
  $('#err').style.display = 'none';
  for (const id of ['#plans', '#buy']) $(id).style.display = '';
  D = r;
  const warn = S.state === 'FL' ? 'Florida requires building plans sealed by a licensed design professional. This set is not engineered, so we don\'t sell it for Florida permits. Preview it free.' : (S.width * S.length <= 200 ? 'At 200 sq ft or less, many building departments don\'t require a permit for a detached shed (IRC R105.2). Zoning setbacks still apply. Check before you buy.' : '');
  $('#warn').style.display = warn ? 'block' : 'none'; $('#warn').textContent = warn;
  const pass = r.checks.filter((c) => c.ok).length;
  $('#res').innerHTML = [
    [`${r.rafter.size.replace('x', '×')} @ 16"`, `Rafters, ${ftin(r.run)} span`],
    [`${r.up.rafter} lb`, 'Uplift tie, each rafter'],
    [`${(r.W * r.L / 144).toFixed(0)} sq ft`, `Slab, ${r.footW}" thickened edge`],
    [`$${Math.round(r.total).toLocaleString()}`, `Materials, ${r.mats.length} items`],
    [`${pass}/${r.checks.length}`, 'Code checks pass']
  ].map(([b, s], i) => `<div class="${i === 4 ? 'ok' : ''}"><b>${b}</b><span>${s}</span></div>`).join('');
  sheetList = sheets(r, meta());
  paintOrder(); renderTabs(); build3d(r);
}
function order(): Order | null { if (window.DeckwrightPayments) return null; try { return (JSON.parse(localStorage.getItem('deckwright-shed-order') || 'null') as Order | null) || window.__order || null; } catch { return window.__order || null; } }
function meta(): ShedSheetOpts { const o = order(); return { project: shedName(), date: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }), preview: !o && !window.__dwPaid, owner: o ? o.name : undefined, address: o ? o.addr : undefined }; }
function paintOrder() {
  const o = order(), fl = !o && S.state === 'FL';
  $('#paid').style.display = o ? 'block' : 'none';
  $('header .price').textContent = o ? 'Paid' : fl ? 'Free preview' : '$49 plan set';
  $('#paid').textContent = o ? `Paid. Order ${o.id}. Your set is unlocked: no watermark, your name and address on every sheet.` : '';
  $('#pdf').textContent = o ? 'Download plan set PDF' : 'Download preview PDF';
  $('#pdfmsg').textContent = o ? '9 sheets, 11×17, ready to print.' : 'Free preview carries a watermark.';
  $('#buybox').innerHTML = o ? '<div class="big">Paid</div><button class="btn red" id="pay2" style="margin-top:10px;width:100%">Download plan set PDF</button>' : fl ? '<div class="big">Not in Florida</div><p style="margin:8px 0 0;font-size:14px;line-height:1.4">Florida needs sealed plans. This set isn\'t, so it isn\'t for sale there. The preview stays free.</p>' : '<div class="big">$49</div><button class="btn red" id="pay" style="margin-top:10px;width:100%">Buy plan set</button>';
  if (o) $('#pay2').onclick = () => void downloadPdf(); else if (!fl) $('#pay').onclick = openCheckout;
}
const Payments: PaymentsHook = window.DeckwrightPayments || { mode: 'test', async checkout(): Promise<CheckoutResult> { await new Promise((r) => setTimeout(r, 1400)); return { ok: true, id: 'DS-' + Math.random().toString(36).slice(2, 8).toUpperCase() }; } };
function openCheckout() {
  if (S.state === 'FL' || !D) return;
  $('#sum').innerHTML = [[shedName(), ''], ['9 plan sheets, 11×17 PDF', ''], ['Materials and cut list', ''], ['Free redraw if the city asks for changes', ''], ['Total', '<b>$49.00</b>']].map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
  $('#coerr').textContent = ''; $('#modal').classList.add('on'); $('#c-name').focus();
}
async function submitCheckout(e: SubmitEvent) {
  e.preventDefault();
  const name = $<HTMLInputElement>('#c-name').value.trim(), addr = $<HTMLInputElement>('#c-addr').value.trim(), email = $<HTMLInputElement>('#c-email').value.trim();
  if (!name || !addr || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $('#coerr').textContent = 'Add your name, the site address and a valid email.'; return; }
  $<HTMLButtonElement>('#paynow').disabled = true; $('#paynow').textContent = 'Processing…';
  const res = await Payments.checkout({ kind: 'shed', email, name, addr, S });
  $<HTMLButtonElement>('#paynow').disabled = false; $('#paynow').textContent = 'Pay $49';
  if (res.redirect) { $<HTMLButtonElement>('#paynow').disabled = true; location.href = res.redirect; return; }
  if (!res.ok) { $('#coerr').textContent = res.error || 'Payment did not go through. Nothing was charged.'; return; }
  const o: Order = { id: res.id || '', name, addr, email };
  window.__order = o; try { localStorage.setItem('deckwright-shed-order', JSON.stringify(o)); } catch { /* storage full */ }
  $('#modal').classList.remove('on'); run(); $('#plans').scrollIntoView({ behavior: 'smooth' });
}
async function makePdf() {
  const jsPDF = await loadJsPDF();
  if (!window.svg2pdf) await loadScript('https://cdn.jsdelivr.net/npm/svg2pdf.js@2.2.4/dist/svg2pdf.umd.min.js');
  if (!window.PDF_FONTS) await loadScript('pdffont.js');
  const FONTS = window.PDF_FONTS!;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'tabloid', compress: true }) as SvgDoc;
  doc.addFileToVFS('LS-R.ttf', FONTS.regular); doc.addFont('LS-R.ttf', 'LS', 'normal');
  doc.addFileToVFS('LS-B.ttf', FONTS.bold); doc.addFont('LS-B.ttf', 'LS', 'bold');
  const list = sheets(D!, meta());
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-9999px;top:0;width:1700px'; document.body.appendChild(host);
  for (let i = 0; i < list.length; i++) {
    if (i) doc.addPage('tabloid', 'landscape');
    host.innerHTML = list[i].svg.replace(/font-family="[^"]*"/g, 'font-family="LS"').replace(/font-weight="800"/g, 'font-weight="bold"').replace(/font-weight="700"/g, 'font-weight="bold"');
    await doc.svg(host.firstElementChild!, { x: 0, y: 0, width: 1224, height: 792 });
  }
  host.remove();
  doc.setProperties({ title: `Shed plan set, ${S.width} x ${S.length}`, creator: 'Deckwright' });
  return doc.output('blob') as Blob;
}
async function downloadPdf() {
  const msg = $('#pdfmsg'), prev = msg.textContent; msg.textContent = 'Drawing PDF…';
  try {
    const blob = await makePdf(); window.__lastPdf = blob;
    const name = `shed-plans-${S.width}x${S.length}${order() ? '' : '-preview'}.pdf`;
    const dl = await downloads();
    if (dl) { await dl.save({ filename: name, data: blob }); msg.textContent = 'Saved.'; }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); msg.textContent = 'Downloaded.'; }
  } catch (err) { msg.textContent = errorCode(err) === 'declined' ? prev : 'Could not save the PDF here. Open the page in a browser to download.'; }
}
function renderTabs() {
  $('#tabs').innerHTML = sheetList.map((s) => `<button role="tab" data-id="${s.id}" aria-selected="${s.id === tab}">${s.id} ${NAMES[s.id]}</button>`).join('');
  $('#tabs').querySelectorAll('button').forEach((b) => b.onclick = () => { tab = b.dataset.id ?? tab; renderTabs(); });
  $('#sheetwrap').innerHTML = (sheetList.find((s) => s.id === tab) || sheetList[0]).svg;
}

let renderer: Three.WebGLRenderer, scene: Three.Scene, camera: Three.PerspectiveCamera, group: Three.Group | undefined, yaw = 2.55, pitch3 = 0.5, dist = 0, auto = true, byStep: Three.Mesh[][] = [], stepShown = 5, anim: { m: Three.Mesh; z: number; t0: number }[] = [];
const target = new THREE.Vector3();
function init3d() {
  const el = $('#view');
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputEncoding = THREE.sRGBEncoding;
  el.insertBefore(renderer.domElement, el.firstChild);
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(38, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x6b7a4a, 0.6));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.1); sun.position.set(14, 30, -22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 120 }); scene.add(sun);
  scene.fog = new THREE.Fog(0xdde9f0, 60, 160);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), (() => { const m = new THREE.MeshLambertMaterial({ color: 0x6f8f4c }); m.color.convertSRGBToLinear(); return m; })()); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  new ResizeObserver(resize).observe(el);
  let drag: { x: number; y: number } | null = null, pinch: number | null = null;
  el.addEventListener('pointerdown', (e) => { if (e.target instanceof Element && e.target.closest('#hud')) return; drag = { x: e.clientX, y: e.clientY }; auto = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (!drag) return; yaw -= (e.clientX - drag.x) * 0.008; pitch3 = Math.min(1.35, Math.max(0.05, pitch3 + (e.clientY - drag.y) * 0.006)); drag = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('pointerup', () => { drag = null; });
  el.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.min(120, Math.max(8, dist * (1 + e.deltaY * 0.001))); }, { passive: false });
  el.addEventListener('touchmove', (e) => { if (e.touches.length === 2) { const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) dist = Math.min(120, Math.max(8, dist * pinch / d)); pinch = d; drag = null; } }, { passive: true });
  el.addEventListener('touchend', () => { pinch = null; });
  window.shed3d = { setView: (y: number, p: number, d?: number) => { yaw = y; pitch3 = p; if (d) dist = d; auto = false; }, auto: (v: boolean) => auto = v };
  loop();
}
function resize() { const el = $('#view'); renderer.setSize(el.clientWidth, el.clientHeight, false); camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); }
const MAT: Record<string, Three.MeshLambertMaterial> = {}; const mat = (c: number, o?: boolean) => MAT[c + (o ? 'd' : '')] ||= (() => { const m = new THREE.MeshLambertMaterial({ color: c, side: o ? THREE.DoubleSide : THREE.FrontSide }); m.color.convertSRGBToLinear(); return m; })();
function put(step: number, m: Three.Mesh) { m.castShadow = true; m.receiveShadow = true; m.userData.z = m.position.y; (byStep[step] ||= []).push(m); group!.add(m); return m; }
function box(step: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number) { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) / 12, Math.abs(z1 - z0) / 12, Math.abs(y1 - y0) / 12), mat(c)); m.position.set((x0 + x1) / 24, (z0 + z1) / 24, (y0 + y1) / 24); return put(step, m); }
function slabShape(step: number, pts: XY[], depth: number, c: number, plane: string, at: number) {
  const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a / 12, b / 12)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth / 12, bevelEnabled: false });
  const m = new THREE.Mesh(g, mat(c, true));
  if (plane === 'xz') { m.position.set(0, 0, at / 12); } else { m.rotation.y = -Math.PI / 2; m.position.set(at / 12, 0, 0); }
  return put(step, m);
}
function build3d(d: ShedDesign) {
  if (group) scene.remove(group);
  const grp = new THREE.Group(); group = grp; byStep = [];
  const W = d.W, Lg = d.L, up = d.slabUp, H = d.wallH, p = d.pitch / 12, ov = d.overhang;
  const lum = 0xd9c08f, lumDk = 0xc4a874, osb = 0xc9a66b, conc = 0xbdbdbd, siding = 0x9fb39a, trim = 0xffffff, roofC = 0x3a4147, doorC = 0xf1efe9, glass = 0x8fb0c4;
  box(0, -2, -2, 0, W + 2, Lg + 2, up, conc);
  const Z = (z: number) => z + up;
  const studsAlong = (len: number, ops: ShedDesign['walls'][number]['ops'], _top?: unknown) => { const out: number[] = []; for (let x = 0.75; x < len - 1; x += 16) out.push(x); out.push(len - 0.75); return out.filter((x) => !ops.some((o) => x > o.c - o.w / 2 - 1 && x < o.c + o.w / 2 + 1)); };
  const wallOps = (i: number) => d.walls[i].ops;
  const ry = (x: number) => H + Math.max(0, W / 2 - Math.abs(x - W / 2)) * p;
  for (const [i, y0] of [[0, 0], [1, Lg - 3.5]]) {
    const ops = wallOps(i);
    box(1, 0, y0, Z(0), W, y0 + 3.5, Z(1.5), 0xa9b89a);
    for (const x of studsAlong(W, ops)) box(1, x - 0.75, y0, Z(1.5), x + 0.75, y0 + 3.5, Z(ry(x) - 1), lum);
    for (const o of ops) { const a = o.c - o.w / 2, b = o.c + o.w / 2; box(1, a - 1.5, y0, Z(1.5), a, y0 + 3.5, Z(o.h), lumDk); box(1, b, y0, Z(1.5), b + 1.5, y0 + 3.5, Z(o.h), lumDk); for (const x of [a - 2.25, b + 2.25]) box(1, x - 0.75, y0, Z(1.5), x + 0.75, y0 + 3.5, Z(ry(x) - 1), lum); box(1, a - 1.5, y0, Z(o.h), b + 1.5, y0 + 3.5, Z(o.h + 5.5), lumDk); for (let x = Math.ceil(a / 16) * 16 + 0.75; x < b; x += 16) box(1, x - 0.75, y0, Z(o.h + 5.5), x + 0.75, y0 + 3.5, Z(ry(x) - 1), lum); }
  }
  for (const [i, x0] of [[2, 0], [3, W - 3.5]]) {
    const ops = i === 2 ? wallOps(2).map((o) => ({ ...o })) : wallOps(3);
    box(1, x0, 3.5, Z(0), x0 + 3.5, Lg - 3.5, Z(1.5), 0xa9b89a);
    box(1, x0, 0, Z(H - 3), x0 + 3.5, Lg, Z(H), lumDk);
    for (const y of studsAlong(Lg, ops)) if (y > 3 && y < Lg - 3) box(1, x0, y - 0.75, Z(1.5), x0 + 3.5, y + 0.75, Z(H - 3), lum);
    for (const o of ops) { const a = o.c - o.w / 2, b = o.c + o.w / 2, top = o.kind === 'win' ? d.win.head : o.h, hd = 7.25; box(1, x0, a - 1.5, Z(1.5), x0 + 3.5, b + 1.5, Z(1.5), lumDk); box(1, x0, a - 3, Z(1.5), x0 + 3.5, a, Z(top), lumDk); box(1, x0, b, Z(1.5), x0 + 3.5, b + 3, Z(top), lumDk); box(1, x0, a - 3, Z(top), x0 + 3.5, b + 3, Z(top + hd), lumDk); if (o.kind === 'win') box(1, x0, a, Z(top - o.h - 1.5), x0 + 3.5, b, Z(top - o.h), lumDk); }
  }
  const sheath = (step: number, c: number, t: number, off: number) => {
    for (const [i, y] of [[0, -off - t], [1, Lg + off]]) {
      const ops = wallOps(i);
      const pts: XY[] = [[-off, 0], [W + off, 0], [W + off, H], [W / 2, H + (W / 2 + off) * p], [-off, H]];
      const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a / 12, b / 12)));
      for (const o of ops) { const h = new THREE.Path(); const a = o.c - o.w / 2, b = o.c + o.w / 2; h.moveTo(a / 12, 0.01); h.lineTo(b / 12, 0.01); h.lineTo(b / 12, o.h / 12); h.lineTo(a / 12, o.h / 12); h.lineTo(a / 12, 0.01); sh.holes.push(h); }
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: t / 12, bevelEnabled: false }), mat(c, true));
      m.position.set(0, up / 12, y / 12); put(step, m);
    }
    for (const [i, x] of [[2, -off - t], [3, W + off]]) {
      const ops = wallOps(i).map((o) => o.kind === 'win' ? { ...o, top: d.win.head } : { ...o, top: o.h });
      const sh = new THREE.Shape(([[-off, 0], [Lg + off, 0], [Lg + off, H], [-off, H]] as XY[]).map(([a, b]) => new THREE.Vector2(a / 12, b / 12)));
      for (const o of ops) { const h = new THREE.Path(); const a = o.c - o.w / 2, b = o.c + o.w / 2, lo = o.kind === 'win' ? o.top - o.h : 0.1; h.moveTo(a / 12, lo / 12); h.lineTo(b / 12, lo / 12); h.lineTo(b / 12, o.top / 12); h.lineTo(a / 12, o.top / 12); h.lineTo(a / 12, lo / 12); sh.holes.push(h); }
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: t / 12, bevelEnabled: false }), mat(c, true));
      m.rotation.y = -Math.PI / 2; m.position.set((x + t) / 12, up / 12, 0); put(step, m);
    }
  };
  sheath(2, osb, 0.5, 0);
  sheath(5, siding, 0.6, 0.5);
  const rd = ({ '2x4': 3.5, '2x6': 5.5, '2x8': 7.25, '2x10': 9.25, '2x12': 11.25 } as Record<string, number>)[d.rafter.size];
  const ang = Math.atan(p), rlen = (W / 2 + ov) / Math.cos(ang);
  for (const y of d.rafter.ys) for (const sgn of [-1, 1]) {
    const g = new THREE.BoxGeometry(rlen / 12, rd / 12, 1.5 / 12), m = new THREE.Mesh(g, mat(lum));
    const cx = sgn < 0 ? (W / 2 - ov) / 2 - ov / 2 + ov / 2 : 0;
    const mx = sgn < 0 ? (-ov + W / 2) / 2 : (W / 2 + W + ov) / 2, mz = H + (W / 2 - Math.abs(mx - W / 2)) * p + rd / 2 / Math.cos(ang);
    m.position.set(mx / 12, Z(mz) / 12, y / 12); m.rotation.z = sgn < 0 ? ang : -ang; put(3, m);
    box(3, 0, y - 0.75, Z(H), W, y + 0.75, Z(H + 3.5), lumDk);
  }
  box(3, W / 2 - 0.75, 0, Z(H + W / 2 * p + 1), W / 2 + 0.75, Lg, Z(H + W / 2 * p + 1 + ({ '2x4': 5.5, '2x6': 7.25, '2x8': 9.25, '2x10': 11.25, '2x12': 11.25 } as Record<string, number>)[d.rafter.size]), lumDk);
  for (const [step, c, t, lift] of [[4, osb, 0.5, 0], [4, roofC, 0.6, 0.55]] as [number, number, number, number][]) for (const sgn of [-1, 1]) {
    const g = new THREE.BoxGeometry((rlen + 1) / 12, t / 12, (Lg + 2) / 12), m = new THREE.Mesh(g, mat(c));
    const mx = sgn < 0 ? (-ov + W / 2) / 2 : (W / 2 + W + ov) / 2, mz = H + (W / 2 - Math.abs(mx - W / 2)) * p + rd / Math.cos(ang) + (lift + t / 2) / Math.cos(ang);
    m.position.set(mx / 12, Z(mz) / 12, Lg / 24); m.rotation.z = sgn < 0 ? ang : -ang; put(step, m);
  }
  for (const yy of [-1.6, Lg + 0.1]) for (const sgn of [-1, 1]) {
    const g = new THREE.BoxGeometry((rlen + 2) / 12, (rd + 2) / 12, 1.5 / 12), m = new THREE.Mesh(g, mat(trim));
    const mx = sgn < 0 ? (-ov + W / 2) / 2 : (W / 2 + W + ov) / 2, mz = H + (W / 2 - Math.abs(mx - W / 2)) * p + (rd / 2 + 1) / Math.cos(ang);
    m.position.set(mx / 12, Z(mz) / 12, (yy + 0.75) / 12); m.rotation.z = sgn < 0 ? ang : -ang; put(5, m);
  }
  const fz = H - ov * p;
  box(5, -ov - 0.75, -1, Z(fz - 1), -ov + 0.75, Lg + 1, Z(fz + rd), trim); box(5, W + ov - 0.75, -1, Z(fz - 1), W + ov + 0.75, Lg + 1, Z(fz + rd), trim);
  for (const [i, y] of [[0, -1.6], [1, Lg + 1.1]]) for (const o of wallOps(i)) if (o.kind === 'door') { box(5, o.c - o.w / 2 + 1, y, Z(0), o.c + o.w / 2 - 1, y + 0.5, Z(80), doorC); box(5, o.c - o.w / 2 - 2, y - 0.4, Z(80), o.c + o.w / 2 + 2, y + 0.5, Z(84), trim); for (const e of [o.c - o.w / 2 - 2, o.c + o.w / 2 - 1]) box(5, e, y - 0.4, Z(0), e + 3, y + 0.5, Z(80), trim); if (d.door.w > 48) box(5, o.c - 0.4, y - 0.3, Z(0), o.c + 0.4, y + 0.5, Z(80), 0x8a8a8a); for (const fy of [8, 40, 72]) box(5, o.c - o.w / 2 + 2, y - 0.3, Z(fy), o.c + o.w / 2 - 2, y, Z(fy + 3.5), 0xffffff); }
  for (const [i, x] of [[2, -1.6], [3, W + 1.1]]) for (const o of wallOps(i)) {
    if (o.kind === 'door') { box(5, x, o.c - o.w / 2 + 1, Z(0), x + 0.5, o.c + o.w / 2 - 1, Z(80), doorC); box(5, x - 0.2, o.c - o.w / 2 - 2, Z(80), x + 0.5, o.c + o.w / 2 + 2, Z(84), trim); }
    else { box(5, x, o.c - 18, Z(d.win.head - 25), x + 0.5, o.c + 18, Z(d.win.head - 1), glass); box(5, x - 0.2, o.c - 20, Z(d.win.head - 1), x + 0.5, o.c + 20, Z(d.win.head + 2), trim); box(5, x - 0.2, o.c - 20, Z(d.win.head - 28), x + 0.5, o.c + 20, Z(d.win.head - 25), trim); }
  }
  scene.add(grp);
  target.set(W / 24, (H + W / 4 * p) / 24, Lg / 24);
  const r = Math.hypot(W + 2 * ov, Lg, H + W / 2 * p) / 24;
  const vf = camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * camera.aspect);
  const want = r / Math.sin(Math.min(vf, hf)) * (camera.aspect < 1.2 ? 1.6 : 1.3);
  if (!dist || Math.abs(dist - want) > want * 0.35) dist = want;
  const fog = scene.fog as Three.Fog; fog.near = dist * 1.2; fog.far = dist * 3.5;
  showStep(stepShown, false);
}
function showStep(s: number, animate: boolean) {
  const prev = stepShown; stepShown = s; $<HTMLInputElement>('#step').value = String(s);
  $('#stepname').textContent = `${s + 1}. ${STEPS[s]}${s === 5 ? ' (finished)' : ''}`;
  byStep.forEach((ms, i) => (ms || []).forEach((m) => { m.visible = i <= s; if (animate && i === s && s > prev) { m.position.y = m.userData.z + 3; anim.push({ m, z: m.userData.z, t0: performance.now() + Math.random() * 300 }); } }));
}
function loop() {
  requestAnimationFrame(loop);
  if (auto) yaw += 0.0025;
  const now = performance.now();
  anim = anim.filter((a) => { const k = Math.min(1, Math.max(0, (now - a.t0) / 450)); a.m.position.y = a.z + 3 * (1 - k) ** 3; return k < 1; });
  camera.position.set(target.x + dist * Math.cos(pitch3) * Math.sin(yaw), target.y + dist * Math.sin(pitch3), target.z + dist * Math.cos(pitch3) * Math.cos(yaw));
  camera.lookAt(target); renderer.render(scene, camera);
}
bindControls();
init3d(); run(); window.shedApp = { S, set, showStep, tab: (t: string) => { tab = t; renderTabs(); } };
