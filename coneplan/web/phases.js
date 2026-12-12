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
    const p = { walkwayInRoad: false, minorStreet: false, pilotCar: false, night: false, label: '' };
    for (const f of PHASE_FIELDS) {
      if (!q.has(f)) continue;
      const v = q.get(f);
      p[f] = ['walkwayInRoad', 'minorStreet', 'pilotCar', 'night'].includes(f) ? v === '1' : v;
    }
    return p;
  });
}

const CLOSE_WORD = { lane: 'travel lane closed', shoulder: 'shoulder work', sidewalk: 'sidewalk closed' };
const ROAD_WORD = { 'two-lane': 'two-lane road', multilane: 'multilane road' };
const DETOUR_WORD = { 'other-side': 'pedestrians sent across the street', walkway: 'temporary walkway past the work' };

export function phaseChanges(a, b) {
  const out = [];
  const diff = (f) => a[f] !== b[f];
  if (diff('closure')) out.push(`${CLOSE_WORD[b.closure] || b.closure} instead of ${CLOSE_WORD[a.closure] || a.closure}`);
  if (diff('road') && b.closure !== 'sidewalk') out.push(`${ROAD_WORD[b.road] || b.road} instead of ${ROAD_WORD[a.road] || a.road}`);
  const sided = (x) => !(x.road === 'two-lane' && x.closure === 'lane');
  if (diff('side') && sided(a) && sided(b)) out.push(`${b.side} side instead of ${a.side}`);
  if (diff('speed')) out.push(`${b.speed} mph instead of ${a.speed} mph`);
  if (diff('workLength')) out.push(`work area ${b.workLength} ft instead of ${a.workLength} ft`);
  if (diff('laneWidth') && b.closure !== 'sidewalk') out.push(`${b.laneWidth} ft lanes instead of ${a.laneWidth} ft`);
  if (diff('shoulderWidth') && b.closure === 'shoulder' && a.closure === 'shoulder') out.push(`${b.shoulderWidth} ft shoulder instead of ${a.shoulderWidth} ft`);
  if (diff('encroach')) out.push(b.encroach ? `${b.encroach} ft into the lane` : 'no longer into the lane');
  if (diff('detour') && b.closure === 'sidewalk' && a.closure === 'sidewalk') out.push(DETOUR_WORD[b.detour] || b.detour);
  if (diff('pilotCar')) out.push(b.pilotCar ? 'pilot car added' : 'no pilot car');
  if (diff('minorStreet')) out.push(b.minorStreet ? 'minor street layout' : 'standard lane closure layout');
  if (diff('night')) out.push(b.night ? 'night work' : 'daytime work');
  return out;
}
