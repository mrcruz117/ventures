import { PNG } from 'pngjs';

const f = (c, outcome, what, extra = {}) => ({ c, outcome, what, ...extra });
const GX = 32, GY = 24;

function grid(buf) {
  const png = PNG.sync.read(buf);
  const cw = png.width / GX, ch = png.height / GY;
  const out = new Float32Array(GX * GY);
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
    let sum = 0, n = 0;
    for (let y = Math.floor(gy * ch); y < Math.floor((gy + 1) * ch); y += 3) for (let x = Math.floor(gx * cw); x < Math.floor((gx + 1) * cw); x += 3) {
      const i = (y * png.width + x) * 4;
      sum += 0.2126 * lin(png.data[i]) + 0.7152 * lin(png.data[i + 1]) + 0.0722 * lin(png.data[i + 2]);
      n++;
    }
    out[gy * GX + gx] = n ? sum / n : 0;
  }
  return { cells: out, cellArea: cw * ch, cw, ch };
}

export async function motionCheck(page, { flashMs = 1200, watchMs = 4500 } = {}) {
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  const shot = async () => ({ t: Date.now(), ...grid(await page.screenshot({ type: 'png', scale: 'css', animations: 'allow', caret: 'hide' })) });
  const fast = [];
  const t0 = Date.now();
  while (Date.now() - t0 < flashMs) fast.push(await shot());
  const out = [];
  const transitions = new Uint16Array(GX * GY);
  const dir = new Int8Array(GX * GY);
  for (let k = 1; k < fast.length; k++) for (let i = 0; i < GX * GY; i++) {
    const a = fast[k - 1].cells[i], b = fast[k].cells[i];
    if (Math.abs(a - b) >= 0.1 && Math.min(a, b) < 0.8) {
      const d = b > a ? 1 : -1;
      if (d !== dir[i]) { transitions[i]++; dir[i] = d; }
    }
  }
  const secs = (fast[fast.length - 1].t - fast[0].t) / 1000 || 1;
  const flashing = [...transitions].map((n, i) => [n / 2 / secs, i]).filter(([rate]) => rate > 3);
  const area = flashing.length * fast[0].cellArea;
  if (flashing.length && area >= 21824) {
    const [, i] = flashing[0];
    out.push(f('2.3.1', 'fail', `Part of the page flashes about ${Math.round(flashing[0][0])} times a second over roughly ${Math.round(area / 1000)}k square pixels, above the three-flashes threshold. This can trigger seizures.`, { detail: `Around x=${Math.round((i % GX) * fast[0].cw)}, y=${Math.round(Math.floor(i / GX) * fast[0].ch)}` }));
  } else if (flashing.length) {
    out.push(f('2.3.1', 'review', 'A small area flickers more than three times a second; it is below the general flash area threshold, but check it is not saturated red.'));
  } else {
    out.push(f('2.3.1', 'pass', `Nothing flashed during ${secs.toFixed(1)} seconds of observation.`));
  }

  const slow = [fast[fast.length - 1]];
  const steps = 3;
  for (let k = 0; k < steps; k++) { await page.waitForTimeout(watchMs / steps); slow.push(await shot()); }
  const changedIntervals = new Uint8Array(GX * GY);
  for (let k = 1; k < slow.length; k++) for (let i = 0; i < GX * GY; i++) if (Math.abs(slow[k].cells[i] - slow[k - 1].cells[i]) > 0.01) changedIntervals[i]++;
  const moving = [...changedIntervals].filter((n) => n >= 2).length;
  const total = (Date.now() - t0) / 1000;
  if (moving) out.push(f('2.2.2', 'review', `Content kept changing on its own for ${total.toFixed(0)} seconds (${moving} of ${GX * GY} screen areas). If it moves, scrolls or auto-updates for more than 5 seconds, there must be a way to pause or stop it.`));
  else out.push(f('2.2.2', 'pass', `Nothing on screen changed on its own over ${total.toFixed(0)} seconds.`));
  return out;
}
