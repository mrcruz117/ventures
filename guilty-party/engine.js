const THEMES = {
  owl: {
    name: 'Last Call at the Gilded Owl',
    short: 'Gilded Owl',
    blurb: '1926. A jazz supper club. The owner is found dead before the last song.',
    time: '10:40 pm',
    victim: 'Rex Valentine',
    victimRole: 'owner of the Gilded Owl',
    dress: '1920s: suits, flapper dresses, feathers, pearls',
    open: 'The band stopped mid-song. Rex Valentine, owner of the Gilded Owl, has been found dead. The doors are locked until the truth comes out.',
    rooms: ['the Ballroom', 'the Bar', 'the Cloakroom', 'the Kitchen', 'the Back Office', 'the Card Room'],
    items: [
      { n: 'a pearl-handled pistol', where: 'The pistol was kept in a locked drawer behind the bar.', key: 'a key to that drawer', how: 'a single shot, muffled by the band' },
      { n: 'poisoned gin', where: 'The bitter almond poison was locked in the cellar.', key: 'the cellar key', how: 'poison in his last glass of gin' },
      { n: 'a silk stage scarf', where: 'The silk scarves were kept in the dressing room.', key: 'the dressing room key', how: 'strangled with a silk stage scarf' },
      { n: 'a heavy brass ashtray', where: 'The brass ashtray sat in the VIP booth, roped off all night.', key: 'a VIP wristband', how: 'one blow from a heavy brass ashtray' },
      { n: 'a cocktail stiletto', where: 'The stiletto was a display piece in a locked glass case.', key: 'the case key', how: 'a thin blade, gone before anyone noticed' }
    ],
    cast: [
      ['The Bandleader', 'Sharp suit, bow tie, a baton in your pocket', 'Rex was about to replace your band.', 'You have been playing under a fake name for ten years.'],
      ['The Heiress', 'Pearls, gloves, a long cigarette holder', 'Rex knew your family fortune is gone.', 'You pawned your grandmother\'s ring last week.'],
      ['The Bootlegger', 'Pinstripes, fedora, a flask', 'Rex owed you a truckload of money.', 'You have been watering down the club\'s whiskey.'],
      ['The Torch Singer', 'Sequins, a feather boa, red lips', 'Rex promised you top billing, then gave it away.', 'You are secretly engaged to a rival club owner.'],
      ['The Detective (off duty)', 'Trench coat, notebook, a tired look', 'Rex bribed your partner, and you can\'t prove it.', 'You were fired last month and haven\'t told anyone.'],
      ['The Bartender', 'Waistcoat, rolled sleeves, a bar towel', 'Rex docked your wages again.', 'You keep a second set of books.'],
      ['The Society Columnist', 'Cloche hat, pencil behind your ear', 'Rex threatened to sue your paper.', 'Half of your famous scoops are made up.'],
      ['The Dance Champion', 'Fringe, T-strap shoes, a trophy pin', 'Rex bet against you and lost a fortune.', 'You injured your rival before the final.'],
      ['The Cigarette Girl', 'Pillbox hat, a tray of props', 'Rex fired your sister without reason.', 'You read every note left at the tables.'],
      ['The Senator', 'Three-piece suit, a flag pin', 'Rex had photos of you somewhere you shouldn\'t be.', 'You owe the Bootlegger a favour.'],
      ['The Magician', 'Cape, top hat, a deck of cards', 'Rex stole your best act and sold it.', 'Your famous trick is done with a hidden twin.'],
      ['The Doorman', 'Uniform cap, white gloves', 'Rex blamed you for a raid that wasn\'t your fault.', 'You let people in through the kitchen for cash.']
    ]
  },
  pines: {
    name: 'Snowed In at Hollow Pines',
    short: 'Hollow Pines',
    blurb: 'A ski lodge in a blizzard. The road is gone, and so is the host.',
    time: '11:15 pm',
    victim: 'Margot Fairweather',
    victimRole: 'owner of Hollow Pines Lodge',
    dress: 'Après-ski: sweaters, scarves, puffer vests, fuzzy socks',
    open: 'The storm cut the road at sundown. At midnight Margot Fairweather, owner of Hollow Pines, was found dead. Nobody has left, so the killer is still in the lodge.',
    rooms: ['the Great Room', 'the Sauna', 'the Wine Cellar', 'the Ski Room', 'the Library', 'the Kitchen'],
    items: [
      { n: 'an ice axe', where: 'The ice axes hung in the locked gear cage.', key: 'the gear cage code', how: 'one swing of an ice axe' },
      { n: 'sleeping pills in her cocoa', where: 'The sleeping pills were in the first aid cabinet.', key: 'the cabinet key', how: 'a cup of cocoa laced with sleeping pills' },
      { n: 'a fire poker', where: 'The fire poker stand was in the private suite.', key: 'a suite keycard', how: 'one blow from the fire poker' },
      { n: 'a frozen leg of lamb', where: 'The lamb was in the walk-in freezer.', key: 'the freezer code', how: 'one blow from a frozen leg of lamb, then it went in the oven' },
      { n: 'a ski pole', where: 'The racing poles were locked in the waxing room.', key: 'the waxing room key', how: 'a sharpened racing pole' }
    ],
    cast: [
      ['The Ski Instructor', 'Team jacket, goggles on your head', 'Margot was selling the lodge, and your job with it.', 'You have never actually passed your certification.'],
      ['The Influencer', 'Designer puffer, ring light energy', 'Margot banned you after a fake review.', 'Your followers are bought.'],
      ['The Heir', 'Cashmere, a signet ring', 'Margot changed her will on Friday.', 'You already spent the inheritance.'],
      ['The Chef', 'Whites, a knit beanie', 'Margot was going to sack you after the season.', 'Your famous stew is from a can.'],
      ['The Avalanche Scientist', 'Fleece, a field notebook', 'Margot ignored your warnings, and people got hurt.', 'Your research grant ran out a year ago.'],
      ['The Retired Champion', 'Vintage race suit, medals', 'Margot told the press you cheated in \'98.', 'You did cheat in \'98.'],
      ['The Lawyer', 'Turtleneck, reading glasses', 'Margot found out you skimmed from her trust.', 'You have a one-way ticket to Lisbon booked.'],
      ['The Snowboarder', 'Baggy layers, a beanie, stickers', 'Margot banned you from the slopes for life.', 'You broke into the lodge last winter.'],
      ['The Wellness Guru', 'Linen, crystals, wool socks', 'Margot refused to rent you the sauna for retreats.', 'You have no qualifications at all.'],
      ['The Snowplough Driver', 'Hi-vis vest, work boots', 'Margot never paid you for three winters.', 'You did not really try to clear the road tonight.'],
      ['The Mystery Novelist', 'Tweed, a scarf, a pen', 'Margot was suing you for putting her in a book.', 'Your next book plots a murder at this lodge.'],
      ['The Former Partner', 'Old lodge sweater, a sad smile', 'Margot bought you out for almost nothing.', 'You still have a key to every door.']
    ]
  },
  star: {
    name: 'Final Night on the Starliner',
    short: 'Starliner',
    blurb: 'A luxury space cruise, last night before docking. The captain is dead.',
    time: '21:30 ship time',
    victim: 'Captain Orla Vance',
    victimRole: 'captain of the Starliner Aurelia',
    dress: 'Retro space: silver, jumpsuits, big collars, glitter',
    open: 'One night before docking, Captain Orla Vance was found dead. The airlocks are sealed. Somebody at this gala did it.',
    rooms: ['the Observation Lounge', 'the Casino', 'the Engine Bay', 'the Hydroponic Garden', 'the Medbay', 'the Galley'],
    items: [
      { n: 'a ceremonial ray pistol', where: 'The ray pistol was in the captain\'s locked cabinet.', key: 'a cabinet passcode', how: 'a blast from the ceremonial ray pistol' },
      { n: 'a sedative hypospray', where: 'The hyposprays were locked in the Medbay store.', key: 'a Medbay pass', how: 'an overdose from a sedative hypospray' },
      { n: 'a gravity wrench', where: 'The gravity wrenches were in the engineers\' locker.', key: 'the locker code', how: 'one blow from a gravity wrench' },
      { n: 'tainted nutrient gel', where: 'The gel synthesiser was in the crew-only pantry.', key: 'crew pantry access', how: 'a tube of tainted nutrient gel' },
      { n: 'a stun baton', where: 'The stun batons were in the security locker.', key: 'a security badge', how: 'a stun baton turned to full power' }
    ],
    cast: [
      ['The First Officer', 'Gold-trim uniform, perfect posture', 'You were passed over for captain. Again.', 'You have been rerouting the ship\'s fuel money.'],
      ['The Android Butler', 'Silver face paint, white gloves', 'The captain was going to switch you off.', 'You are slowly becoming human.'],
      ['The Asteroid Miner', 'Grimy overalls, a lucky rock', 'The captain claimed your asteroid for herself.', 'Your lucky rock is a stolen diamond.'],
      ['The Lounge Singer', 'Sequin jumpsuit, a star clip', 'The captain cancelled your contract.', 'You sing to a backing track.'],
      ['The Galactic Senator', 'A sash, a cape, a big smile', 'The captain could expose your bribes.', 'You are travelling under a false name.'],
      ['The Ship\'s Doctor', 'Lab coat, a glowing stethoscope', 'The captain reported you for a botched surgery.', 'You lost your licence two planets ago.'],
      ['The Card Sharp', 'Visor, waistcoat, holo-cards', 'The captain banned you from the casino.', 'Every card in your deck is marked.'],
      ['The Space Pirate (retired)', 'Eye patch, a long coat', 'The captain arrested you twenty years ago.', 'You are not as retired as you say.'],
      ['The Botanist', 'Overalls, leaves in your hair', 'The captain ordered your garden destroyed.', 'One of your plants is very poisonous.'],
      ['The Heir to a Moon', 'Tiara or crown, a tiny dog', 'The captain knew your moon is bankrupt.', 'You owe the Card Sharp a fortune.'],
      ['The Engineer', 'Tool belt, oil on your cheek', 'The captain blamed you for the reactor leak.', 'You caused the reactor leak.'],
      ['The Time Traveller', 'Mismatched clothes from every era', 'You came back to stop the captain. Or to help.', 'You have no idea what year it is.']
    ]
  }
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
function shuffle(r, a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const list = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

function check(n, nRooms, stmts, R, hyp) {
  const dom = Array.from({ length: n }, () => new Set(Array.from({ length: nRooms }, (_, i) => i)));
  let access = null;
  const why = Array(n).fill(null);
  const cut = (p, keep, s) => {
    for (const r of [...dom[p]]) if (!keep(r)) { dom[p].delete(r); if (r === R && !why[p]) why[p] = s; }
  };
  for (const s of stmts) {
    if (s.by === hyp) continue;
    if (s.k === 'self') cut(s.by, r => r === s.L, s);
    else if (s.k === 'saw') { cut(s.by, r => r === s.L, s); cut(s.x, r => r === s.L, s); }
    else if (s.k === 'only') { for (let p = 0; p < n; p++) s.S.includes(p) ? cut(p, r => r === s.L, s) : cut(p, r => r !== s.L, s); }
    else if (s.k === 'guard') { for (let p = 0; p < n; p++) if (!s.S.includes(p)) cut(p, r => r !== R, s); }
    else if (s.k === 'key') access = s;
  }
  const broken = dom.findIndex(d => d.size === 0);
  if (broken >= 0) return { ok: false, type: 'contra', p: broken };
  if (!dom[hyp].has(R)) return { ok: false, type: 'loc', s: why[hyp] };
  if (access && !access.S.includes(hyp)) return { ok: false, type: 'key', s: access };
  return { ok: true };
}

function attempt(r, theme, names) {
  const n = names.length;
  const T = THEMES[theme];
  const rooms = T.rooms;
  const R = Math.floor(r() * rooms.length);
  const W = Math.floor(r() * T.items.length);
  const order = shuffle(r, names.map((_, i) => i));
  const K = order[0];
  const inn = order.slice(1);
  const others = shuffle(r, rooms.map((_, i) => i).filter(i => i !== R));
  const k = Math.max(2, Math.min(4, Math.floor(inn.length / 2)));
  const used = others.slice(0, k);
  const loc = Array(n).fill(-1);
  inn.forEach((p, i) => { loc[p] = used[i % k]; });
  loc[K] = R;
  const occ = rm => inn.filter(p => loc[p] === rm);
  const C = pick(r, used);
  const late = shuffle(r, inn).slice(0, 1 + Math.floor(r() * 3));
  const isLate = p => late.includes(p);
  const tellers = {};
  for (const rm of used) {
    const cand = occ(rm).filter(p => !isLate(p));
    if (!cand.length) return null;
    tellers[rm] = pick(r, cand);
  }
  const holders = [K, ...shuffle(r, inn).slice(0, 1 + Math.floor(r() * 2))];
  const keeper = pick(r, inn);
  const guard = pick(r, inn.filter(p => p !== keeper));
  const decoy = pick(r, inn.filter(p => p !== guard));
  const stmts = [];
  for (let p = 0; p < n; p++) stmts.push({ k: 'self', by: p, L: p === K ? C : loc[p], round: 1 });
  for (const p of inn) {
    const mates = occ(loc[p]).filter(q => q !== p && !isLate(q));
    if (mates.length) stmts.push({ k: 'saw', by: p, x: pick(r, mates), L: loc[p], round: 2 });
  }
  const cMates = occ(C).filter(q => !isLate(q));
  stmts.push({ k: 'saw', by: K, x: pick(r, cMates.length ? cMates : occ(C)), L: C, round: 2, lie: true });
  for (const rm of used) stmts.push({ k: 'only', by: tellers[rm], L: rm, S: occ(rm), round: 3 });
  stmts.push({ k: 'key', by: keeper, S: holders, round: 3 });
  if (r() < 0.6) stmts.push({ k: 'guard', by: guard, S: shuffle(r, [K, decoy]), round: 3 });
  const counts = [1, 2, 3].map(rd => {
    const sub = stmts.filter(s => s.round <= rd);
    return names.map((_, h) => check(n, rooms.length, sub, R, h).ok).filter(Boolean).length;
  });
  const finalOk = check(n, rooms.length, stmts, R, K).ok;
  if (!finalOk || counts[2] !== 1 || counts[0] !== n || counts[1] < 2 || counts[1] > Math.max(3, Math.ceil(n / 2))) return null;
  return { theme, names, R, W, K, loc, C, holders, keeper, stmts, counts };
}

function build(theme, names, seed) {
  const r = rng(seed);
  for (let i = 0; i < 500; i++) {
    const g = attempt(r, theme, names);
    if (g) return dress(g, r, seed);
  }
  return null;
}

function dress(g, r, seed) {
  const T = THEMES[g.theme];
  const n = g.names.length;
  const cast = shuffle(r, T.cast).slice(0, n);
  g.seed = seed;
  g.cast = cast.map(c => ({ title: c[0], costume: c[1], motive: c[2], secret: c[3] }));
  g.item = T.items[g.W];
  g.room = T.rooms[g.R];
  return g;
}

function nameOf(g, p, viewer) { return p === viewer ? 'me' : g.names[p]; }

function say(g, s) {
  const T = THEMES[g.theme];
  const rm = i => T.rooms[i];
  const N = p => g.names[p];
  if (s.k === 'self') return `At ${T.time} I was in ${rm(s.L)}.`;
  if (s.k === 'saw') return `I was in ${rm(s.L)} at ${T.time}, and so was ${N(s.x)}.`;
  if (s.k === 'only') {
    const o = s.S.filter(p => p !== s.by).map(N);
    return o.length ? `I was in ${rm(s.L)} at ${T.time}. The only other ${o.length > 1 ? 'people' : 'person'} in there with me: ${list(o)}. Nobody else.` : `I was alone in ${rm(s.L)} at ${T.time}. Nobody else came in.`;
  }
  if (s.k === 'guard') return `I could see the door to ${rm(g.R)} from where I stood all evening. Only ${list(s.S.map(N))} went through it.`;
  if (s.k === 'key') {
    const who = s.S.map(p => nameOf(g, p, s.by));
    return `${g.item.where} Only ${list(who)} had ${g.item.key}.`;
  }
  return '';
}

function guestCard(g, p) {
  const T = THEMES[g.theme];
  const c = g.cast[p];
  const mine = rd => g.stmts.filter(s => s.by === p && s.round === rd).map(s => say(g, s));
  const killer = p === g.K;
  const rounds = [
    { t: 'Round 1 · Introductions', lines: [`Introduce yourself as ${c.title}.`, ...mine(1).map(x => `Say: “${x}”`)] },
    { t: 'Round 2 · Evidence', lines: mine(2).length ? mine(2).map(x => `Share this: “${x}”`) : ['Listen hard. Ask who was with whom.'] },
    { t: 'Round 3 · Secrets come out', lines: [...mine(3).map(x => `Share this: “${x}”`), `Your motive, if anyone digs: ${c.motive}`, `Your secret. Protect it, but admit it if someone guesses: ${c.secret}`] }
  ];
  let brief;
  if (killer) {
    const teller = g.stmts.find(s => s.k === 'only' && s.L === g.C);
    rounds[2].lines.push(`${g.names[teller.by]} will say you weren't in ${T.rooms[g.C]}. Say they must have missed you.`);
    brief = `You killed ${T.victim}. At ${T.time} you slipped into ${g.room} and used ${g.item.n}. Everyone else tells the truth. You may lie.`;
  } else {
    brief = `You did not kill ${T.victim}. Tell the truth, and find out who is lying.`;
  }
  return { name: g.names[p], ...c, killer, brief, rounds };
}

function solution(g) {
  const T = THEMES[g.theme];
  const n = g.names.length;
  const N = p => g.names[p];
  const k = g.K;
  const teller = g.stmts.find(s => s.k === 'only' && s.L === g.C);
  const steps = [];
  steps.push(`${N(k)} said they were in ${T.rooms[g.C]}. But ${N(teller.by)} was in there and named everyone present. ${N(k)} wasn't one of them. ${N(k)} lied.`);
  const holders = g.holders.map(N);
  steps.push(`${g.item.where} Only ${list(holders)} had ${g.item.key}, ${N(g.keeper)} said.`);
  const cleared = [];
  for (let p = 0; p < n; p++) {
    if (p === k) continue;
    const res = check(n, T.rooms.length, g.stmts, g.R, p);
    let why;
    if (res.type === 'loc' && res.s) {
      if (res.s.k === 'guard') why = `${N(res.s.by)} never saw them go into ${g.room}`;
      else if (res.s.by !== k) why = `${N(res.s.by)} places them in ${T.rooms[g.loc[p]]}`;
    }
    if (!why && res.type === 'key') why = `never had ${g.item.key}`;
    if (!why) {
      const w = g.stmts.find(s => s.by !== k && s.by !== p && ((s.k === 'saw' && s.x === p) || (s.k === 'only' && s.S.includes(p))));
      why = w ? `${N(w.by)} places them in ${T.rooms[g.loc[p]]}` : `their story holds up`;
    }
    cleared.push({ name: N(p), why });
  }
  return { killer: N(k), title: g.cast[k].title, how: g.item.how, room: g.room, motive: g.cast[k].motive, steps, cleared };
}

if (typeof module !== 'undefined') module.exports = { THEMES, build, guestCard, solution, say };
