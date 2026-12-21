// Drives an old and a new build of the same page with identical random taps and reports the
// first point where the visible page differs. Used to prove a refactor changed nothing.
// Usage: node scripts/compare-ui.ts <old index.html> <new index.html> [--steps N] [--runs N] [--seed N] [--wait ms]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from 'playwright';
import { launchChromium } from '../shared/browser.ts';

const args = process.argv.slice(2);
const [oldPath, newPath] = args;
if (!oldPath || !newPath) { console.error('usage: compare-ui <old> <new> [--steps N] [--runs N] [--seed N] [--wait ms]'); process.exit(2); }
const opt = (k: string, d: number): number => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };
const STEPS = opt('--steps', 40), RUNS = opt('--runs', 20), SEED = opt('--seed', 1), WAIT = opt('--wait', 250);

const url = (p: string): string => /^https?:/.test(p) ? p : pathToFileURL(path.resolve(p)).href;

async function open(p: string): Promise<{ page: Page; errors: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    let t = 1797200000000;
    Date.now = () => (t += 1000);
    Math.random = (() => { let s = 42; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; })();
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => void d.dismiss());
  await page.goto(url(p));
  await page.waitForTimeout(300);
  return { page, errors };
}

const snapshot = (page: Page): Promise<string> => page.evaluate(() => {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script').forEach((s) => s.remove());
  clone.querySelectorAll('[data-cmp]').forEach((e) => e.removeAttribute('data-cmp'));
  return clone.innerHTML.replace(/\s+/g, ' ').trim();
});

const targets = (page: Page): Promise<number> => page.evaluate(() => {
  document.querySelectorAll('[data-cmp]').forEach((e) => e.removeAttribute('data-cmp'));
  const els = [...document.querySelectorAll<HTMLElement>('button, [role=button], a[href^="#"], input, select, textarea, [data-m], [tabindex="0"]')]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !(e as HTMLButtonElement).disabled; });
  els.forEach((e, i) => e.setAttribute('data-cmp', String(i)));
  return els.length;
});

async function act(page: Page, n: number, choice: number, text: string): Promise<void> {
  const el = page.locator(`[data-cmp="${choice % n}"]`);
  const tag = await el.evaluate((e) => e.tagName.toLowerCase() + ':' + ((e as HTMLInputElement).type || ''));
  if (tag.startsWith('input:') && !/checkbox|radio|button|submit|file/.test(tag)) await el.fill(tag.includes('number') ? String(choice % 97) : text).catch(() => {});
  else if (tag.startsWith('textarea')) await el.fill(text).catch(() => {});
  else if (tag.startsWith('select')) await el.evaluate((e, c) => { const s = e as HTMLSelectElement; if (s.options.length) { s.selectedIndex = c % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); } }, choice).catch(() => {});
  else await el.click({ timeout: 1000 }).catch(() => {});
  await page.waitForTimeout(WAIT);
}

const browser = await launchChromium();
let rnd = SEED;
const next = (): number => (rnd = (rnd * 1103515245 + 12345) % 2147483648);
let failed = 0;
for (let run = 0; run < RUNS && !failed; run++) {
  const a = await open(oldPath), b = await open(newPath);
  for (let step = 0; step < STEPS; step++) {
    const [sa, sb] = [await snapshot(a.page), await snapshot(b.page)];
    if (sa !== sb) {
      let i = 0; while (sa[i] === sb[i]) i++;
      console.log(`run ${run} step ${step}: pages differ\n old: …${sa.slice(Math.max(0, i - 120), i + 160)}\n new: …${sb.slice(Math.max(0, i - 120), i + 160)}`);
      failed++; break;
    }
    const [na, nb] = [await targets(a.page), await targets(b.page)];
    if (na !== nb) { console.log(`run ${run} step ${step}: ${na} vs ${nb} tappable elements`); failed++; break; }
    if (!na) break;
    const c = next(), text = `t${c % 1000}`;
    await act(a.page, na, c, text); await act(b.page, nb, c, text);
  }
  if (a.errors.join() !== b.errors.join() || b.errors.length) { console.log(`run ${run}: errors old=${JSON.stringify(a.errors)} new=${JSON.stringify(b.errors)}`); if (b.errors.length) failed++; }
  await a.page.context().close(); await b.page.context().close();
}
await browser.close();
console.log(failed ? 'DIFFERENT' : `same across ${RUNS} runs of up to ${STEPS} taps`);
process.exit(failed ? 1 : 0);
