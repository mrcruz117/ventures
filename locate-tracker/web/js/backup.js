import { STATES } from './states.js';

// Merge a backup file into this device's tickets (by id; the backup wins for matching ids).
export function mergeBackup(current, text) {
  let data;
  try { data = JSON.parse(text); } catch { return { list: current, added: 0, error: 'Not a backup file.' }; }
  const tickets = Array.isArray(data?.tickets) ? data.tickets : null;
  if (!tickets) return { list: current, added: 0, error: 'Not a backup file.' };
  const byId = new Map(current.map((t) => [t.id, t]));
  let added = 0;
  for (const t of tickets) {
    if (!t || typeof t.id !== 'string' || !Object.hasOwn(STATES, t.state) || !t.notifiedAt) continue;
    if (!byId.has(t.id)) added++;
    byId.set(t.id, t);
  }
  return { list: [...byId.values()], added };
}
