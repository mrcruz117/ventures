// Calendar export: one .ics file with all-day events and alarms for each ticket's key dates.
// Works with phone calendars (iPhone, Google, Outlook), so reminders need no server.
import { addDays, ymd } from './dates.js';

const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n|\r/g, '\\n');
const dval = (dt) => ymd(dt).replace(/-/g, '');

function fold(line) {
  const out = [];
  while (line.length > 74) { out.push(line.slice(0, 74)); line = ' ' + line.slice(74); }
  out.push(line);
  return out.join('\r\n');
}

function event({ uid, date, summary, description, alarmDaysBefore = [] }, stamp) {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dval(date)}`,
    `DTEND;VALUE=DATE:${dval(addDays(date, 1))}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(description)}`,
  ];
  for (const n of alarmDaysBefore) {
    // Alarm at 7am on the day n days before (all-day events start at midnight).
    const trigger = n === 0 ? 'PT7H' : `-P${n - 1}DT17H`;
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(summary)}`, `TRIGGER:${trigger}`, 'END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines.map(fold).join('\r\n');
}

// items: [{ ticket, status }] where status comes from engine.ticketStatus
export function buildIcs(items, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const events = [];
  for (const { ticket, status } of items) {
    const label = `${ticket.ticketNumber || 'ticket'}${ticket.job ? ' - ' + ticket.job : ''}`;
    const where = ticket.address ? `\n${ticket.address}` : '';
    if (status.start) {
      events.push(event({
        uid: `start-${ticket.id}@locate-tracker`, date: status.start,
        summary: `811 dig start: ${label}`,
        description: `Earliest start (${status.startSource === 'ticket' ? 'from ticket' : 'estimate - check your ticket'}). Confirm all positive responses before digging.${where}`,
        alarmDaysBefore: [0],
      }, stamp));
    }
    if (status.startBy && !ticket.workStarted) {
      events.push(event({
        uid: `startby-${ticket.id}@locate-tracker`, date: status.startBy,
        summary: `811 start digging by: ${label}`,
        description: `Last day to start digging on this ticket (estimate - check your ticket). If you can't start by then, notify 811 again.${where}`,
        alarmDaysBefore: [2, 0],
      }, stamp));
    }
    if (status.renewBy) {
      events.push(event({
        uid: `renew-${ticket.id}@locate-tracker`, date: status.renewBy,
        summary: `811 renew: ${label}`,
        description: `Renew/update this ticket if work continues.${where}`,
        alarmDaysBefore: [2, 0],
      }, stamp));
    }
    if (status.lastValidDay) {
      events.push(event({
        uid: `expire-${ticket.id}@locate-tracker`, date: status.lastValidDay,
        summary: `811 ticket last day: ${label}`,
        description: `Last day this ticket is valid (${status.expirySource === 'ticket' ? 'from ticket' : 'estimate - check your ticket'}). Do not dig after this without a new ticket.${where}`,
        alarmDaysBefore: [1, 0],
      }, stamp));
    }
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Locate Tracker//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}
