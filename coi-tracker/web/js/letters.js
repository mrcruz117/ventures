// Draft COI request / renewal / deficiency emails. Shared by the app and the free tool.
import { DEFAULT_REQUIREMENTS, requiredLines, money } from './compliance.js';

export function requirementLines(reqIn) {
  const req = { ...DEFAULT_REQUIREMENTS, ...(reqIn || {}) };
  const out = [];
  for (const line of requiredLines(req)) {
    const parts = line.limits.filter(([k]) => Number(req[k]) > 0).map(([k, n]) => `${money(req[k])} ${n}`);
    out.push(`- ${line.label}${parts.length ? ': ' + parts.join(', ') : ''}`);
  }
  if (req.require_addl) out.push('- Our company named as additional insured on general liability (please include the endorsement)');
  if (req.require_subr) out.push('- Waiver of subrogation in our favor on general liability (please include the endorsement)');
  return out;
}

/**
 * kind: 'request' (no cert on file), 'renewal' (expired/expiring), 'deficiency' (doesn't meet requirements)
 * opts: { uploadUrl, vendorName, contactName, company, holderName, project, dueDate, issues: [msg], req, sender }
 */
export function draftEmail(kind, o) {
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
