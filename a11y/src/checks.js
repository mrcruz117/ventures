import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { criterionFromAxeTag } from './wcag.js';
import { PNG } from 'pngjs';

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const f = (c, outcome, what, extra = {}) => ({ c, outcome, what, ...extra });

async function shot(page, ctx, rect, label, key) {
  if (!ctx.shots || ctx.shotCount >= ctx.maxShots) return undefined;
  ctx.shotKeys ||= new Set();
  if (key) { if (ctx.shotKeys.has(key)) return undefined; ctx.shotKeys.add(key); }
  if (rect.w < 1 || rect.h < 1) return undefined;
  const padX = Math.max(60, (360 - rect.w) / 2);
  const padY = Math.max(36, (150 - rect.h) / 2);
  const clip = { x: Math.max(0, rect.x - padX), y: Math.max(0, rect.y - padY), width: Math.min(1400, rect.w + padX * 2), height: Math.min(500, rect.h + padY * 2) };
  const file = `shot-${++ctx.shotCount}-${label}.png`;
  await page.evaluate((r) => {
    const d = document.createElement('div');
    d.id = '__a11y_mark';
    Object.assign(d.style, { position: 'absolute', left: `${r.x - 4}px`, top: `${r.y - 4}px`, width: `${r.w + 8}px`, height: `${r.h + 8}px`, border: '3px solid #e5262f', borderRadius: '4px', boxShadow: '0 0 0 3px rgba(255,255,255,.9)', zIndex: 2147483647, pointerEvents: 'none' });
    document.body.appendChild(d);
  }, rect).catch(() => {});
  try {
    await page.screenshot({ path: `${ctx.outDir}/${file}`, clip, fullPage: true });
    return file;
  } catch { return undefined; } finally {
    await page.evaluate(() => document.getElementById('__a11y_mark')?.remove()).catch(() => {});
  }
}

export async function axeCheck(page, ctx = {}) {
  await page.addScriptTag({ content: AXE });
  const res = await page.evaluate(async () => window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    rules: { 'label-content-name-mismatch': { enabled: false } },
    resultTypes: ['violations', 'passes', 'incomplete'],
  }));
  const out = [];
  const map = (rule) => [...new Set(rule.tags.map(criterionFromAxeTag).filter(Boolean))];
  for (const v of res.violations) {
    for (const c of map(v)) {
      for (const [i, n] of v.nodes.slice(0, 25).entries()) {
        let pic;
        if (i < 2 && n.target.length === 1 && ctx.shots && !/^(html|body|head|meta|title)\b/i.test(n.target[0])) {
          const rect = await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e || !window.__a11y.visible(e)) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }; }, n.target[0]).catch(() => null);
          if (rect) pic = await shot(page, ctx, rect, v.id, `${v.id}|${n.target[0]}`);
        }
        out.push(f(c, 'fail', v.help, { rule: v.id, where: n.target.join(' '), detail: n.failureSummary?.split('\n').slice(1).join(' ').trim(), impact: v.impact, count: v.nodes.length, shot: pic }));
      }
    }
  }
  for (const v of res.incomplete) for (const c of map(v)) out.push(f(c, 'review', v.help, { rule: v.id, where: v.nodes[0]?.target.join(' '), count: v.nodes.length }));
  for (const v of res.passes) for (const c of map(v)) out.push(f(c, 'pass', v.help, { rule: v.id, count: v.nodes.length }));
  return out;
}

async function clickHandlers(page, selectors) {
  if (!selectors.length) return [];
  let cdp;
  try { cdp = await page.context().newCDPSession(page); } catch { return selectors.map(() => 'own'); }
  const CLICK = new Set(['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend']);
  const out = [];
  try {
    for (const sel of selectors) {
      const { result } = await cdp.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(sel)})`, objectGroup: 'ch' });
      if (!result.objectId) { out.push('none'); continue; }
      let kind = 'none';
      let obj = result.objectId;
      for (let depth = 0; depth < 4 && obj; depth++) {
        const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: obj });
        if (listeners.some((l) => CLICK.has(l.type))) { kind = depth === 0 ? 'own' : 'delegated'; break; }
        const { result: parent } = await cdp.send('Runtime.callFunctionOn', { objectId: obj, functionDeclaration: 'function(){const p=this.parentElement;return p&&p!==document.body&&p!==document.documentElement?p:null}', objectGroup: 'ch' });
        obj = parent.objectId;
      }
      if (kind === 'none') {
        const { result: attr } = await cdp.send('Runtime.callFunctionOn', { objectId: result.objectId, functionDeclaration: 'function(){return this.hasAttribute("onclick")||!!this.closest("[onclick]")}', returnByValue: true });
        if (attr.value) kind = 'own';
      }
      out.push(kind);
    }
  } finally {
    await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'ch' }).catch(() => {});
    await cdp.detach().catch(() => {});
  }
  return out;
}

const PIXEL_PROBES = 60;
const STILL = '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}';

function changedPixels(a, b) {
  const x = PNG.sync.read(a), y = PNG.sync.read(b);
  if (x.width !== y.width || x.height !== y.height) return Infinity;
  let n = 0;
  for (let i = 0; i < x.data.length; i += 4) {
    if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 60) n++;
  }
  return n;
}

async function pixelProbe(page, selector) {
  const clip = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    let r = el.getBoundingClientRect();
    if (r.width <= 2 || r.height <= 2) {
      const host = el.closest('label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.parentElement;
      if (host) r = host.getBoundingClientRect();
    }
    if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return null;
    const pad = 10;
    const x = Math.max(0, r.left - pad), y = Math.max(0, r.top - pad);
    const w = Math.min(innerWidth, r.right + pad) - x, h = Math.min(innerHeight, r.bottom + pad, y + 400) - y;
    return w >= 4 && h >= 4 ? { x, y, width: w, height: h } : null;
  }).catch(() => null);
  if (!clip) return null;
  try {
    const on = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
    const el = await page.evaluateHandle(() => { const e = document.activeElement; e.blur(); return e; });
    const off = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' });
    await el.evaluate((e) => e.focus({ preventScroll: true }));
    await el.dispose();
    const now = await page.evaluate(() => window.__a11y.info(document.activeElement)?.selector);
    if (now !== selector) return null;
    return changedPixels(on, off);
  } catch { return null; }
}

export async function keyboardCheck(page, ctx) {
  const out = [];
  const startUrl = page.url();
  await page.evaluate((css) => { document.activeElement?.blur(); window.scrollTo(0, 0); const st = document.createElement('style'); st.id = '__a11y_still'; st.textContent = css; document.head.appendChild(st); }, STILL);
  const total = await page.evaluate(() => window.__a11y.focusables());
  const seen = [];
  const keys = new Set();
  let navigated = false;
  const popups = [];
  const onPopup = (p) => popups.push(p);
  page.context().on('page', onPopup);
  const limit = Math.min(300, total * 2 + 40);
  let same = 0;
  const revisits = [];
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press('Tab');
    if (page.url() !== startUrl) { navigated = true; break; }
    const step = await page.evaluate((prev) => {
      const el = document.activeElement;
      const a = window.__a11y;
      const i = a.info(el);
      if (!i) return null;
      if (i.selector === prev) return i;
      const chain = [el, el.parentElement, el.parentElement?.parentElement].filter((x) => x && x !== document.body);
      const focused = chain.map((x) => a.styleSnap(x));
      const obscured = a.obscured(el);
      el.blur();
      const blurred = chain.map((x) => a.styleSnap(x));
      el.focus({ preventScroll: true });
      return { ...i, indicator: a.hasIndicator(focused[0], blurred[0]) || focused.slice(1).some((fs, k) => JSON.stringify(fs) !== JSON.stringify(blurred[k + 1])), obscured };
    }, seen.length ? seen[seen.length - 1].selector : null);
    if (!step) { if (seen.length) break; else continue; }
    if (keys.has(step.selector) && seen.length && step.selector === seen[0].selector) break;
    if (seen.length && seen[seen.length - 1].selector === step.selector) { if (++same > 10) break; continue; }
    same = 0;
    if (keys.has(step.selector)) {
      revisits.push(step.selector);
      if (revisits.length >= 24 && keys.size < total) {
        const loop = [...new Set(revisits.slice(-12))];
        out.push(f('2.1.2', 'fail', `Keyboard focus gets stuck cycling through ${loop.length} element${loop.length > 1 ? 's' : ''} and can't reach the rest of the page.`, { where: loop[0], detail: `Loop: ${loop.slice(0, 6).join(', ')}. Reached ${keys.size} of ${total} focusable elements.` }));
        break;
      }
      continue;
    }
    revisits.length = 0;
    if (seen.length < PIXEL_PROBES) {
      const px = await pixelProbe(page, step.selector);
      if (px !== null) { step.pixelChanged = px; step.indicator = px >= 12; }
    }
    seen.push(step);
    keys.add(step.selector);
  }
  page.context().off('page', onPopup);
  await page.evaluate(() => document.getElementById('__a11y_still')?.remove()).catch(() => {});
  if (navigated) out.push(f('3.2.1', 'fail', 'Moving keyboard focus alone navigated to another page.', { where: seen[seen.length - 1]?.selector, detail: `Went to ${page.url()}` }));
  else if (popups.length) out.push(f('3.2.1', 'fail', 'Moving keyboard focus alone opened a new window.', { where: seen[seen.length - 1]?.selector }));
  else if (seen.length) out.push(f('3.2.1', 'pass', `Tabbing through ${seen.length} elements caused no unexpected navigation.`));
  for (const p of popups) await p.close().catch(() => {});
  if (navigated) await page.goto(startUrl, { waitUntil: 'load' });
  if (!out.some((x) => x.c === '2.1.2') && seen.length) out.push(f('2.1.2', 'pass', `Focus moved through all ${seen.length} keyboard stops without getting trapped.`));

  const noIndicator = seen.filter((s) => (s.visible || s.pixelChanged === 0) && !s.indicator && !(s.pixelChanged >= 12));
  for (const [i, s] of noIndicator.slice(0, 30).entries()) {
    if (i < 4) await page.focus(s.selector).catch(() => {});
    out.push(f('2.4.7', 'fail', `No visible focus indicator on ${s.tag}${s.name ? ` "${s.name}"` : ''}.`, { where: s.selector, shot: i < 4 ? await shot(page, ctx, s.rect, 'focus', `focus|${s.selector}`) : undefined }));
  }
  if (seen.length && !noIndicator.length) out.push(f('2.4.7', 'pass', `All ${seen.length} keyboard stops show a visible focus indicator.`));

  const hidden = seen.filter((s) => s.obscured && s.visible);
  for (const s of hidden.slice(0, 5)) out.push(f('2.4.11', 'fail', `When focused, ${s.tag}${s.name ? ` "${s.name}"` : ''} is completely hidden behind other content (e.g. a sticky header).`, { where: s.selector }));
  if (seen.length && !hidden.length) out.push(f('2.4.11', 'pass', 'No focused element was fully covered by other content.'));

  const invisible = seen.filter((s) => !s.visible && !(s.pixelChanged >= 12));
  for (const s of invisible.slice(0, 5)) out.push(f('2.4.7', 'review', `Keyboard focus lands on an invisible element (${s.tag}${s.name ? ` "${s.name}"` : ''}).`, { where: s.selector }));

  let jumps = 0;
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1].rect, b = seen[i].rect;
    if (b.y + b.h < a.y - 400 && a.y - b.y > 400) {
      jumps++;
      if (jumps <= 3) out.push(f('2.4.3', 'review', `Focus jumps back up the page from "${seen[i - 1].name || seen[i - 1].tag}" to "${seen[i].name || seen[i].tag}". Check the order makes sense.`, { where: seen[i].selector }));
    }
  }
  if (seen.length > 2 && !jumps) out.push(f('2.4.3', 'pass', 'Focus order follows the visual layout top to bottom.'));

  const pointer = await page.evaluate(() => window.__a11y.pointerOnly());
  const candidates = pointer.filter((p) => !keys.has(p.selector));
  const handlers = await clickHandlers(page, candidates.map((p) => p.selector));
  const unreachable = candidates.filter((p, i) => handlers[i] !== 'none');
  for (const [i, p] of unreachable.entries()) if (handlers[candidates.indexOf(p)] === 'delegated' && i < 6) out.push(f('2.1.1', 'review', `${p.tag}${p.name ? ` "${p.name}"` : ''} looks clickable and isn't keyboard-reachable, but its click handler is on a parent. Confirm whether it does anything.`, { where: p.selector }));
  for (const p of unreachable.filter((p) => handlers[candidates.indexOf(p)] === 'own').slice(0, 30)) out.push(f('2.1.1', 'fail', `Clickable ${p.tag}${p.role ? ` (role ${p.role})` : ''}${p.name ? ` "${p.name}"` : ''} can't be reached with the keyboard.`, { where: p.selector, shot: await shot(page, ctx, p.rect, 'kbd', `kbd|${p.selector}`) }));
  if (seen.length && !unreachable.some((p) => handlers[candidates.indexOf(p)] === 'own')) out.push(f('2.1.1', 'pass', 'Every clickable element found is reachable by keyboard.'));

  const first = seen.slice(0, 3);
  const skip = await page.evaluate((sels) => {
    for (const s of sels) {
      const el = document.querySelector(s);
      const href = el?.getAttribute('href');
      if (el?.tagName === 'A' && href && href.startsWith('#') && href.length > 1) {
        const target = document.getElementById(decodeURIComponent(href.slice(1)));
        if (target) return { selector: s, target: href };
      }
    }
    return null;
  }, first.map((s) => s.selector));
  ctx.page.skip = skip;
  ctx.page.tabStops = seen.length;
  return out;
}

export async function bypassCheck(page, ctx) {
  const skip = ctx.page.skip;
  const { landmarks, headings } = await page.evaluate(() => ({
    landmarks: !!document.querySelector('main,[role=main]'),
    headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter((h) => window.__a11y.visible(h)).length,
  }));
  if (skip) {
    await page.focus(skip.selector);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const after = await page.evaluate((t) => {
      const target = document.getElementById(decodeURIComponent(t.slice(1)));
      const el = document.activeElement;
      if (!target) return false;
      if (el && el !== document.body && (target.contains(el) || target.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return true;
      const rest = [...document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter((x) => x.tabIndex >= 0 && window.__a11y.visible(x)).filter((x) => target.contains(x) || target.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
      return rest.length === 0 && location.hash === t;
    }, skip.target);
    return [after ? f('2.4.1', 'pass', 'A working "skip to content" link is the first thing keyboard users reach.') : f('2.4.1', 'fail', 'The skip link is there but doesn’t move keyboard focus past the navigation.', { where: skip.selector })];
  }
  if ((ctx.page.tabStops || 0) <= 6) return [f('2.4.1', 'pass', 'Few keyboard stops before the content; no repeated block to skip.')];
  if (landmarks || headings >= 1) return [f('2.4.1', 'pass', `No skip link, but the page has ${[landmarks && 'a main landmark', headings >= 1 && `${headings} heading${headings > 1 ? 's' : ''}`].filter(Boolean).join(' and ')} that assistive technology can jump between (techniques ARIA11 and H69). A skip link would still help sighted keyboard users.`)];
  return [f('2.4.1', 'fail', 'No skip link, no main landmark and almost no headings: keyboard and screen reader users must move through everything on every page.')];
}

async function overflowAt(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
  return page.evaluate((w) => {
    const sw = document.documentElement.scrollWidth;
    const clips = [document.documentElement, document.body].some((e) => ['hidden', 'clip'].includes(getComputedStyle(e).overflowX));
    if (sw <= w + 1 && !clips) return { overflow: false };
    const scroller = (el) => { for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const ox = getComputedStyle(p).overflowX; if (['auto', 'scroll'].includes(ox)) return true; } return el.closest('[aria-roledescription=carousel],[class*=swiper],[class*=carousel],[class*=slick],[class*=splide],[class*=glide],[class*=embla]') !== null; };
    const exempt = (el) => el.closest('table,pre,code,svg,canvas,video,iframe,[role=application],[role=grid],[role=toolbar]') || scroller(el);
    const offenders = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.right > w + 1 && r.width > 0 && !exempt(el) && window.__a11y.visible(el)) {
        const kids = [...el.children].some((k) => k.getBoundingClientRect().right > w + 1);
        if (!kids) offenders.push({ selector: window.__a11y.cssPath(el), right: Math.round(r.right), text: window.__a11y.text(el.innerText).slice(0, 50) });
      }
      if (offenders.length >= 6) break;
    }
    if (sw <= w + 1 && !offenders.length) return { overflow: false };
    return { overflow: true, clipped: sw <= w + 1, scrollWidth: sw, offenders };
  }, width);
}

export async function reflowCheck(page, ctx) {
  const vp = page.viewportSize();
  const out = [];
  const r = await overflowAt(page, 320, 256);
  if (r.overflow && r.offenders.length) {
    for (const o of r.offenders.slice(0, 5)) out.push(f('1.4.10', 'fail', r.clipped ? `At 320px wide (400% zoom) this content runs ${o.right - 320}px past the edge of the screen and is cut off, because the page hides horizontal overflow.` : `At 320px wide (400% zoom) this content runs ${o.right - 320}px off screen, forcing sideways scrolling.`, { where: o.selector, detail: o.text }));
  } else if (r.overflow) out.push(f('1.4.10', 'review', `Page is ${r.scrollWidth}px wide at 320px, but the overflow comes from content that may be exempt (tables, code, media).`));
  else out.push(f('1.4.10', 'pass', 'At 320px wide (400% zoom) everything reflows into one column with no sideways scrolling.'));
  if (ctx.shots && r.overflow && r.offenders.length) {
    const file = `shot-${++ctx.shotCount}-reflow.png`;
    await page.screenshot({ path: `${ctx.outDir}/${file}` }).catch(() => {});
    out[0].shot = file;
  }
  const z = await overflowAt(page, Math.round(vp.width / 2), Math.round(vp.height / 2));
  if (z.overflow && z.offenders.length) out.push(f('1.4.4', 'fail', `At 200% zoom, content is cut off or needs sideways scrolling.`, { where: z.offenders[0].selector }));
  else out.push(f('1.4.4', 'pass', 'At 200% zoom the page still fits and nothing is cut off.'));
  await page.setViewportSize(vp);
  return out;
}

export async function textSpacingCheck(page) {
  const clipped = await page.evaluate(() => {
    const st = document.createElement('style');
    st.id = '__a11y_spacing';
    st.textContent = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
    document.head.appendChild(st);
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (!window.__a11y.visible(el) || !el.innerText || el.children.length > 3 || el.closest('[aria-roledescription=carousel],[class*=swiper],[class*=carousel],[class*=slick],[class*=splide],[class*=glide],[class*=embla]')) continue;
      const rr = el.getBoundingClientRect();
      if (rr.width <= 2 || rr.height <= 2 || /rect\(0(px)?,? 0(px)?/.test(getComputedStyle(el).clip) || getComputedStyle(el).clipPath.startsWith('inset(50%')) continue;
      const hidesX = ['hidden', 'clip'].includes(s.overflowX), hidesY = ['hidden', 'clip'].includes(s.overflowY);
      if ((hidesY && el.scrollHeight > el.clientHeight + 2) || (hidesX && el.scrollWidth > el.clientWidth + 2 && s.textOverflow !== 'ellipsis' && s.whiteSpace !== 'nowrap')) {
        out.push({ selector: window.__a11y.cssPath(el), text: window.__a11y.text(el.innerText).slice(0, 50) });
      }
      if (out.length >= 6) break;
    }
    st.remove();
    return out;
  });
  if (!clipped.length) return [f('1.4.12', 'pass', 'With WCAG’s larger letter, word and line spacing applied, no text was cut off.')];
  return clipped.map((c) => f('1.4.12', 'fail', `Text gets cut off when users increase letter, word or line spacing: "${c.text}".`, { where: c.selector }));
}

export async function orientationCheck(page) {
  const vp = page.viewportSize();
  const measure = async (w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    return page.evaluate(() => {
      const els = [document.documentElement, document.body, ...document.body.children, ...document.querySelectorAll('main,[role=main],#root,#app,#__next')];
      const turned = els.find((e) => {
        const t = getComputedStyle(e).transform;
        if (!t || t === 'none') return false;
        const m = t.match(/matrix\(([^)]+)\)/);
        if (!m) return false;
        const [a, b] = m[1].split(',').map(Number);
        const deg = Math.abs(Math.atan2(b, a) * 180 / Math.PI);
        return deg > 45 && deg < 135;
      });
      const text = document.body.innerText || '';
      return { len: text.length, turned: turned ? window.__a11y.cssPath(turned) : null, nag: /(rotate|turn) your (device|phone|screen)|landscape (mode|orientation) (only|required)|portrait (mode|orientation) (only|required)/i.test(text) };
    });
  };
  const p = await measure(390, 844);
  const l = await measure(844, 390);
  await page.setViewportSize(vp);
  const portrait = p.len, landscape = l.len;
  const turned = p.turned && !l.turned ? ['portrait', p.turned] : l.turned && !p.turned ? ['landscape', l.turned] : null;
  if (turned) return [f('1.3.4', 'fail', `In ${turned[0]} orientation the page is rotated 90° with CSS, forcing users to turn their device.`, { where: turned[1] })];
  if (p.nag !== l.nag) return [f('1.3.4', 'fail', `In ${p.nag ? 'portrait' : 'landscape'} orientation the page asks users to rotate their device.`)];
  const lo = Math.min(portrait, landscape), hi = Math.max(portrait, landscape);
  if (hi > 200 && lo < hi * 0.3) return [f('1.3.4', 'fail', `The page shows much less content in ${portrait < landscape ? 'portrait' : 'landscape'} orientation, which suggests it is locked to one orientation.`)];
  return [f('1.3.4', 'pass', 'Content is available in both portrait and landscape.')];
}

export async function pageFacts(page) {
  return page.evaluate(() => {
    const a = window.__a11y;
    const navLinks = [...document.querySelectorAll('nav a[href], [role=navigation] a[href], header a[href]')].map((l) => ({ name: a.name(l), href: l.getAttribute('href') })).filter((l) => l.name);
    const links = [...document.querySelectorAll('a[href],[data-href],[data-url],[routerlink]')].map((l) => {
      const raw = l.getAttribute('href') || l.getAttribute('data-href') || l.getAttribute('data-url') || l.getAttribute('routerlink');
      try { return { name: a.name(l), href: new URL(raw, location.href).href.split('#')[0] }; } catch { return null; }
    }).filter(Boolean);
    const placeholderOnly = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]),textarea')].filter((i) => {
      if (!a.visible(i) || !i.placeholder) return false;
      const lab = (i.labels && [...i.labels].some((l) => a.visible(l) && l.textContent.trim())) || i.getAttribute('aria-labelledby') || i.title;
      const near = i.parentElement && [...i.parentElement.children].some((c) => c !== i && c.tagName === 'LABEL' && a.visible(c));
      return !lab && !near;
    }).slice(0, 10).map((i) => ({ selector: a.cssPath(i), placeholder: i.placeholder.slice(0, 50), aria: !!i.getAttribute('aria-label'), search: i.type === 'search' || !!i.closest('[role=search],search') || /search|find/i.test(i.name + ' ' + i.id + ' ' + i.placeholder) }));
    const toasts = [...document.querySelectorAll('[class*=toast i],[id*=toast i],[class*=snackbar i],[id*=snackbar i],[class*=flash-message i],[class~=notification i],[class~=notifications i]')].filter((e) => !e.querySelector('h1,h2,h3,h4,form,input,select'))
      .filter((e) => !e.closest('[aria-live],[role=status],[role=alert],[role=log],output') && !e.querySelector('[aria-live],[role=status],[role=alert]') && !e.closest('[class*=toast i] [class*=toast i]'))
      .slice(0, 5).map((e) => ({ selector: a.cssPath(e), text: a.text(e.textContent).slice(0, 50) }));
    const media = [...document.querySelectorAll('video,audio,iframe[src*="youtube"],iframe[src*="youtu.be"],iframe[src*="vimeo"],iframe[src*="wistia"],iframe[src*="loom.com"],iframe[src*="vidyard"],iframe[src*="brightcove"],iframe[src*="jwplayer"],[class*=wistia_embed]')].filter((m) => window.__a11y.visible(m) || m.tagName === 'AUDIO').map((m) => ({ selector: window.__a11y.cssPath(m), src: (m.currentSrc || m.src || m.querySelector?.('source')?.src || '').slice(0, 120), tag: m.tagName.toLowerCase(), embed: m.tagName === 'IFRAME' || m.tagName === 'DIV', host: (m.src || '').split('/')[2] || '', captions: !!m.querySelector?.('track[kind=captions],track[kind=subtitles]'), silent: m.tagName === 'VIDEO' && (m.muted || m.hasAttribute('muted')) && !m.controls, autoplay: m.autoplay || /autoplay=1/.test(m.src || '') }));
    const anim = [...document.getAnimations?.() || []].filter((x) => x.effect?.getComputedTiming?.().iterations === Infinity).length;
    const canvas = [...document.querySelectorAll('canvas')].filter((c) => a.visible(c)).length;
    const gif = [...document.images].filter((i) => /\.gif(\?|$)/i.test(i.currentSrc || i.src) && i.naturalWidth > 40).length;
    const forms = [...document.forms].length + document.querySelectorAll('input:not([type=hidden]),select,textarea').length;
    const purposeMissing = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]):not([type=search])')].filter((i) => {
      const nm = a.name(i).toLowerCase().replace(/[*:]/g, '').trim();
      const label = (nm + ' ' + (i.name || '') + ' ' + (i.id || '')).toLowerCase();
      const personal = ['email', 'tel'].includes(i.type) || /^(your )?(full )?name$/.test(nm) || ['name', 'fullname', 'full_name'].includes((i.name || '').toLowerCase()) ||
        (/e-?mail|phone|mobile|first.?name|last.?name|given.?name|family.?name|full.?name|your name|street|postcode|zip|postal|\bcity\b|company|organi[sz]ation/.test(label) && !/\b(ip|web|url|site|server|project|phase|job|search)\b/.test(label)) ||
        (/\baddress\b/.test(label) && !/\b(ip|web|url|site|server|mac)\b|e-?mail/.test(label));
      const other = /\b(contact|vendor|supplier|subcontractor|teammate|invite|recipient|customer|client|friend|their|employee|tenant|guest|patient|student|member|forward|inbound|sender of)\b/.test(nm) && !/\b(your|my)\b/.test(nm);
      return personal && !other && !i.readOnly && !i.disabled && !i.getAttribute('autocomplete');
    }).map((i) => ({ selector: a.cssPath(i), name: a.name(i) }));
    const pw = [...document.querySelectorAll('input[type=password]')].map((i) => ({ selector: a.cssPath(i), blocksPaste: i.getAttribute('onpaste')?.includes('false') || false, autocompleteOff: i.getAttribute('autocomplete') === 'off' }));
    const captcha = !!document.querySelector('iframe[src*="recaptcha"],iframe[src*="hcaptcha"],.g-recaptcha,.h-captcha,[class*=captcha]');
    const h1 = document.querySelectorAll('h1').length;
    return { title: document.title, lang: document.documentElement.lang, navLinks, links, media, anim, canvas, gif, forms, placeholderOnly, toasts, purposeMissing, pw, captcha, h1 };
  });
}

export function factFindings(facts) {
  const out = [];
  for (const p of facts.placeholderOnly || []) out.push(p.search && p.aria
    ? f('3.3.2', 'review', `The search field showing "${p.placeholder}" has no visible label, only placeholder text. A search box with a clear search icon or button is often accepted; confirm.`, { where: p.selector })
    : f('3.3.2', 'fail', `The field showing "${p.placeholder}" has no visible label, only placeholder text that disappears as soon as you type.`, { where: p.selector }));
  for (const t of facts.toasts || []) out.push(f('4.1.3', 'fail', `The notification${t.text ? ` "${t.text}"` : ''} isn’t in a live region, so screen readers won’t announce it when it appears.`, { where: t.selector }));
  if (!facts.media.length) for (const c of ['1.2.1', '1.2.2', '1.2.3', '1.2.4', '1.2.5']) out.push(f(c, 'na', 'No audio or video on any page tested.'));
  else for (const m of facts.media) {
    const what = m.embed ? 'An embedded video' : m.tag === 'audio' ? 'An audio element' : 'A video element';
    if (m.embed) out.push(f('1.2.2', 'review', `An embedded video player${m.host ? ` (${m.host})` : ''} is present. Captions live in the player, not the page; check they are available and accurate.`));
    else if (m.tag === 'audio') out.push(f('1.2.1', 'review', 'An audio element is present; check a transcript is provided.'));
    else if (m.silent) out.push(f('1.2.1', 'review', 'A muted video with no controls is present (likely decorative). If it conveys information, provide a text alternative; it needs no captions if it has no audio.'));
    else out.push(f('1.2.2', m.captions ? 'review' : 'fail', m.captions ? 'A video element has a captions track; check the captions are accurate.' : 'A video element that isn’t muted has no captions or subtitles track.', { where: m.selector, detail: m.src }));
    if (!m.silent && m.tag !== 'audio') out.push(f('1.2.5', 'review', `${what} is present; check whether it needs audio description.`));
    if (m.autoplay && !m.silent) out.push(f('1.4.2', 'review', `${what} plays automatically; check it can be paused or muted and stops within 3 seconds.`));
  }

  if (!facts.media.some((m) => m.autoplay && !m.silent)) out.push(f('1.4.2', 'na', 'Nothing plays sound automatically on any page tested.'));
  if (facts.anim) out.push(f('2.2.2', 'review', `${facts.anim} animation(s) loop forever; check users can pause them if they last more than 5 seconds.`));
  if (!facts.forms) for (const c of ['3.3.1', '3.3.3', '3.3.4', '3.3.7', '1.3.5', '3.2.2']) out.push(f(c, 'na', 'No form fields on any page tested.'));
  else {
    out.push(f('3.3.1', 'review', 'Forms are present. The agent never submits forms, so error messages weren’t triggered; check errors are described in text.'));
    out.push(f('3.3.3', 'review', 'Forms are present; check that error messages suggest how to fix the input.'));
    out.push(f('3.3.4', 'review', 'Forms are present; if any submit legal, financial or data-changing actions, check they can be reviewed, confirmed or reversed.'));
    out.push(f('3.3.7', 'review', 'Forms are present; check multi-step processes don’t ask for the same information twice.'));
    out.push(f('3.2.2', 'review', 'Forms are present; check that changing a field’s value doesn’t submit or navigate without warning.'));
  }
  for (const p of facts.purposeMissing.slice(0, 5)) out.push(f('1.3.5', 'fail', `The "${p.name || 'personal info'}" field doesn’t say what it collects (no autocomplete attribute), so browsers and assistive tech can’t fill it in.`, { where: p.selector }));
  if (facts.forms && !facts.purposeMissing.length) out.push(f('1.3.5', 'pass', 'Personal-information fields declare their purpose with autocomplete.'));
  for (const p of facts.pw) {
    if (p.blocksPaste) out.push(f('3.3.8', 'fail', 'The password field blocks pasting, which stops people using password managers.', { where: p.selector }));
    else out.push(f('3.3.8', 'pass', 'The password field allows pasting and password managers.'));
  }
  if (facts.captcha) out.push(f('3.3.8', 'review', 'A CAPTCHA is used at sign-in; check there is an accessible alternative.'));
  if (!facts.pw.length && !facts.captcha) out.push(f('3.3.8', 'na', 'No sign-in on any page tested.'));
  if (!facts.h1) out.push(f('2.4.6', 'review', 'The page has no main (h1) heading.'));
  return out;
}

export function siteFindings(pages) {
  const out = [];
  const navs = pages.filter((p) => p.facts.navLinks.length >= 2);
  if (navs.length >= 2) {
    const base = navs[0].facts.navLinks.map((l) => l.name);
    let bad = 0;
    for (const p of navs.slice(1)) {
      const names = p.facts.navLinks.map((l) => l.name);
      const common = names.filter((n) => base.includes(n));
      const order = base.filter((n) => common.includes(n));
      if (common.join('|') !== order.join('|')) { bad++; out.push(f('3.2.3', 'fail', 'The navigation links appear in a different order on this page than on the first page.', { url: p.url })); }
    }
    if (!bad) out.push(f('3.2.3', 'pass', `Navigation is in the same order on all ${navs.length} pages checked.`));
    const names = new Map();
    for (const p of pages) for (const l of p.facts.links) { if (!l.name) continue; if (!names.has(l.href)) names.set(l.href, new Set()); names.get(l.href).add(l.name.toLowerCase()); }
    const inconsistent = [...names].filter(([, s]) => s.size > 2);
    for (const [href, s] of inconsistent.slice(0, 3)) out.push(f('3.2.4', 'review', `Links to the same place have ${s.size} different names: ${[...s].slice(0, 3).map((n) => `"${n}"`).join(', ')}.`, { where: href }));
    if (!inconsistent.length) out.push(f('3.2.4', 'pass', 'Links to the same destination are named consistently across pages.'));
  }
  if (pages.length >= 2) {
    const byTitle = new Map();
    for (const p of pages) { const t = (p.title || '').trim().toLowerCase(); if (!t) continue; if (!byTitle.has(t)) byTitle.set(t, []); byTitle.get(t).push(p); }
    const dupes = [...byTitle.values()].filter((g) => g.length > 1);
    for (const g of dupes.slice(0, 3)) out.push(f('2.4.2', 'review', `${g.length} different pages share the title "${g[0].title.trim()}". Each page’s title should say what that page is.`, { url: g[0].url, detail: g.map((p) => p.url).join(' · ') }));
    if (!dupes.length && byTitle.size >= 2) out.push(f('2.4.2', 'pass', `All ${pages.length} pages have different titles.`));
    const withNav = pages.filter((p) => p.facts.navLinks.length >= 3).length;
    out.push(withNav >= pages.length / 2 ? f('2.4.5', 'review', 'Site navigation is present on most pages; confirm there is a second way to find pages (search, sitemap or links).') : f('2.4.5', 'review', 'Confirm there is more than one way to find each page (navigation, search or sitemap).'));
  }
  return out;
}

export async function shortcutCheck(page) {
  await page.evaluate(() => document.activeElement?.blur());
  const before = await page.evaluate(() => ({ html: document.body.innerHTML.length, url: location.href, focus: document.activeElement?.tagName }));
  for (const k of ['j', 's', '/', '?', 'k']) await page.keyboard.press(k);
  await page.waitForTimeout(150);
  const after = await page.evaluate(() => ({ html: document.body.innerHTML.length, url: location.href, focus: document.activeElement?.tagName }));
  if (after.url !== before.url) { await page.goBack().catch(() => {}); return [f('2.1.4', 'review', 'Pressing a single letter key (no modifier) navigated to another page. Unless this shortcut can be turned off or remapped, it fails: speech-input users trigger these by accident.', { detail: `Went to ${after.url}` })]; }
  if (Math.abs(after.html - before.html) > 50 || after.focus !== before.focus) return [f('2.1.4', 'review', 'Pressing single letter keys changed the page; check any single-key shortcuts can be turned off or remapped.')];
  return [f('2.1.4', 'pass', 'Single letter keys do nothing on their own.')];
}
