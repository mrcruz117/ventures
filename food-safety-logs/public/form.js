// Live pass/fail preview on log forms. Uses the same rules module as the server.
import { evaluate, toF } from '/rules.js';
import '/offline.js';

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
  const es = form.dataset.lang === 'es';
  const label = es ? { ok: 'OK', warn: 'REVISAR', fail: 'FUERA DE RANGO' } : { ok: 'OK', warn: 'CHECK', fail: 'OUT OF RANGE' };
  const generic = { ok: 'Cumple el límite', warn: 'Revisa esta lectura', fail: 'No cumple el límite' };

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
    verdict.innerHTML = `<span class="badge ${r.status}">${label[r.status]}</span> ${esc(es ? generic[r.status] : r.message)}<small>${es ? 'Límite' : 'Limit'}: ${esc(r.limit)} · ${esc(r.cite)}</small>`;
    const bad = r.status !== 'ok';
    ca.classList.toggle('hidden', !bad);
    caSelect.required = r.status === 'fail';
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
}
