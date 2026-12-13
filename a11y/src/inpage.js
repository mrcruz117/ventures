export const HELPERS = `
window.__a11y = (() => {
  const cssPath = (el) => {
    if (!el || el.nodeType !== 1) return '';
    if (el.id && document.querySelectorAll('#' + CSS.escape(el.id)).length === 1) return '#' + CSS.escape(el.id);
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && parts.length < 5) {
      if (cur.id && document.querySelectorAll('#' + CSS.escape(cur.id)).length === 1) { parts.unshift('#' + CSS.escape(cur.id)); break; }
      let part = cur.tagName.toLowerCase();
      const parent = cur.parentElement;
      if (parent) {
        const same = [...parent.children].filter((c) => c.tagName === cur.tagName);
        if (same.length > 1) part += ':nth-of-type(' + (same.indexOf(cur) + 1) + ')';
      }
      parts.unshift(part);
      if (cur === document.body) break;
      cur = parent;
    }
    return parts.join(' > ');
  };
  const text = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const name = (el) => {
    if (!el) return '';
    const lb = el.getAttribute && el.getAttribute('aria-labelledby');
    if (lb) return text(lb.split(/\\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' '));
    const al = el.getAttribute && el.getAttribute('aria-label');
    if (al) return text(al);
    if (el.tagName === 'IMG') return text(el.getAttribute('alt'));
    if (el.labels && el.labels.length) return text([...el.labels].map((l) => { const c = l.cloneNode(true); c.querySelectorAll('select,option,textarea,input').forEach((x) => x.remove()); return c.textContent; }).join(' '));
    if (el.tagName === 'INPUT' && ['submit', 'button', 'reset'].includes(el.type)) return text(el.value);
    if (['SELECT', 'TEXTAREA', 'INPUT'].includes(el.tagName)) return text(el.getAttribute('title') || el.getAttribute('placeholder'));
    const t = text(el.innerText || el.textContent);
    if (t) return t;
    const img = el.querySelector && el.querySelector('img[alt]');
    if (img) return text(img.getAttribute('alt'));
    return text(el.getAttribute && (el.getAttribute('title') || el.getAttribute('placeholder')));
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0;
  };
  const info = (el) => {
    if (!el || el === document.body || el === document.documentElement) return null;
    const r = el.getBoundingClientRect();
    return { selector: cssPath(el), tag: el.tagName.toLowerCase(), role: el.getAttribute('role') || '', name: name(el).slice(0, 80),
      rect: { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }, visible: visible(el) };
  };
  const STYLE_KEYS = ['outlineStyle', 'outlineWidth', 'outlineColor', 'boxShadow', 'borderTopColor', 'borderBottomColor', 'borderTopWidth', 'borderBottomWidth', 'backgroundColor', 'color', 'textDecorationLine', 'transform'];
  const styleSnap = (el) => { const s = getComputedStyle(el); return Object.fromEntries(STYLE_KEYS.map((k) => [k, s[k]])); };
  const hasIndicator = (focused, blurred) => {
    if (focused.outlineStyle !== 'none' && parseFloat(focused.outlineWidth) > 0) return true;
    return STYLE_KEYS.some((k) => focused[k] !== blurred[k]);
  };
  const obscured = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const pts = [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]];
    let covered = 0;
    for (const [fx, fy] of pts) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { covered++; continue; }
      const hit = document.elementFromPoint(x, y);
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) covered++;
    }
    return covered === pts.length;
  };
  const NATIVE = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex],[contenteditable=""],[contenteditable=true],iframe,audio[controls],video[controls]';
  const pointerOnly = () => {
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.matches(NATIVE) || el.closest('a[href],button,label,summary')) continue;
      if (!visible(el)) continue;
      const role = el.getAttribute('role');
      const clicky = el.hasAttribute('onclick') || ['button', 'link', 'tab', 'menuitem', 'checkbox', 'switch'].includes(role) ||
        (getComputedStyle(el).cursor === 'pointer' && !(el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer'));
      if (clicky) out.push(info(el));
      if (out.length >= 25) break;
    }
    return out;
  };
  const focusables = () => [...document.querySelectorAll(NATIVE)].filter((el) => visible(el) && el.tabIndex >= 0 && !el.disabled).length;
  return { cssPath, name, info, styleSnap, hasIndicator, obscured, pointerOnly, focusables, visible, text };
})();
`;
