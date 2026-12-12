// Draft COI request / renewal / deficiency emails. Shared by the app and the free tool.
import { DEFAULT_REQUIREMENTS, requiredLines, money, LINE_LABELS } from './compliance.js';

export function requirementLines(reqIn, lang = 'en') {
  const req = { ...DEFAULT_REQUIREMENTS, ...(reqIn || {}) };
  const L = LINE_LABELS[lang] || {};
  const out = [];
  for (const line of requiredLines(req)) {
    const parts = line.limits.filter(([k]) => Number(req[k]) > 0).map(([k, n]) => `${money(req[k])} ${L[k] || n}`);
    out.push(`- ${L[line.key] || line.label}${parts.length ? ': ' + parts.join(', ') : ''}`);
  }
  if (lang === 'es') {
    if (req.require_addl) out.push('- Nuestra empresa como asegurado adicional (additional insured) en la responsabilidad civil general (incluya el endoso)');
    if (req.require_subr) out.push('- Renuncia de subrogación (waiver of subrogation) a nuestro favor en la responsabilidad civil general (incluya el endoso)');
    return out;
  }
  if (req.require_addl) out.push('- Our company named as additional insured on general liability (please include the endorsement)');
  if (req.require_subr) out.push('- Waiver of subrogation in our favor on general liability (please include the endorsement)');
  return out;
}

// Spanish version. Key insurance terms keep the English name in parentheses because the vendor's
// insurance agent fills in an English form. Pending native-speaker review (NEEDS-YOU).
function draftEmailEs(kind, o) {
  const company = o.company || 'nuestra empresa';
  const holder = o.holderName || company;
  const hi = `Hola ${o.contactName || o.vendorName || ''},`.replace(' ,', ',');
  const proj = o.project ? ` en ${o.project}` : '';
  const lease = o.context === 'lease';
  const due = o.dueDate ? ` antes del ${o.dueDate}` : ' antes de su próximo trabajo programado';
  let subject, intro;
  if (kind === 'renewal') {
    subject = `Se necesita un certificado de seguro actualizado${o.vendorName ? ' - ' + o.vendorName : ''}`;
    intro = `Según nuestros registros, el certificado de seguro que tenemos de ${o.vendorName || 'usted'} está vencido o por vencer.${lease ? ' Su contrato de arrendamiento requiere un certificado vigente.' : ''} Por favor pida a su agente de seguros que nos envíe un certificado actualizado${due}.`;
  } else if (kind === 'deficiency') {
    subject = `El certificado de seguro necesita cambios${o.vendorName ? ' - ' + o.vendorName : ''}`;
    intro = `Gracias por enviar su certificado de seguro. Todavía no cumple con los requisitos${lease ? ' de su contrato de arrendamiento' : proj}. Por favor pida a su agente de seguros que envíe un certificado corregido${due}.`;
  } else {
    subject = `Solicitud de certificado de seguro${o.vendorName ? ' - ' + o.vendorName : ''}`;
    intro = lease
      ? `Su contrato de arrendamiento requiere que tengamos un certificado de seguro vigente. Por favor pida a su agente de seguros que nos envíe uno${due}.`
      : `Antes de empezar el trabajo${proj}, necesitamos un certificado de seguro (certificate of insurance) vigente. Por favor pida a su agente de seguros que nos envíe uno${due}.`;
  }
  const lines = [hi, '', intro, ''];
  if (o.issues && o.issues.length) {
    lines.push('Lo que encontramos en el certificado actual:');
    for (const i of o.issues) lines.push(`- ${i}`);
    lines.push('');
  }
  lines.push('Lo que necesitamos:', ...requirementLines(o.req, 'es'), '');
  lines.push(`Titular del certificado (certificate holder):\n${holder}`, '');
  if (o.uploadUrl) lines.push(`Usted o su agente pueden subirlo aquí, sin crear cuenta:\n${o.uploadUrl}`, '', 'O su agente me lo puede enviar por correo electrónico. ¡Gracias!');
  else lines.push('Su agente me lo puede enviar por correo electrónico. ¡Gracias!');
  if (o.sender) lines.push('', o.sender);
  return { subject, body: lines.join('\n') };
}

/**
 * kind: 'request' (no cert on file), 'renewal' (expired/expiring), 'deficiency' (doesn't meet requirements)
 * opts: { lang ('en' | 'es'), uploadUrl, vendorName, contactName, company, holderName, project, dueDate, issues: [msg], req, sender }
 */
export function draftEmail(kind, o) {
  if (o.lang === 'es') return draftEmailEs(kind, o);
  const company = o.company || 'our company';
  const holder = o.holderName || company;
  const hi = `Hi ${o.contactName || o.vendorName || 'there'},`;
  const proj = o.project ? ` for ${o.project}` : '';
  const lease = o.context === 'lease';
  const due = o.dueDate ? ` by ${o.dueDate}` : ' before your next scheduled work';
  const reqs = requirementLines(o.req);
  let subject, intro;
  if (kind === 'renewal') {
    subject = `Updated certificate of insurance needed${o.vendorName ? ' - ' + o.vendorName : ''}`;
    intro = `Our records show the certificate of insurance we have on file for ${o.vendorName || 'you'} has expired or is about to expire.${lease ? ' Your lease requires a current certificate on file.' : ''} Please ask your insurance agent to send us an updated certificate${due}.`;
  } else if (kind === 'deficiency') {
    subject = `Certificate of insurance needs changes${o.vendorName ? ' - ' + o.vendorName : ''}`;
    intro = `Thanks for sending your certificate of insurance. It doesn't yet meet the requirements${lease ? ' in your lease' : proj}. Please ask your insurance agent to send a revised certificate${due}.`;
  } else {
    subject = `Certificate of insurance request${o.vendorName ? ' - ' + o.vendorName : ''}`;
    intro = lease
      ? `Your lease requires a current certificate of insurance on file with us. Please ask your insurance agent to send one${due}.`
      : `Before work starts${proj}, we need a current certificate of insurance on file. Please ask your insurance agent to send one${due}.`;
  }
  const lines = [hi, '', intro, ''];
  if (o.issues && o.issues.length) {
    lines.push('What we found on the current certificate:');
    for (const i of o.issues) lines.push(`- ${i}`);
    lines.push('');
  }
  lines.push('What we need:');
  lines.push(...reqs);
  lines.push('');
  lines.push(`Certificate holder:\n${holder}`);
  lines.push('');
  if (o.uploadUrl) lines.push(`You or your agent can upload it here, no account needed:\n${o.uploadUrl}`, '', 'Or your agent can email it straight to me. Thank you!');
  else lines.push('Your agent can email it straight to me. Thank you!');
  if (o.sender) lines.push('', o.sender);
  const body = lines.join('\n');
  return { subject, body };
}

export function mailtoLink(to, { subject, body }) {
  return `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
