import { draftEmail, mailtoLink } from '/js/letters.js';
const $ = s => document.querySelector(s);
let edited = false;
function gen() {
  if (edited) return;
  const r = {};
  for (const k of ['gl_occ', 'gl_agg', 'auto_csl', 'umb_occ', 'wc_el']) r[k] = Number($('#r_' + k).value) || 0;
  r.require_addl = $('#r_require_addl').checked; r.require_subr = $('#r_require_subr').checked;
  const due = $('#due').value ? new Date($('#due').value + 'T12:00').toLocaleDateString('en-US') : '';
  const kind = $('#kind').value;
  const d = draftEmail(kind, { lang: $('#lang').value, vendorName: $('#vendor').value.trim(), contactName: $('#contact').value.trim(), company: $('#company').value.trim(), holderName: $('#company').value.trim() || '[Your company name and address]', project: $('#project').value.trim(), dueDate: due, sender: $('#sender').value.trim(), req: r, issues: kind === 'request' ? [] : $('#issues').value.split('\n').map(s => s.trim()).filter(Boolean) });
  $('#subject').value = d.subject; $('#body').value = d.body; sync();
}
function sync() { $('#mailto').href = mailtoLink('', { subject: $('#subject').value, body: $('#body').value }); }
document.querySelectorAll('section.card:first-child input, section.card:first-child select, section.card:first-child textarea').forEach(el => el.addEventListener('input', () => { edited = false; gen(); }));
$('#subject').oninput = $('#body').oninput = () => { edited = true; sync(); };
$('#copy').onclick = () => navigator.clipboard.writeText(`Subject: ${$('#subject').value}\n\n${$('#body').value}`).then(() => { $('#copy').textContent = 'Copied'; setTimeout(() => $('#copy').textContent = 'Copy email', 1500); });
gen();
