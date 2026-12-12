// Spanish for the job-site view (the screen the crew uses). Rule texts stay in English: they quote
// or summarize legal sources, and a translation we can't verify would add risk.
import { dow } from './dates.js';

const ES = {
  'All tickets': 'Todos los tickets',
  'Dig from': 'Excavar desde',
  'Renew by': 'Renovar antes de',
  'Last valid day': 'Último día válido',
  'Start digging by': 'Empezar a excavar antes de',
  Expires: 'Vence',
  'No fixed expiry': 'Sin vencimiento fijo',
  'Enter from ticket': 'Ver en el ticket',
  'estimate - check your ticket': 'estimado - revise su ticket',
  'from ticket': 'del ticket',
  'Call 811': 'Llamar al 811',
  'Share with crew': 'Compartir con el equipo',
  'Renew (new ticket)': 'Renovar (ticket nuevo)',
  'Job done': 'Trabajo terminado',
  'Print for the truck': 'Imprimir para la camioneta',
  'Utility responses': 'Respuestas de las compañías',
  'No utilities listed.': 'No hay compañías en la lista.',
  Pending: 'Pendiente',
  Marked: 'Marcado',
  Clear: 'Despejado',
  Problem: 'Problema',
  reminders: 'recordatorios',
  'Tolerance zone': 'Zona de tolerancia',
  'Positive response': 'Respuesta positiva',
  Renewal: 'Renovación',
  'Rule text in English, from the source:': 'Texto de la regla en inglés, de la fuente:',
  'Full rules and sources': 'Reglas completas y fuentes',
  'Not legal advice. Your ticket and your one-call center are the authority.': 'No es asesoría legal. Su ticket y su centro 811 son la autoridad.',
  'Photos of the marks': 'Fotos de las marcas',
  'Snap the paint and flags before you dig. Photos stay on this phone.': 'Tome fotos de la pintura y las banderas antes de excavar. Las fotos se quedan en este teléfono.',
  '+ Add photo': '+ Agregar foto',
  'Notes': 'Notas',
  site: 'sitio',
  map: 'mapa',
  'No photos yet.': 'Todavía no hay fotos.',
  'Shared ticket, as of when the link was sent. Changes here are not saved.': 'Ticket compartido, tal como estaba cuando se envió el enlace. Los cambios aquí no se guardan.',
  'Save to my tickets': 'Guardar en mis tickets',
  'Your tickets': 'Sus tickets',
  '+ Add ticket': '+ Agregar ticket',
  'Calendar reminders': 'Recordatorios en el calendario',
  Ticket: 'Ticket',
  'utilities responded': 'compañías respondieron',
  'No utilities listed yet': 'Todavía no hay compañías en la lista',
  'Job-site view': 'Vista de obra',
  Edit: 'Editar',
  Today: 'Hoy',
  'OK to dig': 'se puede excavar',
  'not yet (waiting or responses pending)': 'todavía no (en espera o faltan respuestas)',
  'renew or start this week': 'renovar o empezar esta semana',
  'expired - do not dig': 'vencidos - no excave',
  OK: 'SÍ',
  STOP: 'ALTO',
};

const STATUS_ES = {
  expired: 'Vencido - no excave',
  startwindow: 'Pasó el plazo para empezar - avise al 811 otra vez',
  unknown: 'Ingrese la fecha de inicio de su ticket',
  waiting: 'Periodo de espera - no excave todavía',
  conflict: 'Problema con una respuesta - llame a la compañía',
  check: 'Revise las respuestas antes de excavar',
  noexpiry: 'Listo - ingrese el vencimiento de su ticket',
  renew: 'Renueve ahora',
  clear: 'Todo listo para excavar',
};

export function getLang() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'es' || q === 'en') return q;
    return localStorage.getItem('lt.lang') === 'es' ? 'es' : 'en';
  } catch { return 'en'; }
}
export function setLang(l) { try { localStorage.setItem('lt.lang', l); } catch { /* ignore */ } }

export function translator(lang) {
  return (s) => (lang === 'es' && ES[s]) || s;
}

export function statusText(s, lang) {
  if (lang !== 'es') return s.label;
  if (s.code === 'pending') return s.pending === 1 ? '1 respuesta pendiente' : `${s.pending} respuestas pendientes`;
  return STATUS_ES[s.code] || s.label;
}

const D_ES = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const M_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function fmtDateEs(dt) {
  return `${D_ES[dow(dt)]} ${dt.getUTCDate()} ${M_ES[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}
export function fmtDateTimeEs(dt) {
  const h = String(dt.getUTCHours()).padStart(2, '0');
  const m = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${fmtDateEs(dt)}, ${h}:${m}`;
}
