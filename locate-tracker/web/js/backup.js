import { sanitizeTicket } from './share.js';

// Merge a backup file into this device's tickets (by id; the backup wins for matching ids).
// Backup files are untrusted: each ticket goes through the same whitelist as share links, so a
// malformed one is skipped instead of being saved and crashing the list on every load.
export function mergeBackup(current, text) {
  let data;
  try { data = JSON.parse(text); } catch { return { list: current, added: 0, error: 'Not a backup file.' }; }
  const tickets = Array.isArray(data?.tickets) ? data.tickets : null;
  if (!tickets) return { list: current, added: 0, error: 'Not a backup file.' };
  const byId = new Map(current.map((t) => [t.id, t]));
  let added = 0;
  let skipped = 0;
  for (const raw of tickets) {
    const t = raw && typeof raw.id === 'string' && raw.id.length <= 64 ? sanitizeTicket(raw) : null;
    if (!t) { skipped++; continue; }
    t.id = raw.id;
    if (raw.archived === 'done' || raw.archived === 'renewed') t.archived = raw.archived;
    if (typeof raw.renewOf === 'string') t.renewOf = raw.renewOf.slice(0, 40);
    if (!byId.has(t.id)) added++;
    byId.set(t.id, t);
  }
  return { list: [...byId.values()], added, skipped };
}
