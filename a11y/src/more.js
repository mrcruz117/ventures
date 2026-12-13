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
  return res.bad.map((b) => f('1.4.11', 'fail', `The ${b.name ? `"${b.name}" ` : ''}${b.tag} field’s boundary is hard to see (${b.ratio === 'no border' ? 'no border or fill' : `border ${b.border} on ${b.bg} is ${b.ratio}:1`}; needs 3:1).`, { where: b.selector }));
}

export async function labelInNameCheck(page) {
  const res = await page.evaluate(() => {
    const a = window.__a11y;
    const norm = (s) => (s || '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
    const out = { checked: 0, bad: [] };
    for (const el of document.querySelectorAll('a[href][aria-label],button[aria-label],[role=button][aria-label],[role=link][aria-label],a[href][aria-labelledby],button[aria-labelledby],input[type=submit][aria-label],input[type=button][aria-label]')) {
      if (!a.visible(el)) continue;
      const visible = norm(el.tagName === 'INPUT' ? el.value : el.innerText);
      if (!visible || visible.length < 2) continue;
      out.checked++;
      const nm = norm(a.name(el));
      if (!nm.includes(visible)) out.bad.push({ ...a.info(el), visible, accName: nm });
      if (out.bad.length >= 8) break;
    }
    return out;
  });
  if (!res.checked) return [f('2.5.3', 'pass', 'No controls override their visible text with a different accessible name.')];
  if (!res.bad.length) return [f('2.5.3', 'pass', `All ${res.checked} controls with an override keep their visible text in the accessible name.`)];
  return res.bad.map((b) => f('2.5.3', 'fail', `Shows "${b.visible}" but announces "${b.accName}", so voice users saying what they see won’t activate it.`, { where: b.selector }));
}

export async function gestureCheck(page) {
  let cdp;
  try { cdp = await page.context().newCDPSession(page); } catch { return []; }
  const { result } = await cdp.send('Runtime.evaluate', { expression: '[...document.querySelectorAll("body *")].slice(0, 3000)', objectGroup: 'g' });
  const { result: props } = await cdp.send('Runtime.getProperties', { objectId: result.objectId, ownProperties: true });
  const drag = [];
  const gesture = [];
  const draggableAttr = await page.evaluate(() => [...document.querySelectorAll('[draggable=true]')].filter((e) => window.__a11y.visible(e)).slice(0, 5).map((e) => window.__a11y.info(e)));
  for (const p of props) {
    if (!p.value?.objectId || !/^\d+$/.test(p.name)) continue;
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: p.value.objectId });
    const types = new Set(listeners.map((l) => l.type));
    if (types.has('dragstart') || ((types.has('mousedown') || types.has('pointerdown')) && (types.has('mousemove') || types.has('pointermove')))) drag.push(p.value.objectId);
    if (types.has('touchstart') && types.has('touchmove')) gesture.push(p.value.objectId);
    if (drag.length + gesture.length > 10) break;
  }
  const describe = async (id) => (await cdp.send('Runtime.callFunctionOn', { objectId: id, functionDeclaration: 'function(){return window.__a11y.info(this)}', returnByValue: true })).result.value;
  const dragEls = [...draggableAttr, ...(await Promise.all(drag.slice(0, 5).map(describe)))].filter((x) => x && x.visible);
  const gestEls = (await Promise.all(gesture.slice(0, 5).map(describe))).filter((x) => x && x.visible);
  await cdp.send('Runtime.releaseObjectGroup', { objectGroup: 'g' }).catch(() => {});
  await cdp.detach().catch(() => {});
  const out = [];
  if (dragEls.length) for (const d of dragEls.slice(0, 3)) out.push(f('2.5.7', 'review', `${d.tag}${d.name ? ` "${d.name}"` : ''} responds to dragging. Confirm the same action works with single clicks or taps (for example arrow buttons or a menu).`, { where: d.selector }));
  else out.push(f('2.5.7', 'pass', 'No drag-only interactions found: no draggable elements or drag handlers on page elements.'));
  if (gestEls.length) for (const d of gestEls.slice(0, 3)) out.push(f('2.5.1', 'review', `${d.tag}${d.name ? ` "${d.name}"` : ''} handles touch movement. Confirm swipes or multi-finger gestures have a single-tap alternative.`, { where: d.selector }));
  else out.push(f('2.5.1', 'pass', 'No touch-gesture handlers found on page elements.'));
  out.push(f('2.5.2', dragEls.length || gestEls.length ? 'review' : 'pass', dragEls.length || gestEls.length ? 'Pointer handlers present; confirm actions fire on release, not on press, or can be aborted.' : 'Controls use standard click activation, which fires on release and can be cancelled by moving away.'));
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
      const c = await page.evaluate(() => { const r = window.__shown[0].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + Math.min(r.height / 2, 10) }; });
      await page.mouse.move(c.x, c.y, { steps: 4 });
      await page.waitForTimeout(200);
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

export function flashFinding(facts) {
  if (!facts.media.length && !facts.anim && !facts.canvas && !facts.gif) return [f('2.3.1', 'pass', 'No video, animation, canvas or animated images, so nothing can flash.')];
  return [f('2.3.1', 'review', 'The page has video, animation or animated images; confirm nothing flashes more than three times a second.')];
}
