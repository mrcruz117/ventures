// Every temperature and concentration limit used by the app lives here, with its source.
// Source: FDA Food Code 2022 (U.S. Public Health Service / FDA), unless noted.
// States and localities adopt different editions and amendments, so every limit is shown
// to users with "check your local health department".

export const EDITION = 'FDA Food Code 2022';
// FDA published a 2026 edition on 2026-09-17. Our values were verified against state adoptions of the
// 2022 text; FDA's summary of 2026 changes lists no changes to these limits, but we have not yet read the
// 2026 text itself (see CITATIONS.md). Keep citing 2022 until that check is done.
export const EDITION_NOTE = 'FDA published a 2026 edition of the Food Code in September 2026. Its summary of changes does not change the temperature limits shown here; many states still enforce the 2017 or 2022 edition.';
export const LOCAL_NOTE = 'Check your local health department: your state or county may use a different edition or stricter limits.';

export const fToC = (f) => Math.round(((f - 32) * 5) / 9 * 10) / 10;
export const fmtF = (f) => `${f}°F (${Math.round(fToC(f))}°C)`;
// Display a stored °F value in the location's units ('F' or 'C').
export const showT = (f, u = 'F') => (f == null || f === '' ? '' : u === 'C' ? `${fToC(Number(f))}°C` : `${Math.round(Number(f) * 10) / 10}°F`);
// Strict number parsing for user input: plain decimals only ("38", "-5", "38.5", and "38,5" from phones
// set to Spanish). Blank, whitespace, hex, exponents and anything else → NaN. Never Number('') = 0.
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  const s = String(v ?? '').trim().replace(/^(-?\d+),(\d+)$/, '$1.$2');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
// Convert a user-entered value in units u to °F (stored canonical). Not rounded, so a reading can't round
// into a pass. Invalid or blank input returns NaN.
export const toF = (v, u = 'F') => {
  const n = parseNum(v);
  if (!Number.isFinite(n)) return NaN;
  return u === 'C' ? (n * 9) / 5 + 32 : n;
};

// Cooking: minimum internal temperatures (3-401.11, 3-401.12, 3-401.13)
export const COOK_CATEGORIES = {
  poultry: {
    label: 'Poultry, stuffed foods, stuffing, wild game',
    min: 165, hold: '<1 second',
    cite: '3-401.11(A)(3)',
  },
  ground: {
    label: 'Ground meat/fish, injected or mechanically tenderized meat, eggs held for later',
    min: 155, hold: '17 seconds',
    cite: '3-401.11(A)(2)',
  },
  whole: {
    label: 'Whole-muscle meat, pork, fish, eggs for immediate service',
    min: 145, hold: '15 seconds',
    cite: '3-401.11(A)(1)',
  },
  microwave: {
    label: 'Raw animal food cooked in a microwave',
    min: 165, hold: 'then stand covered 2 minutes',
    cite: '3-401.12',
  },
  plant: {
    label: 'Fruits and vegetables cooked for hot holding',
    min: 135, hold: '',
    cite: '3-401.13',
  },
};

export const REHEAT_CATEGORIES = {
  leftovers: {
    label: 'Food cooked and cooled on site, reheated for hot holding',
    min: 165, hold: '15 seconds, within 2 hours',
    cite: '3-403.11(A), (D)',
  },
  commercial: {
    label: 'Commercially processed ready-to-eat food from a sealed package',
    min: 135, hold: '',
    cite: '3-403.11(C)',
  },
};

// Receiving (3-202.11). `max` = must be at or below; `min` = at or above.
export const RECEIVING_CATEGORIES = {
  cold: { label: 'Refrigerated TCS food (meat, dairy, cut produce…)', max: 41, cite: '3-202.11(A)' },
  milk_shellfish: { label: 'Milk, shellstock or shucked shellfish (temperature set by law)', max: 45, cite: '3-202.11(B)' },
  eggs: { label: 'Raw shell eggs (truck/air temperature)', max: 45, cite: '3-202.11(C)' },
  hot: { label: 'Cooked food delivered hot', min: 135, cite: '3-202.11(D)' },
  frozen: { label: 'Frozen food', max: 32, cite: '3-202.11(E)' },
};

export const HOT_HOLD_MIN = 135; // 3-501.16(A)(1)
export const HOT_HOLD_ROAST_MIN = 130; // 3-501.16(A)(1), roasts cooked per 3-401.11(B)
export const COLD_HOLD_MAX = 41; // 3-501.16(A)(2)
export const FREEZER_ADVISORY_MAX = 0; // USDA FSIS guidance; Food Code 3-501.11 says "maintained frozen"

export const COOLING = {
  startMin: 135,
  stage1Max: 70, stage1Hours: 2, // 3-501.14(A)(1)
  stage2Max: 41, totalHours: 6, // 3-501.14(A)(2)
  ambientMax: 41, ambientHours: 4, // 3-501.14(B): food made from room-temperature ingredients
  cite: '3-501.14',
};

// Sanitizer (4-501.114). Chlorine minimums depend on water temperature and pH.
export const CHLORINE_TABLE = [
  // ppm range, min water temp °F at pH <=10, at pH <=8
  { from: 25, to: 49, minTempPh10: 120, minTempPh8: 120 },
  { from: 50, to: 99, minTempPh10: 100, minTempPh8: 75 },
  { from: 100, to: Infinity, minTempPh10: 55, minTempPh8: 55 },
];
export const CHLORINE_MAX = 200; // 7-204.11 -> 40 CFR 180.940 limit for food-contact surface sanitizer
export const IODINE = { min: 12.5, max: 25, minTemp: 68, cite: '4-501.114(B)' };
export const QUAT = { minTemp: 75, cite: '4-501.114(C)' }; // concentration per EPA-registered label

export const CORRECTIVE_ACTIONS = {
  cooler: ['Moved food to a working unit', 'Adjusted thermostat, will recheck in 30 min', 'Called for repair', 'Discarded TCS food held above 41°F over 4 hours', 'Door was open / just restocked, rechecked'],
  freezer: ['Moved food to a working freezer', 'Adjusted thermostat, will recheck', 'Called for repair', 'Discarded thawed food'],
  hot_hold: ['Reheated to 165°F', 'Discarded', 'Adjusted holding unit', 'Moved to time as a public health control (4 hr)'],
  cold_hold: ['Moved to cooler / added ice', 'Discarded', 'Rapid-chilled', 'Moved to time as a public health control (4 hr)'],
  cook: ['Continued cooking to required temperature', 'Recalibrated thermometer', 'Discarded'],
  reheat: ['Continued reheating to 165°F', 'Discarded'],
  cooling: ['Reheated to 165°F and restarted cooling', 'Discarded', 'Divided into shallow pans / ice bath'],
  receive: ['Rejected the item, sent back with driver', 'Rejected, supplier credit requested', 'Called supplier'],
  sanitizer: ['Remade sanitizer solution', 'Adjusted dispenser', 'Changed water temperature', 'Diluted (too strong)'],
};

// Status: 'ok' | 'warn' | 'fail'
const res = (status, limit, cite, message) => ({ status, limit, cite: `${EDITION} §${cite}`, message });
const local = (r, codeValue, why) => ({ ...r, cite: `Local limit set by owner (${r.cite}: ${why || codeValue + '°F'})` });

// Owner-set local limits. Only these three can be changed, within sane bounds.
export const OVERRIDE_BOUNDS = {
  // Only stricter than the Food Code: an owner can't loosen a limit in the app.
  coldMax: { min: 32, max: 41, default: 41, label: 'Cold holding max °F', cite: '3-501.16(A)(2)' },
  hotMin: { min: 135, max: 165, default: 135, label: 'Hot holding min °F', cite: '3-501.16(A)(1)' },
  freezerMax: { min: -20, max: 0, default: 0, label: 'Freezer max °F (warning above)', cite: '3-501.11' },
};
export function cleanOverrides(raw = {}) {
  const out = {};
  for (const [k, b] of Object.entries(OVERRIDE_BOUNDS)) {
    const v = raw[k];
    if (v === '' || v == null) continue;
    const n = Number(v);
    if (!Number.isFinite(n) || n < b.min || n > b.max) throw new Error(`${b.label} must be between ${b.min} and ${b.max}`);
    if (n !== b.default) out[k] = n;
  }
  return out;
}

export function evaluate(type, input, limits = {}) {
  const t = parseNum(input.temp);
  const needTemp = !['sanitizer', 'cleaning'].includes(type);
  if (needTemp && !Number.isFinite(t)) {
    throw new Error('Temperature is required');
  }
  if (needTemp && (t < -60 || t > 500)) throw new Error('Temperature looks wrong (°F)');
  switch (type) {
    case 'cooler':
    case 'cold_hold':
    {
      const max = limits.coldMax ?? COLD_HOLD_MAX;
      const r = t <= max
        ? res('ok', `≤ ${fmtF(max)}`, '3-501.16(A)(2)', 'Within cold holding limit')
        : res('fail', `≤ ${fmtF(max)}`, '3-501.16(A)(2)', `Above ${max}°F cold holding limit`);
      return limits.coldMax != null ? local(r, COLD_HOLD_MAX) : r;
    }
    case 'freezer':
      if (t > 32) return res('fail', 'Frozen', '3-501.11', 'Food may not be frozen');
      {
        const fm = limits.freezerMax ?? FREEZER_ADVISORY_MAX;
        const r = t > fm
          ? res('warn', `≤ ${fmtF(fm)} recommended`, '3-501.11', `Above ${fm}°F; keep food frozen`)
          : res('ok', `≤ ${fmtF(fm)} recommended`, '3-501.11', 'Frozen');
        return limits.freezerMax != null ? local(r, 0, '0°F is a USDA recommendation') : r;
      }
    case 'hot_hold': {
      // A stricter local hot-holding limit applies to roasts too.
      const base = input.roast ? HOT_HOLD_ROAST_MIN : HOT_HOLD_MIN;
      const useLocal = limits.hotMin != null;
      const min = useLocal ? Math.max(limits.hotMin, base) : base;
      const r = t >= min
        ? res('ok', `≥ ${fmtF(min)}`, '3-501.16(A)(1)', 'Within hot holding limit')
        : res('fail', `≥ ${fmtF(min)}`, '3-501.16(A)(1)', `Below ${min}°F hot holding limit`);
      return useLocal ? local(r, HOT_HOLD_MIN) : r;
    }
    case 'cook':
    case 'reheat': {
      const cats = type === 'cook' ? COOK_CATEGORIES : REHEAT_CATEGORIES;
      const c = cats[input.category];
      if (!c) throw new Error('Choose a food category');
      const limit = `≥ ${fmtF(c.min)}${c.hold ? ', ' + c.hold : ''}`;
      return t >= c.min
        ? res('ok', limit, c.cite, 'Reached required temperature')
        : res('fail', limit, c.cite, `Below ${c.min}°F required for this food`);
    }
    case 'receive': {
      const c = RECEIVING_CATEGORIES[input.category];
      if (!c) throw new Error('Choose a food category');
      const limit = c.min != null ? `≥ ${fmtF(c.min)}` : c.max === 32 ? 'Received frozen' : `≤ ${fmtF(c.max)}`;
      if (!input.intact) return res('fail', `${limit}; no signs of temperature abuse or damage`, '3-202.11(F), 3-202.15', 'Signs of temperature abuse or damaged packaging');
      const okTemp = c.min != null ? t >= c.min : t <= c.max;
      return okTemp
        ? res('ok', limit, c.cite, 'Acceptable at receiving')
        : res('fail', limit, c.cite, c.min != null ? `Below ${c.min}°F: reject or reheat per your procedure` : `Above ${c.max === 32 ? 'freezing' : c.max + '°F'}: reject delivery`);
    }
    case 'sanitizer':
      return evaluateSanitizer(input);
    default:
      throw new Error(`Unknown log type ${type}`);
  }
}

export function evaluateSanitizer({ chemical, ppm, waterTemp, labelMin, labelMax }) {
  const p = parseNum(ppm);
  if (!Number.isFinite(p) || p < 0) throw new Error('Concentration (ppm) is required');
  const wtn = parseNum(waterTemp);
  const wt = Number.isFinite(wtn) ? wtn : null;
  if (chemical === 'chlorine') {
    const limit = `${CHLORINE_TABLE[1].from}–${CHLORINE_MAX} ppm typical; min. water temp depends on ppm and pH`;
    if (p > CHLORINE_MAX) return res('fail', limit, '4-501.114(A), 7-204.11', `Above ${CHLORINE_MAX} ppm: too strong for food-contact surfaces`);
    if (p < 25) return res('fail', limit, '4-501.114(A)', 'Below 25 ppm: too weak');
    // Rows are 25–49, 50–99, 100+; values between rows (49.5) belong to the lower row.
    const row = [...CHLORINE_TABLE].reverse().find((r) => p >= r.from);
    if (wt == null) return res('warn', limit, '4-501.114(A)', `Water temperature not recorded; at ${p} ppm it must be at least ${row.minTempPh8}°F (pH ≤ 8)`);
    // We don't ask for pH: assume pH <= 8 (the more permissive column) only if the stricter one fails, and say so.
    if (wt >= row.minTempPh10) return res('ok', limit, '4-501.114(A)', 'Concentration and water temperature OK');
    if (wt >= row.minTempPh8) return res('warn', limit, '4-501.114(A)', `OK only if pH ≤ 8 (water must be ≥ ${row.minTempPh10}°F at pH ≤ 10)`);
    return res('fail', limit, '4-501.114(A)', `Water too cold for ${p} ppm chlorine (needs ≥ ${row.minTempPh8}°F)`);
  }
  if (chemical === 'iodine') {
    const limit = `${IODINE.min}–${IODINE.max} ppm, water ≥ ${IODINE.minTemp}°F`;
    if (p < IODINE.min || p > IODINE.max) return res('fail', limit, IODINE.cite, 'Outside 12.5–25 ppm');
    if (wt == null) return res('warn', limit, IODINE.cite, `Water temperature not recorded; must be at least ${IODINE.minTemp}°F`);
    if (wt < IODINE.minTemp) return res('fail', limit, IODINE.cite, `Water below ${IODINE.minTemp}°F`);
    return res('ok', limit, IODINE.cite, 'Within range');
  }
  if (chemical === 'quat') {
    const lo = Number.isFinite(parseNum(labelMin)) ? parseNum(labelMin) : 200;
    const hi = Number.isFinite(parseNum(labelMax)) ? parseNum(labelMax) : 400;
    if (lo < 50 || hi > 1000 || lo >= hi) throw new Error('Check the label range (ppm min and max from the sanitizer label)');
    const limit = `${lo}–${hi} ppm per product label, water ≥ ${QUAT.minTemp}°F`;
    if (p < lo || p > hi) return res('fail', limit, QUAT.cite, 'Outside label range');
    if (wt == null) return res('warn', limit, QUAT.cite, `Water temperature not recorded; must be at least ${QUAT.minTemp}°F`);
    if (wt < QUAT.minTemp) return res('fail', limit, QUAT.cite, `Water below ${QUAT.minTemp}°F`);
    return res('ok', limit, QUAT.cite, 'Within label range');
  }
  throw new Error('Choose a sanitizer type');
}

// Room-temperature (one-stage, 4-hour) cooling is for food made from ingredients at ambient temperature
// (§3-501.14(B)). Refuse it for food that starts hot, which must use the 2-stage rule.
export const AMBIENT_START_MAX = 90;
export function checkCoolingStart({ ambient, startTemp }) {
  if (!Number.isFinite(startTemp) || startTemp < -60 || startTemp > 500) return 'Enter the starting temperature';
  if (ambient && startTemp > AMBIENT_START_MAX) return `Room-temperature mode is only for food starting at or below ${AMBIENT_START_MAX}°F. Hot food uses 2-stage cooling.`;
  return null;
}

// Cooling: given a start time (ms) and readings [{at, temp}], report stage deadlines and status.
export function coolingStatus({ startedAt, startTemp, ambient = false, readings = [] }, now = Date.now()) {
  const H = 3600_000;
  const stage1Deadline = ambient ? null : startedAt + COOLING.stage1Hours * H;
  const finalDeadline = startedAt + (ambient ? COOLING.ambientHours : COOLING.totalHours) * H;
  const sorted = [...readings].sort((a, b) => a.at - b.at);
  const firstAtOrBelow = (max) => sorted.find((r) => r.temp <= max);
  const s1 = ambient ? null : firstAtOrBelow(COOLING.stage1Max);
  const s2 = firstAtOrBelow(COOLING.stage2Max);
  const cite = `${EDITION} §${ambient ? '3-501.14(B)' : '3-501.14(A)'}`;
  let status = 'in_progress';
  let message;
  if (!ambient && stage1Deadline != null) {
    const stage1Met = s1 && s1.at <= stage1Deadline;
    if (!stage1Met && (now > stage1Deadline || (s1 && s1.at > stage1Deadline))) {
      return { status: 'fail', stage1Deadline, finalDeadline, cite, message: `Not at ${COOLING.stage1Max}°F within ${COOLING.stage1Hours} hours` };
    }
  }
  if (s2 && s2.at <= finalDeadline && (ambient || (s1 && s1.at <= stage1Deadline))) {
    status = 'done';
    message = `Reached ${COOLING.stage2Max}°F in time`;
  } else if (now > finalDeadline || (s2 && s2.at > finalDeadline)) {
    status = 'fail';
    message = `Not at ${COOLING.stage2Max}°F within ${ambient ? COOLING.ambientHours : COOLING.totalHours} hours`;
  } else if (!ambient && !s1) {
    message = `Must reach ${COOLING.stage1Max}°F by stage 1 deadline`;
  } else {
    message = `Must reach ${COOLING.stage2Max}°F by final deadline`;
  }
  // Flag (don't fail) a temperature that climbs back above 70°F after reaching it: usually a probe in the
  // wrong spot or a lid put back on. The code doesn't address it directly; staff should re-check.
  const rose = !ambient && !!s1 && sorted.some((r) => r.at > s1.at && r.temp > COOLING.stage1Max);
  if (rose) message += `. Warning: temperature went back above ${COOLING.stage1Max}°F after reaching it; re-check the probe placement`;
  return { status, stage1Deadline, finalDeadline, cite, message, startTemp, rose };
}

// When should the next cooling reading be taken? Hourly, and no later than 15 min before the
// next deadline. Returns null when the batch is finished or already failed.
export function nextCoolingCheck(batch, now = Date.now()) {
  const st = coolingStatus(batch, now);
  if (st.status !== 'in_progress') return null;
  const readings = [...(batch.readings || [])].sort((a, b) => a.at - b.at);
  const lastAt = readings.length ? readings[readings.length - 1].at : batch.startedAt;
  const s1met = !batch.ambient && readings.some((r) => r.temp <= COOLING.stage1Max && r.at <= st.stage1Deadline);
  const target = !batch.ambient && !s1met ? st.stage1Deadline : st.finalDeadline;
  const due = Math.min(lastAt + 3600_000, target - 15 * 60_000);
  return { due, overdue: now >= due, target, stage: !batch.ambient && !s1met ? 1 : 2 };
}

// Reference table rendered on guide pages and printable logs.
export function referenceRows() {
  return [
    ['Cold holding (TCS food)', `≤ ${fmtF(41)}`, '3-501.16(A)(2)'],
    ['Hot holding', `≥ ${fmtF(135)}`, '3-501.16(A)(1)'],
    ['Hot holding, roasts cooked per 3-401.11(B)', `≥ ${fmtF(130)}`, '3-501.16(A)(1)'],
    ...Object.values(COOK_CATEGORIES).map((c) => [`Cook: ${c.label}`, `≥ ${fmtF(c.min)}${c.hold ? ', ' + c.hold : ''}`, c.cite]),
    ...Object.values(REHEAT_CATEGORIES).map((c) => [`Reheat: ${c.label}`, `≥ ${fmtF(c.min)}${c.hold ? ', ' + c.hold : ''}`, c.cite]),
    ['Cooling stage 1', `${fmtF(135)} → ${fmtF(70)} within 2 hours`, '3-501.14(A)(1)'],
    ['Cooling stage 2', `→ ${fmtF(41)} within 6 hours total`, '3-501.14(A)(2)'],
    ['Cooling, room-temperature ingredients', `→ ${fmtF(41)} within 4 hours`, '3-501.14(B)'],
    ...Object.values(RECEIVING_CATEGORIES).map((c) => [`Receiving: ${c.label}`, c.min != null ? `≥ ${fmtF(c.min)}` : c.max === 32 ? 'Received frozen' : `≤ ${fmtF(c.max)}`, c.cite]),
    ['Frozen food', 'Maintained frozen (0°F recommended by USDA)', '3-501.11'],
    ['Chlorine sanitizer', '50–99 ppm at ≥ 75°F (pH ≤ 8) / ≥ 100°F (pH ≤ 10); 100+ ppm at ≥ 55°F; max 200 ppm', '4-501.114(A), 7-204.11'],
    ['Iodine sanitizer', `${IODINE.min}–${IODINE.max} ppm, ≥ ${IODINE.minTemp}°F, pH ≤ 5`, '4-501.114(B)'],
    ['Quaternary ammonium sanitizer', 'Per EPA label, ≥ 75°F', '4-501.114(C)'],
    ['Manual hot-water sanitizing', `≥ ${fmtF(171)}`, '4-501.111'],
  ];
}
