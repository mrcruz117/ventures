(function () {
  var kind = /sheds\.html/.test(location.pathname) ? 'shed' : 'deck';
  var price = kind === 'shed' ? '$49' : '$79';
  var revise = null, me = null;
  try { revise = JSON.parse(sessionStorage.getItem('dw-revise') || 'null'); } catch (e) {}
  if (revise && (revise.kind !== kind || !(revise.until > Date.now()) || !(Date.now() - revise.at < 7200000))) revise = null;
  var mode = revise ? 'revise' : 'buy';
  if (revise) window.__dwPaid = true;

  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return r.ok ? j : { ok: false, error: j.error || 'Something went wrong. Nothing was charged.' }; }); })
      .catch(function () { return { ok: false, error: 'No connection. Nothing was charged. Try again.' }; });
  }
  function zip() { var z = document.getElementById('c-zip'); return z ? z.value.trim() : (revise && revise.zip) || ''; }

  window.DeckwrightPayments = {
    mode: 'live',
    checkout: function (o) {
      if (mode === 'revise') return post('/api/orders/' + encodeURIComponent(revise.token) + '/revise', { design: o.S });
      if (mode === 'pro') return post('/api/pro/issue', { kind: kind, design: o.S, name: o.name, addr: o.addr, zip: zip() });
      return post('/api/checkout', { kind: kind, design: o.S, name: o.name, addr: o.addr, zip: zip(), email: o.email });
    }
  };

  var LABELS = {
    buy: { note: 'Next: you pay on Stripe’s secure page. By continuing you agree to the terms of sale.', pay: 'Continue to payment', total: null, big: null, btn: null, head: null },
    pro: { note: 'Included in your builder plan. No charge.', pay: 'Make client set', total: 'Included', big: 'Included', btn: 'Make client set', head: 'Builder plan' },
    revise: { note: 'Free until your edit window closes. Same owner and site.', pay: 'Save my changes', total: '$0.00', big: 'Edit', btn: 'Save changes to my set', head: 'Editing ' + (revise ? revise.id : '') }
  };
  function txt(el, t) { if (el && t != null && el.textContent !== t) el.textContent = t; }
  function relabel() {
    var L = LABELS[mode];
    var note = document.getElementById('testnote');
    if (note && note.getAttribute('data-dw') !== mode) { note.innerHTML = mode === 'buy' ? 'Next: you pay on Stripe’s secure page. By continuing you agree to the <a href="/terms" target="_blank">terms of sale</a>.' : L.note; note.setAttribute('data-dw', mode); }
    var pay = document.getElementById('paynow');
    if (pay && !pay.disabled) txt(pay, L.pay);
    if (pay && pay.disabled && pay.textContent !== 'Processing…') txt(pay, 'Processing…');
    if (mode === 'buy') return;
    var sum = document.getElementById('sum');
    if (sum && sum.lastElementChild) { var b = sum.lastElementChild.querySelector('b'); if (b) txt(b, L.total); }
    var box = document.getElementById('buybox');
    if (box) { var big = box.querySelector('.big'); if (big && /^\$\d/.test(big.textContent)) { if (mode === 'revise') big.style.display = 'none'; else txt(big, L.big); } var btn = box.querySelector('#pay'); if (btn) txt(btn, L.btn); }
    var h = document.querySelector('header .price'); if (h) h.style.display = 'none';
    if (mode === 'revise') {
      ['pdf', 'pdfmsg'].forEach(function (id) { var e = document.getElementById(id); if (e) e.style.display = 'none'; });
      var buy = document.getElementById('buy');
      if (buy) { txt(buy.querySelector('h2'), 'Save your changes'); var ul = buy.querySelector('ul'); if (ul) ul.style.display = 'none'; }
    }
  }
  function fields() {
    var addr = document.getElementById('c-addr'), form = document.getElementById('co');
    if (!addr || !form) return;
    var card = document.getElementById('card'); if (card) card.style.display = 'none';
    var lab = addr.closest('label');
    if (!document.getElementById('c-zip')) {
      var z = document.createElement('label'); z.className = 'f';
      z.innerHTML = '<span>Site ZIP code</span><input id="c-zip" inputmode="numeric" autocomplete="postal-code" maxlength="10" required>';
      lab.parentNode.insertBefore(z, lab.nextSibling);
      z.querySelector('input').addEventListener('input', function (e) {
        var v = e.target.value.trim(), p = +v.slice(0, 3), err = document.getElementById('coerr');
        var fl = v.length >= 3 && ((p >= 320 && p <= 339) || (p >= 341 && p <= 349));
        if (fl && mode !== 'revise') { err.textContent = 'That ZIP is in Florida. Florida needs plans sealed by a licensed engineer or architect, so we can’t sell this set there.'; err.scrollIntoView({ block: 'nearest' }); }
        else if (/Florida/.test(err.textContent)) err.textContent = '';
      });
      var co = document.getElementById('coerr');
      if (co) new MutationObserver(function () { if (co.textContent) co.scrollIntoView({ block: 'nearest' }); }).observe(co, { childList: true, characterData: true, subtree: true });
    }
    var nameIn = document.getElementById('c-name'), emailIn = document.getElementById('c-email');
    if (mode === 'pro') {
      emailIn.value = me.email; emailIn.closest('label').style.display = 'none';
      var s = nameIn.closest('label').querySelector('span'); if (s) s.textContent = 'Client name, printed on every sheet';
    }
    if (mode === 'revise') {
      nameIn.value = revise.name; addr.value = revise.addr; document.getElementById('c-zip').value = revise.zip; emailIn.value = revise.email || 'builder@deckwright.invalid';
      [nameIn, addr, document.getElementById('c-zip'), emailIn].forEach(function (i) { i.closest('label').style.display = 'none'; });
    }
  }
  function banner() {
    if (mode === 'buy' || document.getElementById('dw-bar')) return;
    var bar = document.createElement('div'); bar.id = 'dw-bar';
    bar.style.cssText = 'background:#e4002b;color:#fff;font:600 15px/1.35 Archivo,Arial,sans-serif;padding:10px max(4vw,16px);display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center';
    bar.innerHTML = mode === 'pro'
      ? '<span style="flex:1 1 200px">Builder plan: sets you make here are included.</span><a style="color:#fff;font-weight:800" href="/pro">Dashboard</a>'
      : '<span style="flex:1 1 200px">Editing your paid set ' + revise.id + '. Change anything, then save.</span><a style="color:#fff;font-weight:800" href="/order/' + encodeURIComponent(revise.token) + '">Back to my order</a>';
    var hdr = document.querySelector('header'); if (hdr) hdr.parentNode.insertBefore(bar, hdr.nextSibling);
  }
  function apply() { fields(); banner(); relabel(); }

  function start() {
    apply();
    new MutationObserver(relabel).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled'] });
    if (mode === 'revise') return;
    fetch('/api/me', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.pro && j.pro.active) { me = j.pro; mode = 'pro'; apply(); }
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
