// Offline queue for kitchen log entries. Entries made with no signal are kept in this
// browser (localStorage) and sent when the connection comes back. The server dedupes by
// client_id and records the time the reading was taken (up to 12 hours back).
const KEY = 'templog-queue';

function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }
function save(q) { try { localStorage.setItem(KEY, JSON.stringify(q)); return true; } catch { return false; } }

export function queueEntry(url, body, label) {
  const q = load();
  q.push({ url, body, label, queuedAt: Date.now() });
  return save(q);
}

export async function post(url, body, timeoutMs = 8000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { method: 'POST', body, signal: ctl.signal, credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-TempLog-Sync': '1' } });
    let data = {};
    try { data = await r.json(); } catch {}
    return { network: true, status: r.status, data };
  } catch {
    return { network: false };
  } finally { clearTimeout(timer); }
}

let syncing = false;
export async function sync() {
  if (syncing) return;
  syncing = true;
  try {
    const q = load();
    const keep = [];
    let stop = false;
    for (const item of q) {
      if (stop || item.error) { keep.push(item); continue; }
      const r = await post(item.url, item.body);
      if (!r.network || r.status >= 500) { keep.push(item); stop = true; continue; }
      if (r.status >= 400) keep.push({ ...item, error: r.data.error || `Rejected (${r.status})` });
    }
    save(keep);
  } finally { syncing = false; render(); }
}

const ES = document.documentElement.lang === 'es';
const L = ES
  ? { waiting: (n) => `📶 ${n} registro${n === 1 ? '' : 's'} guardado${n === 1 ? '' : 's'} en este teléfono, esperando señal.`, retry: 'Intentar ahora', failed: 'No se pudo guardar', dismiss: 'Quitar', nostore: 'Sin señal y este teléfono no puede guardar el registro. Anótalo en papel y regístralo después.' }
  : { waiting: (n) => `📶 ${n} entr${n === 1 ? 'y' : 'ies'} saved on this phone, waiting for signal.`, retry: 'Try now', failed: "Couldn't save", dismiss: 'Dismiss', nostore: "No signal and this phone can't store the entry. Write it down and enter it later." };

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

export function render() {
  const el = document.getElementById('offline-status');
  if (!el) return;
  const q = load();
  const waiting = q.filter((i) => !i.error);
  const failed = q.filter((i) => i.error);
  if (!q.length) { el.innerHTML = ''; el.hidden = true; return; }
  el.hidden = false;
  el.innerHTML = (waiting.length ? `<div class="flash warn">${L.waiting(waiting.length)} <button type="button" class="linkish" data-act="retry">${L.retry}</button></div>` : '')
    + failed.map((i, n) => `<div class="flash fail">${L.failed} “${esc(i.label)}”: ${esc(i.error)} <button type="button" class="linkish" data-act="discard" data-n="${n}">${L.dismiss}</button></div>`).join('');
}

document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-act]');
  if (!b) return;
  if (b.dataset.act === 'retry') sync();
  if (b.dataset.act === 'discard') {
    const q = load(); const failed = q.filter((i) => i.error);
    const drop = failed[Number(b.dataset.n)];
    save(q.filter((i) => i !== drop && !(i.queuedAt === drop?.queuedAt && i.body === drop?.body)));
    render();
  }
});

// Submit offline-capable forms through fetch so a dead connection queues the entry instead of losing it.
function newId() { return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
function hidden(form, name) {
  let el = form.querySelector(`input[name=${name}]`);
  if (!el) { el = document.createElement('input'); el.type = 'hidden'; el.name = name; form.appendChild(el); }
  return el;
}
function kitchenHome() { const m = /^\/k\/[^/]+/.exec(location.pathname); return m ? m[0] : '/'; }
function describe(form) {
  const f = new FormData(form);
  const tasks = f.getAll('task');
  if (tasks.length) return `Cleaning: ${tasks.length} task(s)`;
  const unit = form.querySelector('#unit')?.selectedOptions[0]?.textContent;
  const what = f.get('item') || unit || document.querySelector('h1')?.textContent?.trim() || 'Entry';
  return `${what} ${f.get('temp') || f.get('ppm') || ''}`.trim();
}
for (const form of document.querySelectorAll('form[data-offline]')) {
  const cid = hidden(form, 'client_id');
  if (!cid.value) cid.value = newId();
  hidden(form, 'recorded_at');
  form.addEventListener('submit', async (e) => {
    if (form.dataset.native) return;
    e.preventDefault();
    const btn = form.querySelector('button[type=submit], button:not([type])');
    if (btn) btn.disabled = true;
    form.querySelector('input[name=recorded_at]').value = String(Date.now());
    const body = new URLSearchParams(new FormData(form)).toString();
    const url = form.getAttribute('action') || location.pathname;
    const r = navigator.onLine === false ? { network: false } : await post(url, body);
    if (r.network && r.status < 400 && r.data.ok) { location.href = r.data.redirect; return; }
    if (r.network && r.status < 500) { form.dataset.native = '1'; form.submit(); return; } // show the server's error page
    if (queueEntry(url, body, describe(form))) location.href = kitchenHome();
    else { if (btn) btn.disabled = false; alert(L.nostore); }
  });
}

window.addEventListener('online', sync);
render();
sync();

// Service worker: lets kitchen pages open with no signal once they've been visited.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').then(() => {
    const links = [location.pathname, ...Array.from(document.querySelectorAll('a.tile')).map((a) => a.getAttribute('href'))];
    navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: 'precache', urls: links }));
  }).catch(() => {});
}
