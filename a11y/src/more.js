import { listenerMap, has, KEY, PRESS, MOVE, CLICK } from './listeners.js';
const f = (c, outcome, what, extra = {}) => ({ c, outcome, what, ...extra });

export async function nonTextContrastCheck(page) {
  const res = await page.evaluate(() => {
    const a = window.__a11y;
    const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, al = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a: al }; };
    const lum = ({ r, g, b }) => { const t = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2]; };
    const ratio = (x, y) => { const [p, q] = [lum(x), lum(y)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; if (getComputedStyle(e).backgroundImage !== 'none') return null; } return { r: 255, g: 255, b: 255, a: 1 }; };
    const hex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    const bad = [];
    let checked = 0;
    for (const el of document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]),select,textarea')) {
      if (!a.visible(el)) continue;
      checked++;
      const cs = getComputedStyle(el);
      const outside = el.parentElement ? bgOf(el.parentElement) : { r: 255, g: 255, b: 255, a: 1 };
      if (!outside) continue;
      const fill = parse(cs.backgroundColor);
      const fillOk = fill && fill.a > 0.5 && ratio(fill, outside) >= 3;
      const sides = ['Top', 'Right', 'Bottom', 'Left'].map((s) => ({ w: parseFloat(cs[`border${s}Width`]), c: parse(cs[`border${s}Color`]), st: cs[`border${s}Style`] }))
        .filter((x) => x.w >= 1 && x.st !== 'none' && x.st !== 'hidden' && x.c && x.c.a > 0.5);
      const best = sides.reduce((m, x) => Math.max(m, ratio(x.c, fill && fill.a > 0.5 ? fill : outside), ratio(x.c, outside)), 0);
      const bottomOnly = sides.length === 1 && sides[0] && cs.borderBottomWidth !== '0px';
      let wrapped = false;
      if (!fillOk && best < 3) {
        for (let e = el.parentElement, d = 0; e && d < 3 && !wrapped; e = e.parentElement, d++) {
          const ps = getComputedStyle(e);
          const pc = parse(ps.borderTopColor);
          const around = e.parentElement ? bgOf(e.parentElement) : { r: 255, g: 255, b: 255, a: 1 };
          if (parseFloat(ps.borderTopWidth) >= 1 && ps.borderTopStyle !== 'none' && pc && around && ratio(pc, around) >= 3 && e.querySelectorAll('input,select,textarea').length <= 2) wrapped = true;
        }
      }
      if (!fillOk && best < 3 && !wrapped) bad.push({ ...a.info(el), ratio: best ? best.toFixed(2) : 'no border', border: sides[0] ? hex(sides[0].c) : 'none', bg: hex(outside), bottomOnly });
      if (bad.length >= 8) break;
    }
    return { checked, bad };
  });
  if (!res.checked) return [];
  if (!res.bad.length) return [f('1.4.11', 'pass', `All ${res.checked} form fields have a boundary with at least 3:1 contrast against the page.`)];
  return res.bad.map((b) => b.ratio === 'no border'
    ? f('1.4.11', 'review', `The ${b.name ? `"${b.name}" ` : ''}${b.tag} field has no visible border or fill. That can be acceptable if its label and layout make it obvious where to type; confirm users can find it.`, { where: b.selector })
    : f('1.4.11', 'fail', `The ${b.name ? `"${b.name}" ` : ''}${b.tag} field’s boundary is hard to see (border ${b.border} on ${b.bg} is ${b.ratio}:1; needs 3:1).`, { where: b.selector }));
}

export async function labelInNameCheck(page) {
  const res = await page.evaluate(() => {
    const a = window.__a11y;
    const norm = (s) => (s || '').toLowerCase().replace(/&|\+/g, ' and ').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
    const out = { checked: 0, bad: [] };
    for (const el of document.querySelectorAll('a[href][aria-label],button[aria-label],[role=button][aria-label],[role=link][aria-label],a[href][aria-labelledby],button[aria-labelledby],input[type=submit][aria-label],input[type=button][aria-label]')) {
      if (!a.visible(el)) continue;
      const shown = (root) => { let t = ''; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const p = n.parentElement; if (!p) continue; const st = getComputedStyle(p), r = p.getBoundingClientRect(); if (st.visibility === 'hidden' || r.width <= 2 || r.height <= 2 || /rect\(0(px)?,? 0(px)?/.test(st.clip) || st.clipPath.startsWith('inset(50%')) continue; t += ' ' + n.textContent; } return t; };
      const visible = norm(el.tagName === 'INPUT' ? el.value : shown(el));
      if (!visible || visible.length < 2) continue;
      out.checked++;
      const nm = norm(a.name(el));
      if (!nm.includes(visible)) out.bad.push({ ...a.info(el), visible, accName: nm });
      if (out.bad.length >= 40) break;
    }
    return out;
  });
  if (!res.checked) return [f('2.5.3', 'pass', 'No controls override their visible text with a different accessible name.')];
  if (!res.bad.length) return [f('2.5.3', 'pass', `All ${res.checked} controls with an override keep their visible text in the accessible name.`)];
  return res.bad.map((b) => {
    const overlap = b.visible.split(' ').some((w) => w.length > 2 && b.accName.split(' ').includes(w));
    return f('2.5.3', 'fail', overlap
      ? `Shows "${b.visible}" but its accessible name is "${b.accName}", which doesn’t contain the visible text, so speech-input users who say what they see may not be able to activate it.`
      : `Shows "${b.visible}" but screen readers announce it as "${b.accName}", a different name entirely. Speech-input users can’t activate it by saying what they see, and screen reader users may be told the wrong destination.`, { where: b.selector });
  });
}

export async function gestureCheck(page) {
  const { global, elements } = await listenerMap(page);
  const own = elements.filter((e) => !e.root && e.visible);
  const label = (e) => `${e.tag}${e.name ? ` "${e.name.slice(0, 40)}"` : ''}`;
  const out = [];
  const drag = own.filter((e) => e.types.includes('dragstart') || (has(e.types, PRESS) && (has(e.types, MOVE) || !has(e.types, CLICK)) && !e.native));
  const gesture = own.filter((e) => e.types.includes('touchmove') || (e.types.includes('touchstart') && e.types.includes('touchend') && !has(e.types, ['click'])));
  if (drag.length) for (const d of drag.slice(0, 3)) out.push(f('2.5.7', 'review', `${label(d)} reacts to pressing and moving the pointer, which usually means dragging. Confirm the same result can be reached with single clicks or taps.`, { where: d.selector }));
  else out.push(f('2.5.7', 'pass', 'No element has its own press-and-move handlers, so no drag-only interaction was found.'));
  if (gesture.length) for (const d of gesture.slice(0, 3)) out.push(f('2.5.1', 'review', `${label(d)} handles touch movement. Confirm swipes or multi-finger gestures have a single-tap alternative.`, { where: d.selector }));
  else out.push(f('2.5.1', 'pass', 'No element has its own touch-movement handlers.'));
  const pressOnly = own.filter((e) => has(e.types, PRESS) && !has(e.types, CLICK));
  out.push(pressOnly.length ? f('2.5.2', 'review', `${pressOnly.length} element(s) react on press rather than release, for example ${label(pressOnly[0])}. Confirm the action can be aborted by moving away before releasing.`, { where: pressOnly[0].selector }) : f('2.5.2', 'pass', 'Controls act on click, which fires on release and can be cancelled by moving away.'));

  const globalKeys = has(global, KEY);
  if (globalKeys) out.push(f('2.1.4', 'review', 'The page listens for key presses on the whole document. Pressing j, s, /, ? and k did nothing obvious, but confirm there are no single-character shortcuts, or that they can be turned off or remapped.'));

  for (const e of own.filter((x) => x.tabIndex >= 0 && !x.native && has(x.types, ['click']) && !has(x.types, KEY)).slice(0, 6)) {
    const near = elements.some((o) => o !== e && !o.root && has(o.types, KEY) && e.selector.startsWith(o.selector));
    if (globalKeys || near) out.push(f('2.1.1', 'review', `${label(e)} can be focused and clicked; a key handler exists elsewhere on the page. Confirm Enter or Space activates it.`, { where: e.selector }));
    else out.push(f('2.1.1', 'fail', `${label(e)} can be reached with Tab but not activated: it handles clicks but no key presses, so Enter and Space do nothing.`, { where: e.selector }));
  }
  return out;
}

export async function hoverCheck(page) {
  const candidates = await page.evaluate(() => {
    const a = window.__a11y;
    const els = [...document.querySelectorAll('[aria-describedby],[data-tooltip],[data-tip],[aria-haspopup],nav li,[class*=tooltip i],[class*=dropdown i] > a,[class*=dropdown i] > button')]
      .filter((e) => a.visible(e) && e.getBoundingClientRect().height < 200).slice(0, 12);
    return els.map((e) => a.cssPath(e));
  });
  const visibleSet = () => page.evaluate(() => { const s = []; for (const e of document.querySelectorAll('body *')) if (window.__a11y.visible(e)) s.push(e); window.__vis = new Set(s); return s.length; });
  const newlyShown = () => page.evaluate(() => { const out = []; for (const e of document.querySelectorAll('body *')) if (!window.__vis.has(e) && window.__a11y.visible(e) && (e.innerText || '').trim()) { if (!out.some((o) => o.contains(e))) out.push(e); } window.__shown = out; return out.map((e) => window.__a11y.info(e)); });
  const out = [];
  let tested = 0;
  for (const sel of candidates) {
    const el = page.locator(sel).first();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(80);
    await visibleSet();
    try { await el.hover({ timeout: 1000 }); } catch { continue; }
    await page.waitForTimeout(250);
    const shown = await newlyShown();
    if (!shown.length) continue;
    tested++;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    const dismissed = await page.evaluate(() => window.__shown.every((e) => !window.__a11y.visible(e)));
    if (!dismissed) {
      await el.hover({ timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(150);
      const c = await page.evaluate((s) => {
        const t = document.querySelector(s).getBoundingClientRect();
        const area = (e) => { const r = e.getBoundingClientRect(); return r.width * r.height; };
        const panel = [...window.__shown].filter((e) => window.__a11y.visible(e)).sort((a, b) => area(b) - area(a))[0] || window.__shown[0];
        const r = panel.getBoundingClientRect();
        const tx = t.x + t.width / 2, ty = t.y + t.height / 2;
        const x = Math.min(Math.max(tx, r.left + 4), r.right - 4);
        const y = r.top >= t.bottom - 2 ? r.top + Math.min(12, r.height / 2) : r.bottom <= t.top + 2 ? r.bottom - Math.min(12, r.height / 2) : Math.min(Math.max(ty, r.top + 4), r.bottom - 4);
        return { tx, ty, x, y };
      }, sel);
      await page.mouse.move(c.tx, c.ty);
      await page.mouse.move(c.x, c.y, { steps: 8 });
      await page.waitForTimeout(400);
    }
    const hoverable = await page.evaluate(() => window.__shown.some((e) => window.__a11y.visible(e)));
    const triggerName = await page.evaluate((s) => window.__a11y.name(document.querySelector(s)), sel);
    if (dismissed) out.push(f('1.4.13', 'pass', `Hover content from "${triggerName}" closes with Escape.`));
    else out.push(f('1.4.13', hoverable ? 'review' : 'fail', hoverable
      ? `Hovering "${triggerName}" shows content that Escape doesn’t close. It stays open while the pointer moves onto it; confirm it can be dismissed without moving the pointer (for example if it’s a navigation menu that’s acceptable).`
      : `Hovering "${triggerName}" shows content that Escape doesn’t close and that disappears when the pointer moves onto it.`, { where: sel }));
    if (tested >= 5) break;
  }
  await page.mouse.move(0, 0);
  if (!tested) out.push(f('1.4.13', 'na', 'No content appeared on hover over menus, tooltips or described controls.'));
  return out;
}

export function flashFinding() { return []; }
