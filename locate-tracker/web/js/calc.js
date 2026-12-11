// Per-state calculator widget on the SEO pages.
import { STATES } from './states.js';
import { computeDeadlines } from './engine.js';
import { fmtDate, fmtDateTime } from './dates.js';
import { nowIn } from './app.js';

const root = document.getElementById('calc');
if (root) {
  const st = STATES[root.dataset.state];
  const input = root.querySelector('input');
  const out = root.querySelector('output');
  input.value = nowIn(st.tz).slice(0, 16);
  const show = () => {
    if (!input.value) { out.innerHTML = ''; return; }
    const r = computeDeadlines(st.code, input.value);
    const fdt = (d) => (d.getUTCHours() || d.getUTCMinutes() ? fmtDateTime(d) : fmtDate(d));
    out.innerHTML = `
      <div class="dates">
        <div><b>Earliest dig start</b>${r.start ? fdt(r.start) : 'Not verified yet'}</div>
        <div><b>Renew by</b>${r.renewBy ? fmtDate(r.renewBy) : 'Use date on ticket'}</div>
        <div><b>Last valid day</b>${r.lastValidDay ? fmtDate(r.lastValidDay) : 'Use date on ticket'}</div>
      </div>
      <p class="note">Estimate from the rules below, read on the cautious side. The dates printed on your ticket control. You still need every utility's positive response before digging.</p>`;
  };
  input.addEventListener('input', show);
  show();
}
