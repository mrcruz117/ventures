// ConePlan engine: turns six answers into a temporary traffic control layout.
// Every number comes from MUTCD Part 6. Citations name the 11th edition (2023, Rev. 1 2026) where
// its numbering is confirmed, with the 2009 edition's number alongside. See VERIFY.md for status.
// The `how` strings are printed on the plan so a reviewer can check each number.

export const SPEEDS = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75];

// Buffer table (2009 ed. Table 6C-2): longitudinal buffer space (stopping sight distance) by speed, feet.
const BUFFER_FT = { 20: 115, 25: 155, 30: 200, 35: 250, 40: 305, 45: 360, 50: 425, 55: 495, 60: 570, 65: 645, 70: 730, 75: 820 };

// Table 6B-1 (11th ed.; 2009 ed. Table 6C-1): advance warning sign spacing, feet. [A, B, C]
const SIGN_SPACING_FT = {
  'urban-low': [100, 100, 100],
  'urban-high': [350, 350, 350],
  rural: [500, 500, 500],
  freeway: [1000, 1500, 2640],
};

export const SETTINGS = {
  'urban-low': 'Urban street, 40 mph or less',
  'urban-high': 'Urban road, over 40 mph',
  rural: 'Rural road',
  freeway: 'Expressway or freeway',
};

export const ROADS = {
  'two-lane': 'Two-lane road, one lane each way',
  multilane: 'Multilane road, two or more lanes in my direction',
};

export const CLOSURES = {
  shoulder: 'Shoulder only, traffic lanes stay open',
  lane: 'One travel lane',
};

const SIGNS = {
  'W20-1': 'ROAD WORK AHEAD',
  'W20-4': 'ONE LANE ROAD AHEAD',
  'W20-7': 'Flagger symbol',
  'W3-4': 'BE PREPARED TO STOP',
  'W20-5R': 'RIGHT LANE CLOSED AHEAD',
  'W20-5L': 'LEFT LANE CLOSED AHEAD',
  'W4-2R': 'Lane ends (merge left) symbol',
  'W4-2L': 'Lane ends (merge right) symbol',
  'W21-5': 'SHOULDER WORK',
  'G20-2': 'END ROAD WORK',
};

// Table 6B-4 (11th ed.; 2009 ed. Table 6C-4): L = W*S^2/60 for S <= 40 mph, L = W*S for S >= 45 mph.
export function taperLengthL(widthFt, speedMph) {
  if (speedMph <= 40) return (widthFt * speedMph * speedMph) / 60;
  return widthFt * speedMph;
}

export function bufferLength(speedMph) {
  const v = BUFFER_FT[speedMph];
  if (!v) throw new Error(`unsupported speed ${speedMph}`);
  return v;
}

// Chapter 6K (11th ed.; 2009 ed. Section 6F.63): max channelizing device spacing in feet = 1.0 x speed (tapers), 2.0 x speed (tangents).
export function deviceSpacing(speedMph) {
  return { taper: speedMph, tangent: 2 * speedMph };
}

export function defaultSetting(speedMph) {
  if (speedMph <= 40) return 'urban-low';
  if (speedMph >= 55) return 'rural';
  return 'urban-high';
}

const roundUp = (x, step = 5) => Math.ceil(x / step) * step;
const devicesAlong = (lengthFt, spacingFt) => Math.ceil(lengthFt / spacingFt) + 1;

export function validate(input) {
  const errors = [];
  if (!SPEEDS.includes(input.speed)) errors.push('Pick a posted speed between 20 and 75 mph.');
  if (!SETTINGS[input.setting]) errors.push('Pick where the road is.');
  if (!ROADS[input.road]) errors.push('Pick the kind of road.');
  if (!CLOSURES[input.closure]) errors.push('Pick what you are closing.');
  if (!(input.laneWidth >= 9 && input.laneWidth <= 15)) errors.push('Lane width should be 9 to 15 ft.');
  if (!(input.workLength >= 10 && input.workLength <= 2000)) errors.push('Work area length should be 10 to 2,000 ft.');
  if (input.closure === 'shoulder' && !(input.shoulderWidth >= 2 && input.shoulderWidth <= 14))
    errors.push('Shoulder width should be 2 to 14 ft.');
  if (input.setting === 'freeway' && input.road === 'two-lane')
    errors.push('A freeway has two or more lanes each way. Pick "Multilane".');
  if (input.setting === 'urban-low' && input.speed > 40)
    errors.push('"Urban street, 40 mph or less" needs a speed of 40 mph or less.');
  return errors;
}

export function plan(input) {
  const errors = validate(input);
  if (errors.length) return { errors };

  const { speed, setting, road, closure, laneWidth, workLength } = input;
  const side = input.side === 'left' ? 'left' : 'right';
  const S = side === 'right' ? 'R' : 'L';
  const spacing = SIGN_SPACING_FT[setting];
  const dev = deviceSpacing(speed);
  const buffer = bufferLength(speed);
  const notes = [];
  let ta, title, signs, upstreamTaper, taperKind, downstreamTaper = 100, flaggers = 0, arrowBoard = 'none';

  if (closure === 'shoulder') {
    const L = taperLengthL(input.shoulderWidth, speed);
    upstreamTaper = roundUp(L / 3);
    taperKind = 'Shoulder taper, at least L/3 (taper criteria table, 2009 ed. 6C-3)';
    ta = 'TA-3';
    title = `Work on the ${side} shoulder`;
    signs = ['W20-1', 'W21-5'];
    notes.push('If any equipment or worker will be in the travel lane, this is not a shoulder closure: use a lane closure plan.');
    if (speed >= 45) notes.push('On roads of 45 mph or more, consider a second set of signs on the far side if the shoulder is used by turning traffic.');
  } else if (road === 'two-lane') {
    upstreamTaper = 100;
    taperKind = 'One-lane, two-way traffic taper, 50 to 100 ft (taper criteria table, 2009 ed. 6C-3)';
    ta = 'TA-10';
    title = 'Lane closure on a two-lane road, using flaggers';
    signs = ['W20-1', 'W20-4', 'W20-7'];
    flaggers = 2;
    notes.push('Set the same signs and taper for the opposing direction, with a flagger at each end.');
    notes.push('Flaggers must be trained and certified as your state requires, wear high-visibility apparel, and use STOP/SLOW paddles.');
    notes.push('Where one flagger can see both ends and traffic is light, one flagger may be enough; most permits expect two.');
    if (workLength > 800) notes.push('Over about 800 ft, flaggers usually cannot see each other: use radios or a pilot car (TA-10 notes).');
  } else {
    const L = taperLengthL(laneWidth, speed);
    upstreamTaper = roundUp(L);
    taperKind = 'Merging taper, at least L (taper criteria table, 2009 ed. 6C-3)';
    ta = 'TA-33';
    title = `${side === 'right' ? 'Right' : 'Left'} lane closed on a multilane road`;
    signs = ['W20-1', `W20-5${S}`, `W4-2${S}`];
    if (setting === 'freeway') arrowBoard = 'required';
    else if (speed >= 45) arrowBoard = 'recommended';
    if (setting === 'freeway' || speed >= 45) notes.push('On divided roads, repeat each advance sign on the median side as well.');
  }

  // `signs` is listed as a driver meets them. The one nearest the work is A from the taper,
  // the next is B further back, then C.
  const gaps = spacing.slice(0, signs.length);
  let d = 0;
  const signPlan = [...signs].reverse().map((code, i) => {
    d += gaps[i];
    return { code, text: SIGNS[code], distanceBeforeTaper: d };
  });
  signPlan.reverse();

  const tangent = buffer + workLength;
  // Short tapers (100 ft or less) get devices about 20 ft apart, as the TA figures show.
  const taperSpacing = upstreamTaper <= 100 ? 20 : dev.taper;
  const taperDevices = devicesAlong(upstreamTaper, taperSpacing);
  const tangentDevices = devicesAlong(tangent, dev.tangent) - 1;
  const downstreamDevices = devicesAlong(downstreamTaper, 20) - 1;
  let devices = taperDevices + tangentDevices + downstreamDevices;
  if (ta === 'TA-10') devices = devices * 2; // both directions on a two-lane road

  const signCount = signPlan.length * (ta === 'TA-10' ? 2 : 1) + 1; // +1 END ROAD WORK
  const totalLength = signPlan[0].distanceBeforeTaper + upstreamTaper + tangent + downstreamTaper;

  const measurements = [
    { label: 'Taper (L)', value: upstreamTaper, how: taperKind },
    { label: 'Buffer space', value: buffer, how: `Buffer table (2009 ed. 6C-2) at ${speed} mph` },
    { label: 'Work area', value: workLength, how: 'Your input' },
    { label: 'Downstream taper', value: downstreamTaper, how: '50 to 100 ft (taper criteria table, 2009 ed. 6C-3); optional, recommended' },
    { label: 'Advance sign spacing A / B / C', value: spacing.slice(0, signs.length).join(' / '), how: `Table 6B-1 (2009 ed. 6C-1), ${SETTINGS[setting].toLowerCase()}` },
    { label: 'Cone spacing in taper', value: taperSpacing, how: upstreamTaper <= 100 ? 'About 20 ft on short tapers (TA figures)' : 'At most 1.0 x speed in ft (Ch. 6K; 2009 ed. 6F.63)' },
    { label: 'Cone spacing along buffer and work area', value: dev.tangent, how: 'At most 2.0 x speed in ft (Ch. 6K; 2009 ed. 6F.63)' },
  ];

  if (closure !== 'shoulder' && road === 'multilane' && speed <= 40)
    notes.push('At 40 mph or less the merging taper uses L = W x S^2 / 60.');
  if (closure !== 'shoulder' && road === 'multilane' && speed >= 45)
    notes.push('At 45 mph or more the merging taper uses L = W x S.');
  if (input.night) notes.push('Night work: add warning lights to channelizing devices as your state requires, and retroreflective sheeting on all signs and devices.');
  notes.push('Signs: 48 x 48 in on roads over 45 mph or multilane; 36 x 36 in is often allowed on low-speed streets. Check your agency.');
  notes.push('Cones must be at least 28 in tall (36 in on high-speed roads and at night) with retroreflective collars at night.');

  const equipment = [
    ...signPlan.map((s) => ({ item: `${s.code} ${s.text}`, qty: ta === 'TA-10' ? 2 : 1 })),
    { item: 'G20-2 END ROAD WORK (optional, recommended)', qty: 1 },
    { item: `Cones or drums (${speed >= 45 ? 'drums preferred at 45+ mph' : '28 in+ cones'})`, qty: devices },
  ];
  if (arrowBoard !== 'none') equipment.push({ item: `Arrow board, flashing arrow ${side === 'right' ? 'left' : 'right'} (${arrowBoard})`, qty: 1 });
  if (flaggers) equipment.push({ item: 'Flagger with STOP/SLOW paddle', qty: flaggers });
  if (flaggers) equipment.push({ item: 'W3-4 BE PREPARED TO STOP (optional)', qty: 2 });

  return {
    ta,
    title,
    side,
    signs: signPlan,
    upstreamTaper,
    buffer,
    workLength,
    downstreamTaper,
    devices,
    signCount,
    arrowBoard,
    flaggers,
    totalLength,
    measurements,
    equipment,
    notes,
    input: { ...input, side },
  };
}
