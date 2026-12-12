import { requirementLines } from '/js/letters.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const token = location.pathname.split('/').pop();

// Spanish pending native-speaker review (NEEDS-YOU). Insurance terms keep the English name where an
// agent would look for it on the form.
const T = {
  en: {
    title: 'Upload your certificate of insurance', needs: 'What the certificate needs to show',
    choose: 'Choose the certificate PDF', chooseHint: 'or drop it here. Insurance agents can use this link too.',
    endTitle: 'Also have endorsements? Upload them here', endHint: 'If your agent sent the additional insured or waiver of subrogation endorsement, upload it too. It saves a round of emails.',
    docType: 'Document type', kAi: 'Additional insured endorsement', kWos: 'Waiver of subrogation endorsement', kPnc: 'Primary & non-contributory endorsement', kOther: 'Other insurance document',
    chooseEnd: 'Choose the endorsement PDF', footer: 'Uploads go only to the company that sent you this link.', powered: 'Powered by',
    company: 'The company that sent you this link',
    intro: (c, v) => `<strong>${c}</strong> needs a current certificate of insurance for <strong>${v}</strong>. Upload the PDF from your insurance agent here.`,
    introLease: (c, v) => `<strong>${c}</strong> needs a current certificate of insurance for <strong>${v}</strong>, as your lease requires. Upload the PDF from your insurance agent here.`,
    holder: 'Certificate holder', uploading: 'Uploading…', received: 'Received',
    thanks: c => `Thanks, ${c} has your certificate and will review it.`, byHand: ' They will read it by hand.',
    maybeShort: 'From what we could read, it may not meet every requirement yet. They will confirm, but you can save time by asking your agent about:',
    complete: ' From what we could read, it looks complete.', addAnother: 'You can add another.', failed: 'Upload failed.', invalid: 'This link is not valid.',
  },
  es: {
    title: 'Suba su certificado de seguro', needs: 'Lo que debe mostrar el certificado',
    choose: 'Elija el PDF del certificado', chooseHint: 'o arrástrelo aquí. Su agente de seguros también puede usar este enlace.',
    endTitle: '¿Tiene también los endosos? Súbalos aquí', endHint: 'Si su agente le envió el endoso de asegurado adicional (additional insured) o de renuncia de subrogación (waiver of subrogation), súbalo también. Así se ahorra otro correo.',
    docType: 'Tipo de documento', kAi: 'Endoso de asegurado adicional (additional insured)', kWos: 'Endoso de renuncia de subrogación (waiver of subrogation)', kPnc: 'Endoso primario y no contributivo (primary & non-contributory)', kOther: 'Otro documento de seguro',
    chooseEnd: 'Elija el PDF del endoso', footer: 'Los archivos solo llegan a la empresa que le envió este enlace.', powered: 'Funciona con',
    company: 'La empresa que le envió este enlace',
    intro: (c, v) => `<strong>${c}</strong> necesita un certificado de seguro vigente de <strong>${v}</strong>. Suba aquí el PDF que le dio su agente de seguros.`,
    introLease: (c, v) => `<strong>${c}</strong> necesita un certificado de seguro vigente de <strong>${v}</strong>, como lo requiere su contrato de arrendamiento. Suba aquí el PDF que le dio su agente de seguros.`,
    holder: 'Titular del certificado (certificate holder)', uploading: 'Subiendo…', received: 'Recibido',
    thanks: c => `Gracias, ${c} ya tiene su certificado y lo va a revisar.`, byHand: ' Lo leerán a mano.',
    maybeShort: 'Por lo que pudimos leer, puede que todavía no cumpla con todos los requisitos. Ellos lo confirmarán, pero puede ahorrar tiempo preguntando a su agente sobre:',
    complete: ' Por lo que pudimos leer, parece completo.', addAnother: 'Puede subir otro.', failed: 'No se pudo subir el archivo.', invalid: 'Este enlace no es válido.',
  },
};
let info, lang = 'en';
const t = k => T[lang][k];
const company = () => info?.company || t('company');

function render() {
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('#guideLink').classList.toggle('hidden', lang !== 'es');
  if (!info) return;
  $('#intro').innerHTML = (info.lease ? t('introLease') : t('intro'))(esc(company()), esc(info.vendor));
  $('#reqs').innerHTML = requirementLines(info.requirements, lang).map(l => `<li>${esc(l.replace(/^- /, ''))}</li>`).join('') + `<li>${esc(t('holder'))}: ${esc(company())}</li>`;
}
document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { lang = b.dataset.lang; render(); $('#msg').textContent = ''; });

try {
  const res = await fetch('/api/upload/' + encodeURIComponent(token));
  info = await res.json();
  if (!res.ok) throw new Error(info.error);
  lang = new URLSearchParams(location.search).get('lang') === 'es' || info.lang === 'es' ? 'es' : 'en';
  render();
  $('#content').classList.remove('hidden');
  $('#langSwitch').classList.remove('hidden');
} catch (e) { info = null; $('#err').textContent = e.message || t('invalid'); $('#err').classList.remove('hidden'); }
$('#loading').classList.add('hidden');

async function upload(file) {
  $('#msg').textContent = t('uploading');
  try {
    const res = await fetch(`/api/upload/${encodeURIComponent(token)}?lang=${lang}`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Filename': file.name }, body: file });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error);
    let html = `<span class="pill s-ok">${esc(t('received'))}</span> ${esc(t('thanks')(company()))}`;
    if (d.status === 'unreadable') html += esc(t('byHand'));
    else if (d.issues.length) html += `<br><br>${esc(t('maybeShort'))}<ul class="issues">${d.issues.map(i => `<li class="deficient">${esc(i.replace('; you require', '; required:').replace('does not show you as', 'does not show ' + company() + ' as').replace('no nos muestra', 'no muestra a ' + company()))}</li>`).join('')}</ul>`;
    else html += esc(t('complete'));
    $('#msg').innerHTML = html;
  } catch (e) { $('#msg').textContent = e.message || t('failed'); }
}
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]); });
$('#file').onchange = () => { if ($('#file').files[0]) upload($('#file').files[0]); };

$('#docFile').onchange = async () => {
  const f = $('#docFile').files[0]; $('#docFile').value = '';
  if (!f) return;
  $('#docMsg').textContent = t('uploading');
  try {
    const res = await fetch(`/api/upload/${encodeURIComponent(token)}/docs?kind=${$('#docKind').value}`, { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Filename': f.name }, body: f });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error);
    $('#docMsg').innerHTML = `<span class="pill s-ok">${esc(t('received'))}</span> ${esc(f.name)}. ${esc(t('addAnother'))}`;
  } catch (e) { $('#docMsg').textContent = e.message || t('failed'); }
};
