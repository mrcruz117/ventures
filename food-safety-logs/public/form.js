// Live pass/fail preview on log forms. Uses the same rules module as the server.
import { evaluate, toF } from '/rules.js';
import { post, queueEntry } from '/offline.js';

const form = document.getElementById('logform');
if (form) {
  const type = form.dataset.type;
  const units = form.dataset.units === 'C' ? 'C' : 'F';
  let limits = {};
  try { limits = JSON.parse(form.dataset.limits || '{}'); } catch {}
  const verdict = document.getElementById('verdict');
  const ca = document.getElementById('ca');
  const caSelect = document.getElementById('ca_select');
  const quat = document.getElementById('quatlabel');
  const unit = document.getElementById('unit');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const label = { ok: 'OK', warn: 'CHECK', fail: 'OUT OF RANGE' };

  function update() {
    const f = Object.fromEntries(new FormData(form));
    if (quat) quat.classList.toggle('hidden', f.chemical !== 'quat');
    let t = type;
    if (type === 'equipment') t = unit?.selectedOptions[0]?.dataset.kind || 'cooler';
    const hasValue = type === 'sanitizer' ? f.ppm !== '' : f.temp !== '';
    if (!hasValue) { verdict.classList.add('hidden'); return; }
    let r;
    try { r = evaluate(t, { ...f, temp: toF(f.temp, units), waterTemp: toF(f.waterTemp, units), roast: f.roast === '1', intact: f.intact === '1' }, limits); } catch { verdict.classList.add('hidden'); return; }
    verdict.className = `verdict ${r.status}`;
    verdict.innerHTML = `<span class="badge ${r.status}">${label[r.status]}</span> ${esc(r.message)}<small>Limit: ${esc(r.limit)} · ${esc(r.cite)}</small>`;
    const bad = r.status !== 'ok';
    ca.classList.toggle('hidden', !bad);
    caSelect.required = r.status === 'fail';
  }
  // Submit through fetch so a dead connection queues the entry instead of losing it.
  const cid = form.querySelector('input[name=client_id]');
  if (cid && !cid.value) cid.value = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  form.addEventListener('submit', async (e) => {
    if (form.dataset.native) return;
    e.preventDefault();
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    form.querySelector('input[name=recorded_at]').value = String(Date.now());
    const body = new URLSearchParams(new FormData(form)).toString();
    const f = Object.fromEntries(new FormData(form));
    const label = `${f.item || unit?.selectedOptions[0]?.textContent || type} ${f.temp || f.ppm || ''}`.trim();
    const r = navigator.onLine === false ? { network: false } : await post(location.pathname, body);
    if (r.network && r.status < 400 && r.data.ok) { location.href = r.data.redirect; return; }
    if (r.network && r.status < 500) { form.dataset.native = '1'; form.submit(); return; } // show server's error page
    if (queueEntry(location.pathname, body, label)) {
      location.href = location.pathname.replace(/\/log\/\w+$/, '');
    } else { btn.disabled = false; alert('No signal and this phone can\'t store the entry. Write it down and enter it later.'); }
  });
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
}
