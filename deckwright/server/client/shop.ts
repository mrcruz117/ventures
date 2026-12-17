import type { CheckoutRequest, CheckoutResult } from '../../app/page.ts';

type ShopMode = 'buy' | 'pro' | 'revise';
type PlanKind = 'deck' | 'shed';

interface ReviseContext {
  at: number;
  token: string;
  id: string;
  kind: PlanKind;
  name: string;
  addr: string;
  zip: string;
  email: string;
  until: number;
  pro: boolean;
}

interface ProSummary {
  email: string;
  name: string | null;
  company: string | null;
  active: boolean;
}

interface ModeLabels {
  note: string;
  pay: string;
  total: string | null;
  big: string | null;
  btn: string | null;
  head: string | null;
}

(function () {
  const kind: PlanKind = /sheds\.html/.test(location.pathname) ? 'shed' : 'deck';
  let revise: ReviseContext | null = null;
  let me: ProSummary | null = null;
  try {
    revise = JSON.parse(sessionStorage.getItem('dw-revise') || 'null') as ReviseContext | null;
  } catch {}
  if (revise && (revise.kind !== kind || !(revise.until > Date.now()) || !(Date.now() - revise.at < 7200000))) revise = null;
  let mode: ShopMode = revise ? 'revise' : 'buy';
  if (revise) window.__dwPaid = true;

  function post(url: string, body: Record<string, unknown>): Promise<CheckoutResult> {
    return fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
      .then((r) =>
        r.json().catch(() => ({})).then((j: unknown) => {
          const obj = (j && typeof j === 'object' ? j : {}) as Partial<CheckoutResult>;
          return r.ok ? (obj as CheckoutResult) : { ok: false, error: obj.error || 'Something went wrong. Nothing was charged.' };
        }),
      )
      .catch(() => ({ ok: false, error: 'No connection. Nothing was charged. Try again.' }));
  }

  function zip(): string {
    const z = document.getElementById('c-zip');
    return z instanceof HTMLInputElement ? z.value.trim() : (revise && revise.zip) || '';
  }

  window.DeckwrightPayments = {
    mode: 'live',
    checkout(o: CheckoutRequest): Promise<CheckoutResult> {
      if (mode === 'revise' && revise) return post('/api/orders/' + encodeURIComponent(revise.token) + '/revise', { design: o.S });
      if (mode === 'pro') return post('/api/pro/issue', { kind, design: o.S, name: o.name, addr: o.addr, zip: zip() });
      return post('/api/checkout', { kind, design: o.S, name: o.name, addr: o.addr, zip: zip(), email: o.email });
    },
  };

  const LABELS: Record<ShopMode, ModeLabels> = {
    buy: { note: 'Next: you pay on Stripe’s secure page. By continuing you agree to the terms of sale.', pay: 'Continue to payment', total: null, big: null, btn: null, head: null },
    pro: { note: 'Included in your builder plan. No charge.', pay: 'Make client set', total: 'Included', big: 'Included', btn: 'Make client set', head: 'Builder plan' },
    revise: { note: 'Free until your edit window closes. Same owner and site.', pay: 'Save my changes', total: '$0.00', big: 'Edit', btn: 'Save changes to my set', head: 'Editing ' + (revise ? revise.id : '') },
  };

  function txt(el: Element | null, t: string | null): void {
    if (el && t != null && el.textContent !== t) el.textContent = t;
  }

  function relabel(): void {
    const L = LABELS[mode];
    const note = document.getElementById('testnote');
    if (note && note.getAttribute('data-dw') !== mode) {
      note.innerHTML = mode === 'buy'
        ? 'Next: you pay on Stripe’s secure page. By continuing you agree to the <a href="/terms" target="_blank">terms of sale</a>.'
        : L.note;
      note.setAttribute('data-dw', mode);
    }
    const pay = document.getElementById('paynow');
    if (pay instanceof HTMLButtonElement) {
      if (!pay.disabled) txt(pay, L.pay);
      if (pay.disabled && pay.textContent !== 'Processing…') txt(pay, 'Processing…');
    }
    if (mode === 'buy') return;
    const sum = document.getElementById('sum');
    if (sum && sum.lastElementChild) {
      const b = sum.lastElementChild.querySelector('b');
      if (b) txt(b, L.total);
    }
    const box = document.getElementById('buybox');
    if (box) {
      const big = box.querySelector<HTMLElement>('.big');
      if (big && /^\$\d/.test(big.textContent || '')) {
        if (mode === 'revise') big.style.display = 'none';
        else txt(big, L.big);
      }
      const btn = box.querySelector('#pay');
      if (btn) txt(btn, L.btn);
    }
    const h = document.querySelector<HTMLElement>('header .price');
    if (h) h.style.display = 'none';
    if (mode === 'revise') {
      ['pdf', 'pdfmsg'].forEach((id) => {
        const e = document.getElementById(id);
        if (e) e.style.display = 'none';
      });
      const buy = document.getElementById('buy');
      if (buy) {
        txt(buy.querySelector('h2'), 'Save your changes');
        const ul = buy.querySelector<HTMLElement>('ul');
        if (ul) ul.style.display = 'none';
      }
    }
  }

  function fields(): void {
    const addr = document.getElementById('c-addr');
    const form = document.getElementById('co');
    if (!(addr instanceof HTMLInputElement) || !form) return;
    const card = document.getElementById('card');
    if (card) card.style.display = 'none';
    const lab = addr.closest('label');
    if (!document.getElementById('c-zip') && lab && lab.parentNode) {
      const z = document.createElement('label');
      z.className = 'f';
      z.innerHTML = '<span>Site ZIP code</span><input id="c-zip" inputmode="numeric" autocomplete="postal-code" maxlength="10" required>';
      lab.parentNode.insertBefore(z, lab.nextSibling);
      const zipInput = z.querySelector('input');
      if (zipInput) {
        zipInput.addEventListener('input', (e) => {
          const target = e.target;
          if (!(target instanceof HTMLInputElement)) return;
          const v = target.value.trim();
          const p = +v.slice(0, 3);
          const err = document.getElementById('coerr');
          if (!err) return;
          const fl = v.length >= 3 && ((p >= 320 && p <= 339) || (p >= 341 && p <= 349));
          if (fl && mode !== 'revise') {
            err.textContent = 'That ZIP is in Florida. Florida needs plans sealed by a licensed engineer or architect, so we can’t sell this set there.';
            err.scrollIntoView({ block: 'nearest' });
          } else if (/Florida/.test(err.textContent || '')) {
            err.textContent = '';
          }
        });
      }
      const co = document.getElementById('coerr');
      if (co) new MutationObserver(() => { if (co.textContent) co.scrollIntoView({ block: 'nearest' }); }).observe(co, { childList: true, characterData: true, subtree: true });
    }
    const nameIn = document.getElementById('c-name');
    const emailIn = document.getElementById('c-email');
    if (!(nameIn instanceof HTMLInputElement) || !(emailIn instanceof HTMLInputElement)) return;
    if (mode === 'pro' && me) {
      emailIn.value = me.email;
      const emailLab = emailIn.closest('label');
      if (emailLab) emailLab.style.display = 'none';
      const s = nameIn.closest('label')?.querySelector('span');
      if (s) s.textContent = 'Client name, printed on every sheet';
    }
    if (mode === 'revise' && revise) {
      const zipIn = document.getElementById('c-zip');
      nameIn.value = revise.name;
      addr.value = revise.addr;
      if (zipIn instanceof HTMLInputElement) zipIn.value = revise.zip;
      emailIn.value = revise.email || 'builder@deckwright.invalid';
      [nameIn, addr, zipIn, emailIn].forEach((i) => {
        const l = i?.closest('label');
        if (l) l.style.display = 'none';
      });
    }
  }

  function banner(): void {
    if (mode === 'buy' || document.getElementById('dw-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'dw-bar';
    bar.style.cssText = 'background:#e4002b;color:#fff;font:600 15px/1.35 Archivo,Arial,sans-serif;padding:10px max(4vw,16px);display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center';
    bar.innerHTML = mode === 'pro'
      ? '<span style="flex:1 1 200px">Builder plan: sets you make here are included.</span><a style="color:#fff;font-weight:800" href="/pro">Dashboard</a>'
      : '<span style="flex:1 1 200px">Editing your paid set ' + (revise ? revise.id : '') + '. Change anything, then save.</span><a style="color:#fff;font-weight:800" href="/order/' + encodeURIComponent(revise ? revise.token : '') + '">Back to my order</a>';
    const hdr = document.querySelector('header');
    if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(bar, hdr.nextSibling);
  }

  function apply(): void {
    fields();
    banner();
    relabel();
  }

  function start(): void {
    apply();
    new MutationObserver(relabel).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['disabled'] });
    if (mode === 'revise') return;
    fetch('/api/me', { credentials: 'same-origin' })
      .then((r) => r.json() as Promise<{ pro?: ProSummary | null }>)
      .then((j) => {
        if (j.pro && j.pro.active) { me = j.pro; mode = 'pro'; apply(); }
      })
      .catch(() => {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
