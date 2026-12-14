(function (w, d) {
  var C = w.RW || {}, P = C.product, EP = C.endpoint || '/e', TOUCH_DAYS = 28;
  if (!P || w.rw && w.rw.ready) return;
  var ls = null;
  try { ls = w.localStorage; ls.setItem('rw_', '1'); } catch (e) { ls = null; }
  var mem = {};
  function get(k) { try { return ls ? ls.getItem('rw_' + k) : mem[k]; } catch (e) { return mem[k]; } }
  function set(k, v) { mem[k] = v; try { ls && ls.setItem('rw_' + k, v); } catch (e) {} }
  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  if (/bot|crawl|spider|headless|lighthouse|preview/i.test(navigator.userAgent) && !C.allowBots) return;

  var now = Date.now();
  var v = get('v') || rid(); set('v', v);
  var s = get('s'), last = +get('t') || 0;
  if (!s || now - last > 30 * 60e3) { s = rid(); set('s', s); }
  set('t', String(now));

  var q = new URLSearchParams(location.search), touch = null;
  if (!q.get('utm_source') && /utm_source=/.test(location.hash)) q = new URLSearchParams(location.hash.slice(1));
  var ref = '';
  try { ref = d.referrer ? new URL(d.referrer).hostname : ''; } catch (e) {}
  if (q.get('utm_source') || q.get('fbclid') || q.get('gclid')) {
    touch = { src: q.get('utm_source') || (q.get('fbclid') ? 'meta' : 'google'), med: q.get('utm_medium') || (q.get('utm_source') ? '' : 'paid'), cmp: q.get('utm_campaign') || '', ad: q.get('utm_content') || '' };
  } else if (ref && ref !== location.hostname) {
    touch = { src: ref.replace(/^www\./, ''), med: 'referral', cmp: '', ad: '' };
  }
  if (touch) { touch.at = now; set('touch', JSON.stringify(touch)); }
  else { try { touch = JSON.parse(get('touch') || 'null'); } catch (e) { touch = null; } if (touch && now - touch.at > TOUCH_DAYS * 864e5) touch = null; }
  if (touch) touch = { src: touch.src, med: touch.med, cmp: touch.cmp, ad: touch.ad };

  var once = {};
  function send(ev) {
    var body = JSON.stringify(ev);
    if (C.send) return C.send(ev);
    try { if (navigator.sendBeacon && navigator.sendBeacon(EP, new Blob([body], { type: 'text/plain' }))) return; } catch (e) {}
    try { fetch(EP, { method: 'POST', body: body, keepalive: true, mode: 'no-cors', headers: { 'content-type': 'text/plain' } }); } catch (e) {}
  }
  function rw(name, props) {
    props = props || {};
    if (props.once) { var k = 'once_' + s + '_' + name; if (once[k] || get(k)) return; once[k] = 1; set(k, '1'); }
    send({ p: P, v: v, s: s, e: String(name).slice(0, 40), t: Date.now(), u: location.pathname, touch: touch, val: props.value != null ? +props.value : undefined });
  }
  rw.ready = true;
  var queued = w.rw && w.rw.q || [];
  w.rw = rw;
  for (var i = 0; i < queued.length; i++) rw.apply(null, queued[i]);

  var hooks = C.hooks || [];
  function match(el, sel) { return el && el.closest ? el.closest(sel) : null; }
  function on(type) {
    d.addEventListener(type, function (e) {
      var tag = match(e.target, '[data-rw]');
      if (type === 'click' && tag) rw(tag.getAttribute('data-rw'), { once: true });
      for (var i = 0; i < hooks.length; i++) {
        var h = hooks[i];
        if ((h.on || 'click') === type && match(e.target, h.selector)) rw(h.event, { value: h.value, once: h.once !== false });
      }
    }, true);
  }
  on('click'); on('submit'); on('input'); on('change');
  var appears = hooks.filter(function (h) { return h.on === 'appears'; });
  function check() { for (var i = 0; i < appears.length; i++) if (d.querySelector(appears[i].selector)) rw(appears[i].event, { value: appears[i].value, once: true }); }
  if (appears.length) {
    var mo = new MutationObserver(check);
    var start = function () { check(); mo.observe(d.body, { childList: true, subtree: true }); };
    d.body ? start() : d.addEventListener('DOMContentLoaded', start);
  }
  rw('view');
})(window, document);
