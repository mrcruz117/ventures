import type { Hook, Touch, TrackEvent } from '../core/types.ts';

interface Config { product?: string; endpoint?: string; hooks?: (Hook & { once?: boolean })[]; send?: (ev: TrackEvent) => void; allowBots?: boolean }
type Props = { once?: boolean; value?: number };
interface Rw { (name: string, props?: Props): void; ready?: boolean; q?: [string, Props?][] }
declare global { interface Window { RW?: Config; rw?: Rw } }

(function (w: Window, d: Document) {
  const C: Config = w.RW || {}, P = C.product, EP = C.endpoint || '/e', TOUCH_DAYS = 28;
  if (!P || w.rw && w.rw.ready) return;
  let ls: Storage | null = null;
  try { ls = w.localStorage; ls.setItem('rw_', '1'); } catch { ls = null; }
  const mem: Record<string, string> = {};
  const get = (k: string): string | null | undefined => { try { return ls ? ls.getItem('rw_' + k) : mem[k]; } catch { return mem[k]; } };
  const set = (k: string, v: string) => { mem[k] = v; try { if (ls) ls.setItem('rw_' + k, v); } catch { /* storage full */ } };
  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  if (/bot|crawl|spider|headless|lighthouse|preview/i.test(navigator.userAgent) && !C.allowBots) return;

  const now = Date.now();
  const v = get('v') || rid(); set('v', v);
  let s = get('s');
  const last = Number(get('t')) || 0;
  if (!s || now - last > 30 * 60e3) { s = rid(); set('s', s); }
  const sid = s;
  set('t', String(now));

  let q = new URLSearchParams(location.search);
  let touch: (Touch & { at?: number }) | null = null;
  if (!q.get('utm_source') && /utm_source=/.test(location.hash)) q = new URLSearchParams(location.hash.slice(1));
  let ref = '';
  try { ref = d.referrer ? new URL(d.referrer).hostname : ''; } catch { /* bad referrer */ }
  if (q.get('utm_source') || q.get('fbclid') || q.get('gclid')) {
    touch = { src: q.get('utm_source') || (q.get('fbclid') ? 'meta' : 'google'), med: q.get('utm_medium') || (q.get('utm_source') ? '' : 'paid'), cmp: q.get('utm_campaign') || '', ad: q.get('utm_content') || '' };
  } else if (ref && ref !== location.hostname) {
    touch = { src: ref.replace(/^www\./, ''), med: 'referral', cmp: '', ad: '' };
  }
  if (touch) { touch.at = now; set('touch', JSON.stringify(touch)); }
  else {
    try { touch = JSON.parse(get('touch') || 'null') as (Touch & { at: number }) | null; } catch { touch = null; }
    if (touch && now - (touch.at ?? 0) > TOUCH_DAYS * 864e5) touch = null;
  }
  const t0: Touch | null = touch ? { src: touch.src, med: touch.med, cmp: touch.cmp, ad: touch.ad } : null;

  const once: Record<string, number> = {};
  function send(ev: TrackEvent) {
    const body = JSON.stringify(ev);
    if (C.send) return C.send(ev);
    try { if (navigator.sendBeacon && navigator.sendBeacon(EP, new Blob([body], { type: 'text/plain' }))) return; } catch { /* fall through */ }
    try { void fetch(EP, { method: 'POST', body, keepalive: true, mode: 'no-cors', headers: { 'content-type': 'text/plain' } }); } catch { /* offline */ }
  }
  const rw: Rw = function (name: string, props: Props = {}) {
    if (props.once) { const k = 'once_' + sid + '_' + name; if (once[k] || get(k)) return; once[k] = 1; set(k, '1'); }
    send({ p: P, v, s: sid, e: String(name).slice(0, 40), t: Date.now(), u: location.pathname, touch: t0, val: props.value != null ? +props.value : undefined });
  };
  rw.ready = true;
  const queued = w.rw && w.rw.q || [];
  w.rw = rw;
  for (const args of queued) rw(...args);

  const hooks = C.hooks || [];
  const match = (el: EventTarget | null, sel: string) => el instanceof Element ? el.closest(sel) : null;
  function on(type: string) {
    d.addEventListener(type, (e) => {
      const tag = match(e.target, '[data-rw]');
      if (type === 'click' && tag) rw(tag.getAttribute('data-rw') || '', { once: true });
      for (const h of hooks) {
        if ((h.on || 'click') === type && match(e.target, h.selector)) rw(h.event, { value: h.value, once: h.once !== false });
      }
    }, true);
  }
  on('click'); on('submit'); on('input'); on('change');
  const appears = hooks.filter((h) => h.on === 'appears');
  const check = () => { for (const h of appears) if (d.querySelector(h.selector)) rw(h.event, { value: h.value, once: true }); };
  if (appears.length) {
    const mo = new MutationObserver(check);
    const start = () => { check(); mo.observe(d.body, { childList: true, subtree: true }); };
    if (d.body) start(); else d.addEventListener('DOMContentLoaded', start);
  }
  rw('view');
})(window, document);

export {};
