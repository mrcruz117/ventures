import { requirementLines } from '/js/letters.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const token = location.pathname.split('/').pop();
let info;
try {
  const res = await fetch('/api/upload/' + encodeURIComponent(token));
  info = await res.json();
  if (!res.ok) throw new Error(info.error);
  $('#intro').innerHTML = `<strong>${esc(info.company)}</strong> needs a current certificate of insurance for <strong>${esc(info.vendor)}</strong>. Upload the PDF from your insurance agent here.`;
  $('#reqs').innerHTML = requirementLines(info.requirements).map(l => `<li>${esc(l.replace(/^- /, ''))}</li>`).join('') + `<li>Certificate holder: ${esc(info.company)}</li>`;
  $('#content').classList.remove('hidden');
} catch (e) { $('#err').textContent = e.message || 'This link is not valid.'; $('#err').classList.remove('hidden'); }
$('#loading').classList.add('hidden');

async function upload(file) {
  $('#msg').textContent = 'Uploading…';
  try {
    const res = await fetch('/api/upload/' + encodeURIComponent(token), { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Filename': file.name }, body: file });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error);
    let html = `<span class="pill s-ok">Received</span> Thanks, ${esc(info.company)} has your certificate.`;
    if (d.status === 'unreadable') html += ' They will review it by hand.';
    else if (d.issues.length) html += `<br><br>From what we could read, it may not meet every requirement yet. They will confirm, but you can save time by asking your agent about:<ul class="issues">${d.issues.map(i => `<li class="deficient">${esc(i.replace("; you require", "; required:").replace("does not show you as", "does not show " + info.company + " as"))}</li>`).join('')}</ul>`;
    else html += ' From what we could read, it looks complete.';
    $('#msg').innerHTML = html;
  } catch (e) { $('#msg').textContent = e.message || 'Upload failed.'; }
}
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); });
$('#file').onchange = () => { if ($('#file').files[0]) upload($('#file').files[0]); };

$('#docFile').onchange = async () => {
  const f = $('#docFile').files[0]; $('#docFile').value = '';
  if (!f) return;
  $('#docMsg').textContent = 'Uploading…';
  try {
    const res = await fetch(`/api/upload/${encodeURIComponent(token)}/docs?kind=${$('#docKind').value}`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Filename': f.name }, body: f });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error);
    $('#docMsg').innerHTML = `<span class="pill s-ok">Received</span> ${esc(f.name)}. You can add another.`;
  } catch (e) { $('#docMsg').textContent = e.message || 'Upload failed.'; }
};
