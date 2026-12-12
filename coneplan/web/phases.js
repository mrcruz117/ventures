export const PHASE_FIELDS = ['setting', 'speed', 'road', 'closure', 'detour', 'walkwayInRoad', 'minorStreet', 'pilotCar', 'encroach', 'side', 'laneWidth', 'shoulderWidth', 'workLength', 'night', 'label'];
export const SHARED_FIELDS = ['state', 'company', 'location', 'dates', 'permit', 'phone'];
export const MAX_PHASES = 4;

export function inputFrom(raw) {
  const twoLaneLane = raw.road === 'two-lane' && raw.closure === 'lane';
  return {
    state: raw.state || '',
    setting: raw.setting,
    speed: Number(raw.speed),
    road: raw.road,
    closure: raw.closure,
    detour: raw.detour,
    walkwayInRoad: Boolean(raw.walkwayInRoad),
    minorStreet: twoLaneLane && Boolean(raw.minorStreet),
    pilotCar: twoLaneLane && !raw.minorStreet && Boolean(raw.pilotCar),
    encroach: raw.road === 'two-lane' && raw.closure === 'shoulder' ? Number(raw.encroach) || 0 : 0,
    side: raw.side,
    laneWidth: Number(raw.laneWidth),
    shoulderWidth: Number(raw.shoulderWidth),
    workLength: Number(raw.workLength),
    night: Boolean(raw.night),
    label: String(raw.label || '').slice(0, 40),
    spanish: Boolean(raw.spanish),
    company: raw.company || '',
    location: raw.location || '',
    dates: raw.dates || '',
    permit: raw.permit || '',
    phone: raw.phone || '',
  };
}

export function planKey(i) {
  const base = [i.speed, i.setting, i.road, i.closure, i.side, i.laneWidth, i.shoulderWidth, i.workLength, i.night ? 'n' : 'd'];
  if (i.closure === 'sidewalk') base.push(i.detour, i.walkwayInRoad ? 'r' : 's');
  if (i.closure === 'shoulder' && i.encroach) base.push(`e${i.encroach}`);
  if (i.closure === 'lane' && i.minorStreet) base.push('m');
  if (i.pilotCar) base.push('p');
  return base.join('-');
}

export const combinedKey = (inputs) => inputs.map(planKey).join('~');

export function encodePhases(phases) {
  return phases.map((p) => {
    const q = new URLSearchParams();
    for (const f of PHASE_FIELDS) {
      const v = p[f];
      if (v === '' || v === false || v === undefined) continue;
      q.set(f, v === true ? '1' : String(v));
    }
    return q.toString();
  }).join('|');
}

export function decodePhases(s) {
  if (!s) return [];
  return s.split('|').slice(0, MAX_PHASES).map((part) => {
    const q = new URLSearchParams(part);
    const p = {};
    for (const f of PHASE_FIELDS) {
      if (!q.has(f)) continue;
      const v = q.get(f);
      p[f] = ['walkwayInRoad', 'minorStreet', 'pilotCar', 'night'].includes(f) ? v === '1' : v;
    }
    return p;
  });
}
