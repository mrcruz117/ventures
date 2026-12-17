import { CARD_MM, measureCentering, type Centering, type FailureReason } from '../src/engine/centering.ts';
import { homographyFrom, project, type Quad } from '../src/engine/geometry.ts';
import { sampleRgb, type Photo } from '../src/engine/image.ts';
import { renderFixture } from '../src/fixtures/render.ts';
import { SCANS } from '../src/fixtures/scans.ts';
import { fixtureSpecs } from '../src/fixtures/set.ts';
import type { CardScan, FixtureSpec, Truth } from '../src/fixtures/types.ts';

declare const __SCANS__: Record<string, string>;

interface Shown {
  title: string;
  scene: string;
  photo: Photo;
  truth: Truth | null;
  expect: FixtureSpec['expect'] | null;
}

const GROUPS = [
  { label: 'Fronts', test: (s: FixtureSpec) => s.expect === 'measure' && s.face?.kind === 'front' },
  { label: 'Backs', test: (s: FixtureSpec) => s.expect === 'measure' && s.face?.kind === 'back' },
  { label: 'Blurry', test: (s: FixtureSpec) => s.expect === 'blurred' },
  { label: 'Cropped', test: (s: FixtureSpec) => s.expect === 'cropped' },
  { label: 'No card', test: (s: FixtureSpec) => s.expect === 'no-card' },
] as const;

const EDGE = '#34d27f';
const FRAME = '#ff3fd0';
const specs = fixtureSpecs();
const names = new Map(SCANS.map((s) => [s.id, s.name]));
let scans: Map<string, CardScan> | null = null;
let index = 0;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};

async function decode(src: Blob | string, maxSide = Infinity): Promise<Photo> {
  const blob = typeof src === 'string' ? await (await fetch(src)).blob() : src;
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = new OffscreenCanvas(w, h);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('no 2d context');
  ctx.drawImage(bmp, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  return { width: w, height: h, data: d.data };
}

async function loadScans(): Promise<Map<string, CardScan>> {
  if (scans) return scans;
  const out = new Map<string, CardScan>();
  for (const s of SCANS) {
    const url = __SCANS__[s.id];
    if (url) out.set(s.id, { ...s, image: await decode(url) });
  }
  scans = out;
  return out;
}

function describe(spec: FixtureSpec): Shown['scene'] {
  const tilt = Math.round(Math.hypot(spec.pose.tiltX, spec.pose.tiltY));
  return `${spec.background} · tilt ${tilt}° · turn ${Math.round(spec.pose.roll)}°`;
}

function titleOf(spec: FixtureSpec): string {
  if (spec.face?.kind === 'front') return names.get(spec.face.scan) ?? 'Card front';
  if (spec.face?.kind === 'back') return 'Card back';
  return spec.decoy === 'phone' ? 'Phone, no card' : spec.decoy === 'square' ? 'Coaster, no card' : 'Empty table';
}

function strokeQuad(ctx: CanvasRenderingContext2D, q: Quad, color: string, width: number): void {
  ctx.beginPath();
  q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,.55)';
  ctx.lineWidth = width * 2.2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawPhoto(photo: Photo, r: Centering): void {
  const c = $<HTMLCanvasElement>('photo');
  c.width = photo.width;
  c.height = photo.height;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(photo.data), photo.width, photo.height), 0, 0);
  const w = Math.max(3, photo.width / 200);
  if (!r.ok) return;
  strokeQuad(ctx, r.outline, EDGE, w);
  strokeQuad(ctx, r.frame, FRAME, w * 0.8);
}

function drawFlat(photo: Photo, r: Centering): void {
  const box = $('flatBox');
  if (!r.ok) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const k = 6, pad = 64;
  const W = CARD_MM.width * k, H = CARD_MM.height * k;
  const c = $<HTMLCanvasElement>('flat');
  c.width = W + 2 * pad;
  c.height = H + 2 * pad;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const h = homographyFrom([{ x: 0, y: 0 }, { x: CARD_MM.width, y: 0 }, { x: CARD_MM.width, y: CARD_MM.height }, { x: 0, y: CARD_MM.height }], r.outline);
  const img = ctx.createImageData(W, H);
  const rgb = new Float64Array(3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = project(h, (x + 0.5) / k, (y + 0.5) / k);
      const o = (y * W + x) * 4;
      if (sampleRgb(photo, p.x, p.y, rgb)) {
        img.data[o] = rgb[0]!;
        img.data[o + 1] = rgb[1]!;
        img.data[o + 2] = rgb[2]!;
      }
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, pad, pad);
  const b = r.bordersMm;
  const fl = pad + b.left * k, fr = pad + W - b.right * k, ft = pad + b.top * k, fb = pad + H - b.bottom * k;
  ctx.strokeStyle = FRAME;
  ctx.lineWidth = 3;
  ctx.strokeRect(fl, ft, fr - fl, fb - ft);
  ctx.font = '700 24px system-ui,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ink = getComputedStyle(document.body).color;
  const label = (t: string, x: number, y: number, x1: number, y1: number, x2: number, y2: number): void => {
    ctx.strokeStyle = FRAME;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.fillText(t, x, y);
  };
  const midY = pad + H / 2, midX = pad + W / 2;
  label(b.left.toFixed(2), pad / 2, midY - 26, pad, midY, fl, midY);
  label(b.right.toFixed(2), c.width - pad / 2, midY - 26, pad + W, midY, fr, midY);
  label(b.top.toFixed(2), midX, pad / 2, midX, pad, midX, ft);
  label(b.bottom.toFixed(2), midX, c.height - pad / 2, midX, pad + H, midX, fb);
}

const REASON_LABEL: Record<FailureReason, string> = { 'no-card': 'No card', cropped: 'Cropped', blurred: 'Too blurry', 'low-contrast': 'Edge too faint', 'no-frame': 'No frame' };

function showResult(s: Shown, r: Centering, ms: number): void {
  const el = $('result');
  const speed = `<div><b>${Math.round(ms)} ms</b><small>time</small></div>`;
  if (!r.ok) {
    const check = s.expect === null ? '' : s.expect === r.reason ? '<p class="check ok">✓ Correct: this test photo should fail this way</p>' : `<p class="check">✗ Wrong: this test photo should ${s.expect === 'measure' ? 'measure' : `fail as ${REASON_LABEL[s.expect]}`}</p>`;
    el.innerHTML = `<div class="status bad"><i></i>Can't measure: ${REASON_LABEL[r.reason]}</div><p class="msg">${r.message}</p>${check}<div class="facts">${speed}</div>`;
    return;
  }
  const err = s.truth ? Math.max(Math.abs(r.leftRight - s.truth.leftRight), Math.abs(r.topBottom - s.truth.topBottom)) : null;
  const pass = err === null || err <= 1;
  const side = (label: string, a: number, t: number | undefined): string =>
    `<div><small>${label}</small><div class="big">${a.toFixed(1)}/${(100 - a).toFixed(1)}</div>${t === undefined ? '' : `<div class="truth">true ${t.toFixed(1)}/${(100 - t).toFixed(1)}</div>`}</div>`;
  el.innerHTML = `<div class="status${pass ? '' : ' bad'}"><i></i>${s.expect && s.expect !== 'measure' ? `Measured, expected ${REASON_LABEL[s.expect]}` : 'Measured'}</div>
<div class="pair">${side('Left / right', r.leftRight, s.truth?.leftRight)}${side('Top / bottom', r.topBottom, s.truth?.topBottom)}</div>
<div class="facts"><div><b>${err === null ? '–' : err.toFixed(1)}</b><small>points off</small></div><div><b>${Math.round(r.confidence * 100)}%</b><small>confidence</small></div>${speed}</div>`;
}

function show(s: Shown): void {
  $('name').textContent = s.title;
  $('scene').textContent = s.scene;
  const t = performance.now();
  const r = measureCentering(s.photo);
  const ms = performance.now() - t;
  console.log(JSON.stringify({ event: 'pregrade.debug.measure', title: s.title, outcome: r.ok ? 'measured' : r.reason, ms: Math.round(ms) }));
  $('legend').hidden = !r.ok;
  $('scene').hidden = !r.ok && r.reason === 'no-card' && s.expect !== null;
  drawPhoto(s.photo, r);
  drawFlat(s.photo, r);
  showResult(s, r, ms);
}

function busy(on: boolean): Promise<void> {
  $('busy').hidden = !on;
  return new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));
}

async function open(i: number): Promise<void> {
  index = (i + specs.length) % specs.length;
  const spec = specs[index]!;
  $('pos').textContent = `${index + 1} / ${specs.length}`;
  GROUPS.forEach((g, gi) => {
    const chip = $(`g${gi}`);
    chip.setAttribute('aria-pressed', String(g.test(spec)));
    if (!g.test(spec)) return;
    chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (gi === GROUPS.length - 1) $('groups').scrollLeft = $('groups').scrollWidth;
  });
  await busy(true);
  const { photo, truth } = renderFixture(spec, await loadScans());
  show({ title: titleOf(spec), scene: describe(spec), photo, truth, expect: spec.expect });
  await busy(false);
}

async function openFile(f: File): Promise<void> {
  await busy(true);
  const photo = await decode(f, 2400);
  GROUPS.forEach((_, gi) => $(`g${gi}`).setAttribute('aria-pressed', 'false'));
  $('pos').textContent = 'Your photo';
  show({ title: 'Your photo', scene: `${photo.width}×${photo.height}`, photo, truth: null, expect: null });
  await busy(false);
}

function setup(): void {
  $('groups').innerHTML = GROUPS.map((g, i) => `<button class="chip" id="g${i}" aria-pressed="false">${g.label} · ${specs.filter(g.test).length}</button>`).join('');
  GROUPS.forEach((g, i) => $(`g${i}`).addEventListener('click', () => void open(specs.findIndex(g.test))));
  const chips = $('groups');
  chips.addEventListener('scroll', () => chips.classList.toggle('end', chips.scrollLeft + chips.clientWidth >= chips.scrollWidth - 2), { passive: true });
  $('prev').addEventListener('click', () => void open(index - 1));
  $('next').addEventListener('click', () => void open(index + 1));
  $<HTMLInputElement>('file').addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) void openFile(f);
  });
  void open(0);
}

let prepared: Photo[] = [];
Object.assign(window, {
  pregradeBench: {
    async prepare(n: number): Promise<number> {
      const sc = await loadScans();
      prepared = specs.filter((s) => s.expect === 'measure').slice(0, n).map((s) => renderFixture(s, sc).photo);
      return prepared.length;
    },
    run(): number[] {
      return prepared.map((p) => {
        const t = performance.now();
        measureCentering(p);
        return performance.now() - t;
      });
    },
  },
});

setup();
