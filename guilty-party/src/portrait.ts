import type { ThemeKey } from './themes.ts';

type Head = 'round' | 'long' | 'square' | 'wide' | 'egg';
type Eyes = 'dot' | 'side' | 'wink' | 'bored' | 'wide' | 'narrow' | 'happy' | 'closed' | 'shades' | 'patch' | 'robot' | 'glasses' | 'goggles' | 'monocle' | 'sparkle';
type Brows = 'flat' | 'up' | 'angry' | 'worried' | 'one' | 'none';
type Mouth = 'smirk' | 'sneer' | 'duck' | 'grin' | 'gasp' | 'frown' | 'flat' | 'lips' | 'whistle' | 'toothy' | 'grill' | 'smile';
type Hair = 'short' | 'slick' | 'bob' | 'wave' | 'long' | 'curly' | 'bun' | 'bald' | 'spiky' | 'pomp' | 'afro' | 'pony' | 'messy' | 'finger';
type Prop = 'trumpet' | 'champagne' | 'flask' | 'mic' | 'magnifier' | 'shaker' | 'notepad' | 'trophy' | 'tray' | 'flag' | 'wand' | 'keys' | 'whistle' | 'phone' | 'cash' | 'cleaver' | 'thermo' | 'medal' | 'briefcase' | 'board' | 'crystal' | 'shovel' | 'pen' | 'oldkey' | 'tablet' | 'teacup' | 'pick' | 'gavel' | 'syringe' | 'cards' | 'hook' | 'plant' | 'dog' | 'wrench' | 'watch';

interface Spec {
  head: Head; eyes: Eyes; brows: Brows; mouth: Mouth; hair: Hair; hat: string; neck: string; coat: string; prop: Prop; extra?: string;
}

const S = (head: Head, eyes: Eyes, brows: Brows, mouth: Mouth, hair: Hair, hat: string, neck: string, coat: string, prop: Prop, extra?: string): Spec =>
  ({ head, eyes, brows, mouth, hair, hat, neck, coat, prop, ...(extra ? { extra } : {}) });

export const SPECS: Record<string, Spec> = {
  'The Bandleader': S('long', 'closed', 'up', 'whistle', 'pomp', '', 'bowtie', '#1d1a2e', 'trumpet', 'moustache'),
  'The Heiress': S('egg', 'bored', 'up', 'lips', 'finger', 'feather', 'pearls', '#e9c9cf', 'champagne'),
  'The Bootlegger': S('square', 'side', 'angry', 'smirk', 'short', 'fedora', 'tie', '#3b3a4a', 'flask', 'stubble'),
  'The Torch Singer': S('egg', 'bored', 'one', 'lips', 'wave', '', 'boa', '#b3203a', 'mic', 'mole'),
  'The Detective (off duty)': S('long', 'narrow', 'angry', 'flat', 'short', 'trilby', 'trench', '#a88b5c', 'magnifier', 'stubble'),
  'The Bartender': S('round', 'wink', 'one', 'grin', 'slick', '', 'bowtie', '#2f2f3a', 'shaker', 'handlebar'),
  'The Society Columnist': S('egg', 'side', 'one', 'gasp', 'bob', 'cloche', 'pearls', '#6d8fa8', 'notepad', 'glasses'),
  'The Dance Champion': S('round', 'sparkle', 'up', 'toothy', 'finger', 'headband', 'medal', '#d4a13b', 'trophy'),
  'The Cigarette Girl': S('round', 'wink', 'up', 'smile', 'curly', 'pillbox', 'collar', '#b3203a', 'tray'),
  'The Senator': S('wide', 'closed', 'up', 'smirk', 'bald', '', 'tie', '#2d3b66', 'flag', 'jowls'),
  'The Magician': S('long', 'narrow', 'angry', 'sneer', 'slick', 'top', 'cape', '#3b1d5a', 'wand', 'goatee'),
  'The Doorman': S('square', 'dot', 'flat', 'flat', 'short', 'cap', 'gold', '#7a1d2a', 'keys', 'sideburns'),
  'The Ski Instructor': S('square', 'sparkle', 'up', 'toothy', 'spiky', '', 'zip', '#d6402e', 'whistle', 'tan'),
  'The Influencer': S('egg', 'wide', 'up', 'duck', 'pony', '', 'puffer', '#f1a7c4', 'phone', 'shades-up'),
  'The Heir': S('long', 'bored', 'one', 'sneer', 'slick', '', 'turtle', '#c2b59b', 'cash'),
  'The Chef': S('wide', 'narrow', 'angry', 'toothy', 'short', 'chef', 'chefcoat', '#f4f1ea', 'cleaver', 'handlebar'),
  'The Avalanche Scientist': S('round', 'wide', 'worried', 'gasp', 'afro', 'beanie', 'zip', '#3e7c6b', 'thermo', 'glasses'),
  'The Retired Champion': S('square', 'happy', 'up', 'grin', 'bald', '', 'medal', '#1f5fa8', 'medal', 'beard'),
  'The Lawyer': S('long', 'narrow', 'flat', 'flat', 'bun', '', 'tie', '#22222a', 'briefcase', 'glasses'),
  'The Snowboarder': S('round', 'happy', 'up', 'grin', 'messy', 'beanie', 'zip', '#7bb33a', 'board', 'goggles-up'),
  'The Wellness Guru': S('egg', 'closed', 'flat', 'smile', 'long', 'headband', 'crystal', '#e6d6b8', 'crystal'),
  'The Snowplough Driver': S('wide', 'bored', 'angry', 'frown', 'short', 'beanie', 'hivis', '#f2c21b', 'shovel', 'beard'),
  'The Mystery Novelist': S('long', 'side', 'one', 'smirk', 'bun', '', 'scarf', '#8a5a3a', 'pen', 'glasses'),
  'The Former Partner': S('round', 'dot', 'worried', 'frown', 'curly', '', 'zip', '#7a4a3a', 'oldkey'),
  'The First Officer': S('square', 'narrow', 'angry', 'flat', 'slick', 'cap', 'gold', '#1d2b5a', 'tablet'),
  'The Android Butler': S('square', 'robot', 'none', 'grill', 'bald', '', 'bowtie', '#2a2a33', 'teacup', 'antenna'),
  'The Asteroid Miner': S('wide', 'dot', 'angry', 'toothy', 'short', 'helmet', 'zip', '#c96b2c', 'pick', 'beard'),
  'The Lounge Singer': S('egg', 'sparkle', 'up', 'lips', 'wave', 'star', 'collar', '#c0c4d6', 'mic'),
  'The Galactic Senator': S('wide', 'closed', 'up', 'smirk', 'finger', '', 'cape', '#7b2d8a', 'gavel', 'jowls'),
  'The Ship\'s Doctor': S('long', 'narrow', 'worried', 'flat', 'bun', 'mirror', 'labcoat', '#f4f1ea', 'syringe', 'glasses'),
  'The Card Sharp': S('long', 'side', 'one', 'smirk', 'slick', 'visor', 'tie', '#2d5a3b', 'cards', 'pencil-tache'),
  'The Space Pirate (retired)': S('square', 'patch', 'angry', 'toothy', 'long', 'bandana', 'trench', '#5a2d2d', 'hook', 'beard'),
  'The Botanist': S('round', 'happy', 'up', 'smile', 'curly', 'leaves', 'zip', '#6a8f3a', 'plant', 'freckles'),
  'The Heir to a Moon': S('egg', 'bored', 'up', 'duck', 'wave', 'crown', 'cape', '#c9a227', 'dog'),
  'The Engineer': S('square', 'wide', 'worried', 'grin', 'messy', 'goggles', 'zip', '#d28a2c', 'wrench', 'smudge'),
  'The Time Traveller': S('long', 'wide', 'up', 'gasp', 'afro', 'top', 'scarf', '#4a7a8a', 'watch', 'goggles-hat')
};

const SKIN = ['#f6d2b8', '#e8b48f', '#c98e64', '#a46a45', '#6e4529'];
const HAIR = ['#2a1a14', '#5a3420', '#a0522d', '#d9a441', '#1d1d24', '#b33b2e', '#d8d2c8'];
const DARK = '#22100f';
const idx = <T>(a: readonly T[], i: number): T => a[Math.abs(i) % a.length] as T;
function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) { h ^= c.codePointAt(0) ?? 0; h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function backdrop(theme: ThemeKey | 'none', id: string): string {
  if (theme === 'owl') return `<rect width="120" height="150" fill="#1f1830"/><g fill="#e9b949" opacity=".22">${[-60, -36, -12, 12, 36, 60].map(a => `<path d="M60 150 L${60 + Math.tan((a - 6) * Math.PI / 180) * 160} -10 L${60 + Math.tan((a + 6) * Math.PI / 180) * 160} -10Z"/>`).join('')}</g><g fill="none" stroke="#e9b949" stroke-width="2" opacity=".55"><path d="M10 150 A50 50 0 0 1 110 150"/><path d="M-10 150 A70 70 0 0 1 130 150"/></g><circle cx="60" cy="52" r="36" fill="url(#${id}h)"/>`;
  if (theme === 'pines') return `<rect width="120" height="150" fill="#6e2f24"/><path d="M0 0 H120 V150 H0Z" fill="none"/><rect x="14" y="8" width="92" height="84" rx="4" fill="#20324d"/><path d="M14 70 L40 46 L62 64 L86 38 L106 56 V92 H14Z" fill="#c9d8e6"/><path d="M14 84 Q60 74 106 86 V92 H14Z" fill="#f4f8fb"/><g fill="#fff">${[[24, 18], [44, 30], [70, 16], [92, 26], [30, 40], [98, 44], [56, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g><path d="M60 8 V92 M14 50 H106" stroke="#4a1f18" stroke-width="4"/><rect x="14" y="8" width="92" height="84" rx="4" fill="none" stroke="#4a1f18" stroke-width="5"/><rect x="8" y="90" width="104" height="6" rx="2" fill="#8a4a32"/><circle cx="60" cy="52" r="36" fill="url(#${id}h)"/>`;
  if (theme === 'star') return `<rect width="120" height="150" fill="#120d2e"/><circle cx="100" cy="28" r="18" fill="#e2745b"/><ellipse cx="100" cy="28" rx="30" ry="5" fill="none" stroke="#f6d7a7" stroke-width="2" opacity=".8" transform="rotate(-18 100 28)"/><g fill="#fff">${[[12, 14], [30, 34], [8, 60], [24, 90], [104, 70], [112, 100], [70, 10], [46, 18], [90, 120]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 1.6 : 1}"/>`).join('')}</g><circle cx="60" cy="52" r="36" fill="url(#${id}h)"/>`;
  return `<rect width="120" height="150" fill="#3b0f1d"/><circle cx="60" cy="52" r="36" fill="url(#${id}h)"/>`;
}

function headShape(head: Head, skin: string): string {
  switch (head) {
    case 'long': return `<ellipse cx="60" cy="52" rx="19" ry="27" fill="${skin}"/>`;
    case 'square': return `<path d="M39 40 Q39 25 60 25 Q81 25 81 40 V62 Q81 78 60 79 Q39 78 39 62Z" fill="${skin}"/>`;
    case 'wide': return `<ellipse cx="60" cy="54" rx="25" ry="23" fill="${skin}"/>`;
    case 'egg': return `<path d="M60 26 Q81 26 80 50 Q78 76 60 78 Q42 76 40 50 Q39 26 60 26Z" fill="${skin}"/>`;
    default: return `<ellipse cx="60" cy="52" rx="22" ry="25" fill="${skin}"/>`;
  }
}

function hairBack(h: Hair, c: string): string {
  if (h === 'long' || h === 'wave') return `<path d="M36 50 Q34 22 60 21 Q86 22 84 50 L88 96 Q74 102 60 100 Q46 102 32 96Z" fill="${c}"/>`;
  if (h === 'afro') return `<circle cx="60" cy="40" r="32" fill="${c}"/>`;
  if (h === 'pony') return `<path d="M80 34 Q98 40 92 70 Q86 60 80 46Z" fill="${c}"/>`;
  if (h === 'bun') return `<circle cx="60" cy="20" r="9" fill="${c}"/>`;
  return '';
}

function hairFront(h: Hair, c: string): string {
  switch (h) {
    case 'short': return `<path d="M38 46 Q36 22 60 22 Q84 22 82 46 Q76 32 60 32 Q44 32 38 46Z" fill="${c}"/>`;
    case 'slick': return `<path d="M38 44 Q38 21 62 22 Q82 24 82 44 Q70 28 48 34 Q41 36 38 44Z" fill="${c}"/><path d="M50 28 Q64 24 76 32" fill="none" stroke="#fff" stroke-width="1.6" opacity=".35"/>`;
    case 'bob': return `<path d="M35 60 Q32 21 60 20 Q88 21 85 60 L78 60 Q80 34 60 33 Q42 34 42 60Z" fill="${c}"/>`;
    case 'finger': return `<path d="M37 52 Q34 21 60 21 Q86 21 83 52 Q80 38 70 34 Q66 40 58 34 Q52 40 44 36 Q39 42 37 52Z" fill="${c}"/>`;
    case 'wave': case 'long': case 'pony': return `<path d="M37 48 Q36 21 60 21 Q84 21 83 48 Q74 30 56 33 Q44 35 37 48Z" fill="${c}"/>`;
    case 'curly': return [38, 46, 54, 62, 70, 78, 42, 74, 58].map((x, i) => `<circle cx="${x}" cy="${i > 5 ? 34 : i === 8 ? 21 : 27 - (i % 2) * 3}" r="8" fill="${c}"/>`).join('');
    case 'bun': return `<path d="M38 44 Q37 23 60 23 Q83 23 82 44 Q74 32 60 32 Q46 32 38 44Z" fill="${c}"/>`;
    case 'spiky': return `<path d="M38 44 L36 26 L46 32 L48 16 L56 28 L62 12 L66 28 L76 16 L76 32 L86 26 L82 44 Q72 34 60 34 Q48 34 38 44Z" fill="${c}"/>`;
    case 'pomp': return `<path d="M38 44 Q34 26 46 18 Q62 8 82 20 Q88 30 82 44 Q76 30 60 31 Q46 32 38 44Z" fill="${c}"/><path d="M48 18 Q64 12 78 22" fill="none" stroke="#fff" stroke-width="1.6" opacity=".35"/>`;
    case 'afro': return '';
    case 'messy': return `<path d="M37 46 Q34 20 60 20 Q88 20 83 46 L78 36 L74 42 L68 32 L62 40 L56 32 L50 40 L44 34Z" fill="${c}"/>`;
    default: return `<path d="M48 30 Q56 26 64 28" fill="none" stroke="#fff" stroke-width="2" opacity=".35"/>`;
  }
}

function eyes(e: Eyes, skin: string): string {
  const L = 51, R = 69, y = 51;
  const dot = (x: number) => `<circle cx="${x}" cy="${y}" r="2.9" fill="${DARK}"/><circle cx="${x + 1}" cy="${y - 1}" r=".9" fill="#fff"/>`;
  const white = (x: number, px: number, r = 4.6) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.9}" fill="#fff"/><circle cx="${x + px}" cy="${y}" r="2.3" fill="${DARK}"/>`;
  switch (e) {
    case 'side': return white(L, 2.2) + white(R, 2.2);
    case 'wink': return dot(L) + `<path d="M${R - 4} ${y} Q${R} ${y - 4} ${R + 4} ${y}" fill="none" stroke="${DARK}" stroke-width="2.2" stroke-linecap="round"/>`;
    case 'bored': return [L, R].map(x => `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="4" fill="#fff"/><circle cx="${x}" cy="${y + 1}" r="2.2" fill="${DARK}"/><path d="M${x - 5} ${y - 4.5} H${x + 5} V${y} H${x - 5}Z" fill="${skin}"/><path d="M${x - 5} ${y} H${x + 5}" stroke="${DARK}" stroke-width="1.8"/>`).join('');
    case 'wide': return white(L, 0, 5.4) + white(R, 0, 5.4);
    case 'narrow': return [L, R].map(x => `<path d="M${x - 4.5} ${y} H${x + 4.5}" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/><circle cx="${x + 1}" cy="${y}" r="1.4" fill="${DARK}"/>`).join('');
    case 'happy': return [L, R].map(x => `<path d="M${x - 4} ${y + 1} Q${x} ${y - 4} ${x + 4} ${y + 1}" fill="none" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/>`).join('');
    case 'closed': return [L, R].map(x => `<path d="M${x - 4} ${y - 1} Q${x} ${y + 3} ${x + 4} ${y - 1}" fill="none" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/>`).join('');
    case 'shades': return `<rect x="42" y="${y - 5}" width="16" height="10" rx="3" fill="${DARK}"/><rect x="62" y="${y - 5}" width="16" height="10" rx="3" fill="${DARK}"/><path d="M58 ${y - 2} H62" stroke="${DARK}" stroke-width="2"/>`;
    case 'patch': return dot(R) + `<ellipse cx="${L}" cy="${y}" rx="6.5" ry="5.5" fill="${DARK}"/><path d="M36 40 L84 58" stroke="${DARK}" stroke-width="1.6"/>`;
    case 'robot': return `<rect x="45" y="${y - 4}" width="12" height="8" rx="2" fill="#4fd1ff"/><rect x="63" y="${y - 4}" width="12" height="8" rx="2" fill="#4fd1ff"/><rect x="47" y="${y - 2}" width="4" height="4" fill="#fff" opacity=".7"/><rect x="65" y="${y - 2}" width="4" height="4" fill="#fff" opacity=".7"/>`;
    case 'sparkle': return [L, R].map(x => `<circle cx="${x}" cy="${y}" r="3.6" fill="${DARK}"/><circle cx="${x + 1.3}" cy="${y - 1.3}" r="1.3" fill="#fff"/><circle cx="${x - 1.2}" cy="${y + 1.4}" r=".7" fill="#fff"/>`).join('');
    default: return dot(L) + dot(R);
  }
}

function brows(b: Brows, c: string): string {
  const w = (x1: number, y1: number, x2: number, y2: number) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>`;
  switch (b) {
    case 'up': return w(46, 41, 56, 39) + w(64, 39, 74, 41);
    case 'angry': return w(46, 40, 56, 44) + w(64, 44, 74, 40);
    case 'worried': return w(46, 43, 56, 39) + w(64, 39, 74, 43);
    case 'one': return w(46, 44, 56, 44) + w(64, 39, 74, 36);
    case 'none': return '';
    default: return w(46, 43, 56, 43) + w(64, 43, 74, 43);
  }
}

function mouth(m: Mouth): string {
  const y = 66;
  switch (m) {
    case 'smirk': return `<path d="M53 ${y + 1} Q62 ${y + 3} 69 ${y - 3}" fill="none" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'sneer': return `<path d="M52 ${y} Q60 ${y - 3} 70 ${y - 4} Q66 ${y + 3} 52 ${y}Z" fill="${DARK}"/><path d="M63 ${y - 3} L65 ${y} L67 ${y - 3.5}Z" fill="#fff"/>`;
    case 'duck': return `<path d="M55 ${y - 2} Q60 ${y - 6} 66 ${y - 2} Q68 ${y + 2} 66 ${y + 4} Q60 ${y + 7} 55 ${y + 4} Q53 ${y + 1} 55 ${y - 2}Z" fill="#e0457b"/><path d="M55 ${y + 1} H66" stroke="#a02a55" stroke-width="1"/>`;
    case 'grin': return `<path d="M50 ${y - 3} Q60 ${y + 9} 70 ${y - 3}Z" fill="${DARK}"/><path d="M52 ${y - 2} H68 L67 ${y + 1} H53Z" fill="#fff"/><path d="M56 ${y + 4} Q60 ${y + 2} 64 ${y + 4}" fill="#e86a6a"/>`;
    case 'gasp': return `<ellipse cx="60" cy="${y + 1}" rx="4.5" ry="6" fill="${DARK}"/><ellipse cx="60" cy="${y + 4}" rx="3" ry="2" fill="#e86a6a"/>`;
    case 'frown': return `<path d="M53 ${y + 3} Q60 ${y - 3} 67 ${y + 3}" fill="none" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'flat': return `<path d="M54 ${y} H66" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/>`;
    case 'lips': return `<path d="M52 ${y - 1} Q57 ${y - 5} 60 ${y - 2} Q63 ${y - 5} 68 ${y - 1} Q60 ${y + 6} 52 ${y - 1}Z" fill="#c0392b"/><path d="M56 ${y - 2} Q58 ${y - 3} 59 ${y - 2}" stroke="#fff" stroke-width="1" opacity=".6"/>`;
    case 'whistle': return `<circle cx="63" cy="${y}" r="3" fill="none" stroke="${DARK}" stroke-width="2.4"/>`;
    case 'toothy': return `<path d="M50 ${y - 4} Q60 ${y + 10} 70 ${y - 4}Z" fill="#fff" stroke="${DARK}" stroke-width="2"/><path d="M56 ${y - 3} V${y + 2} M60 ${y - 3} V${y + 3} M64 ${y - 3} V${y + 2}" stroke="#ddd" stroke-width="1"/>`;
    case 'grill': return `<rect x="51" y="${y - 3}" width="18" height="6" rx="1.5" fill="#9aa3b5"/><path d="M55 ${y - 3} V${y + 3} M60 ${y - 3} V${y + 3} M65 ${y - 3} V${y + 3}" stroke="#e0e6f0" stroke-width="1"/>`;
    default: return `<path d="M53 ${y - 1} Q60 ${y + 5} 67 ${y - 1}" fill="none" stroke="${DARK}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
}

function extras(x: string, hair: string): string {
  switch (x) {
    case 'moustache': return `<path d="M50 61 Q55 56 60 60 Q65 56 70 61 Q65 60 60 62 Q55 60 50 61Z" fill="${hair}"/>`;
    case 'handlebar': return `<path d="M47 58 Q50 63 55 60 Q58 57 60 60 Q62 57 65 60 Q70 63 73 58 Q72 64 65 63 Q62 63 60 62 Q58 63 55 63 Q48 64 47 58Z" fill="${hair}"/>`;
    case 'pencil-tache': return `<path d="M52 61 H58 M62 61 H68" stroke="${hair}" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'goatee': return `<path d="M56 72 Q60 84 64 72Z" fill="${hair}"/><path d="M51 61 Q60 57 69 61" fill="none" stroke="${hair}" stroke-width="2.2"/>`;
    case 'beard': return `<path d="M38 56 Q40 84 60 86 Q80 84 82 56 Q78 70 70 72 Q60 76 50 72 Q42 70 38 56Z" fill="${hair}"/>`;
    case 'stubble': return `<path d="M42 64 Q46 80 60 81 Q74 80 78 64 Q74 74 60 75 Q46 74 42 64Z" fill="#000" opacity=".14"/>`;
    case 'sideburns': return `<rect x="38" y="44" width="5" height="16" rx="2" fill="${hair}"/><rect x="77" y="44" width="5" height="16" rx="2" fill="${hair}"/>`;
    case 'jowls': return `<path d="M40 60 Q42 76 52 78 M80 60 Q78 76 68 78" fill="none" stroke="#000" stroke-width="1.4" opacity=".2"/>`;
    case 'mole': return `<circle cx="70" cy="62" r="1.4" fill="${DARK}"/>`;
    case 'freckles': return [46, 49, 52, 68, 71, 74].map((fx, i) => `<circle cx="${fx}" cy="${59 + (i % 2) * 2}" r=".9" fill="#a0522d" opacity=".6"/>`).join('');
    case 'tan': return `<path d="M42 46 H78 V56 H42Z" fill="#fff" opacity=".18"/>`;
    case 'glasses': return `<circle cx="51" cy="51" r="7.5" fill="#fff" fill-opacity=".15" stroke="${DARK}" stroke-width="2"/><circle cx="69" cy="51" r="7.5" fill="#fff" fill-opacity=".15" stroke="${DARK}" stroke-width="2"/><path d="M58.5 51 H61.5" stroke="${DARK}" stroke-width="2"/>`;
    case 'smudge': return `<ellipse cx="72" cy="62" rx="6" ry="2.6" fill="#3a2a1a" opacity=".45"/>`;
    case 'shades-up': return `<rect x="42" y="25" width="15" height="8" rx="3" fill="${DARK}"/><rect x="63" y="25" width="15" height="8" rx="3" fill="${DARK}"/><path d="M57 28 H63" stroke="${DARK}" stroke-width="2"/>`;
    case 'goggles-up': return `<path d="M36 32 Q60 24 84 32" fill="none" stroke="${DARK}" stroke-width="3"/><rect x="44" y="23" width="32" height="12" rx="6" fill="#ff9f43" stroke="#fff" stroke-width="2"/>`;
    case 'goggles-hat': return `<circle cx="50" cy="24" r="5" fill="#f2c46d" stroke="#7a5c1e" stroke-width="2"/><circle cx="62" cy="24" r="5" fill="#f2c46d" stroke="#7a5c1e" stroke-width="2"/>`;
    case 'antenna': return `<path d="M60 26 V12" stroke="#9aa3b5" stroke-width="2.4"/><circle cx="60" cy="11" r="3.5" fill="#ff4f3a"/><path d="M40 46 H80" stroke="#9aa3b5" stroke-width="1.4"/>`;
    default: return '';
  }
}

function hat(h: string, coat: string): string {
  switch (h) {
    case 'fedora': return `<path d="M26 36 Q60 26 94 36 Q92 42 60 39 Q28 42 26 36Z" fill="#2a2030"/><path d="M40 36 Q40 14 60 13 Q80 14 80 36Z" fill="#4a3b46"/><path d="M40 30 H80 V36 H40Z" fill="#b3203a"/><path d="M52 15 Q60 20 68 15" fill="none" stroke="#000" stroke-width="1.6" opacity=".35"/>`;
    case 'trilby': return `<path d="M30 38 Q60 30 90 38 Q86 42 60 40 Q34 42 30 38Z" fill="#7d6a52"/><path d="M42 38 Q42 18 60 17 Q78 18 78 38Z" fill="#9c8566"/><path d="M42 32 H78 V38 H42Z" fill="#3a2b20"/>`;
    case 'top': return `<path d="M28 30 Q60 23 92 30 Q90 35 60 33 Q30 35 28 30Z" fill="${DARK}"/><rect x="42" y="0" width="36" height="30" rx="2" fill="${DARK}"/><rect x="42" y="21" width="36" height="6" fill="#b3203a"/>`;
    case 'cloche': return `<path d="M34 48 Q31 18 60 17 Q89 18 86 48 Q60 38 34 48Z" fill="#6b3a4a"/><path d="M36 43 Q60 35 84 43" fill="none" stroke="#f2c46d" stroke-width="3"/><circle cx="78" cy="36" r="4.5" fill="#f2c46d"/>`;
    case 'feather': return `<path d="M36 36 Q60 26 84 36" fill="none" stroke="#1d1a2e" stroke-width="4.5"/><circle cx="74" cy="32" r="4" fill="#f2c46d"/><path d="M74 31 Q84 8 98 2 Q90 18 76 32Z" fill="#fff" stroke="#e0d0c6" stroke-width="1"/>`;
    case 'headband': return `<path d="M37 38 Q60 30 83 38" fill="none" stroke="#ff4f3a" stroke-width="5.5"/>`;
    case 'pillbox': return `<rect x="46" y="14" width="30" height="13" rx="4" fill="#b3203a" transform="rotate(-10 61 20)"/><path d="M46 23 Q61 29 76 18" fill="none" stroke="#f2c46d" stroke-width="2.4"/>`;
    case 'cap': return `<path d="M37 36 Q37 14 60 14 Q83 14 83 36Z" fill="${coat}"/><path d="M34 36 H86 Q84 43 60 42 Q36 43 34 36Z" fill="${DARK}"/><circle cx="60" cy="25" r="5" fill="#f2c46d"/>`;
    case 'goggles': return `<path d="M36 34 Q60 26 84 34" fill="none" stroke="${DARK}" stroke-width="4"/><circle cx="50" cy="31" r="8" fill="#7fd0ff" stroke="#e8e4f2" stroke-width="3.5"/><circle cx="70" cy="31" r="8" fill="#7fd0ff" stroke="#e8e4f2" stroke-width="3.5"/><path d="M46 28 L50 25" stroke="#fff" stroke-width="1.8"/>`;
    case 'beanie': return `<path d="M35 42 Q34 12 60 12 Q86 12 85 42Z" fill="#ff4f3a"/><rect x="33" y="35" width="54" height="10" rx="5" fill="#c8301f"/><circle cx="60" cy="10" r="7" fill="#fbefe9"/>`;
    case 'chef': return `<path d="M40 36 H80 V26 Q94 22 86 10 Q80 0 68 6 Q60 -3 52 6 Q40 0 34 10 Q26 22 40 26Z" fill="#fff" stroke="#e0dad0" stroke-width="1.2"/><path d="M40 31 H80" stroke="#e0dad0" stroke-width="1.2"/>`;
    case 'helmet': return `<path d="M33 46 Q32 10 60 10 Q88 10 87 46Z" fill="#f2c21b"/><path d="M33 44 H87" stroke="#c99a12" stroke-width="4.5"/><circle cx="60" cy="19" r="6" fill="#fff6c2" stroke="#c99a12" stroke-width="2.4"/>`;
    case 'star': return `<path d="M74 22 L76.5 28 L83 28 L78 32 L80 38 L74 34.5 L68 38 L70 32 L65 28 L71.5 28Z" fill="#f2c46d" stroke="#b8862b" stroke-width="1"/>`;
    case 'mirror': return `<path d="M36 36 Q60 28 84 36" fill="none" stroke="#e8e4f2" stroke-width="3.5"/><circle cx="60" cy="29" r="7" fill="#d6e8ff" stroke="#9aa3b5" stroke-width="2.4"/>`;
    case 'visor': return `<path d="M36 38 Q60 32 84 38" fill="none" stroke="#2d8a4b" stroke-width="3"/><path d="M34 40 Q60 30 86 40 L82 50 Q60 42 38 50Z" fill="#3fbf6a" opacity=".75"/><path d="M38 41 Q60 33 82 41" stroke="#fff" stroke-width="1.6" fill="none" opacity=".6"/>`;
    case 'bandana': return `<path d="M36 42 Q35 16 60 16 Q85 16 84 42 Q60 34 36 42Z" fill="#b3203a"/>${[[48, 26], [64, 22], [72, 32], [54, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#fff"/>`).join('')}<path d="M83 38 L96 44 L88 50Z" fill="#b3203a"/>`;
    case 'leaves': return `<path d="M40 28 Q34 16 46 12 Q48 22 40 28Z M70 20 Q72 8 84 10 Q82 20 70 20Z M54 18 Q54 6 64 6 Q64 16 54 18Z" fill="#5aa83a"/><path d="M46 12 L42 26 M84 10 L72 19 M64 6 L56 17" stroke="#3a7a22" stroke-width="1"/>`;
    case 'crown': return `<path d="M40 28 L42 8 L51 19 L60 3 L69 19 L78 8 L80 28Z" fill="#f2c46d" stroke="#b8862b" stroke-width="1.8"/><circle cx="60" cy="17" r="3" fill="#ff4f3a"/><circle cx="49" cy="22" r="2" fill="#4fd1ff"/><circle cx="71" cy="22" r="2" fill="#4fd1ff"/>`;
    default: return '';
  }
}

function neckwear(n: string, coat: string): string {
  switch (n) {
    case 'bowtie': return `<path d="M60 92 L49 86 L49 98Z M60 92 L71 86 L71 98Z" fill="${['#1d1a2e', '#2f2f3a', '#2a2a33'].includes(coat) ? '#ff4f3a' : DARK}"/><circle cx="60" cy="92" r="3" fill="${DARK}"/><path d="M48 84 L60 92 L72 84" fill="none" stroke="#fff" stroke-width="2.5"/>`;
    case 'pearls': return [44, 49, 54, 60, 66, 71, 76].map((x, i) => `<circle cx="${x}" cy="${90 + (3 - Math.abs(i - 3)) * 1.6}" r="2.6" fill="#fff" stroke="#e6d6cc" stroke-width=".7"/>`).join('');
    case 'tie': return `<path d="M42 84 L60 104 L78 84" fill="#f4efe8"/><path d="M57 88 H63 L65 112 L60 118 L55 112Z" fill="#c0392b"/>`;
    case 'boa': return `<path d="M30 92 Q45 80 60 94 Q75 80 90 92" fill="none" stroke="#ff8fb1" stroke-width="11" stroke-linecap="round" stroke-dasharray="2 5"/>`;
    case 'trench': return `<path d="M42 84 L56 116 L52 84Z M78 84 L64 116 L68 84Z" fill="#00000033"/>`;
    case 'medal': return `<path d="M56 88 L60 104 L64 88" fill="none" stroke="#2d5aa8" stroke-width="4"/><circle cx="60" cy="110" r="7" fill="#f2c46d" stroke="#b8862b" stroke-width="1.6"/><path d="M60 106 L61.5 109 L65 109 L62 111 L63 114 L60 112 L57 114 L58 111 L55 109 L58.5 109Z" fill="#b8862b"/>`;
    case 'collar': return `<path d="M44 84 L60 96 L76 84 L72 82 L60 90 L48 82Z" fill="#fff"/>`;
    case 'cape': return `<path d="M48 84 L60 100 L72 84Z" fill="#fff"/>`;
    case 'gold': return `<path d="M42 88 H78" stroke="#f2c46d" stroke-width="3"/>${[[52, 100], [68, 100], [52, 112], [68, 112]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="#f2c46d"/>`).join('')}`;
    case 'zip': return `<path d="M60 88 V150" stroke="#fff" stroke-width="2" opacity=".6"/><path d="M44 84 Q60 92 76 84" fill="none" stroke="#000" stroke-width="2.4" opacity=".2"/>`;
    case 'puffer': return `<path d="M20 104 Q60 94 100 104 M18 118 Q60 108 102 118 M18 132 Q60 122 102 132" fill="none" stroke="#fff" stroke-width="2.4" opacity=".5"/>`;
    case 'turtle': return `<rect x="47" y="76" width="26" height="13" rx="5" fill="${coat}"/><path d="M47 81 H73 M47 85 H73" stroke="#000" stroke-width="1" opacity=".15"/>`;
    case 'chefcoat': return `${[[52, 100], [68, 100], [52, 114], [68, 114]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="#c9c3b6"/>`).join('')}<path d="M46 84 L60 94 L74 84" fill="none" stroke="#c9c3b6" stroke-width="2.4"/><path d="M48 88 L46 100 L58 96Z" fill="#c0392b"/>`;
    case 'crystal': return `<path d="M48 84 Q60 96 72 84" fill="none" stroke="#8a6a3a" stroke-width="1.2"/><path d="M60 94 L64 100 L60 108 L56 100Z" fill="#b49cff"/>`;
    case 'hivis': return `<path d="M18 112 H102 M36 84 L36 150 M84 84 L84 150" stroke="#d0d6dc" stroke-width="5"/>`;
    case 'scarf': return `<path d="M44 82 Q60 94 76 82 L76 92 Q60 104 44 92Z" fill="#c0392b"/><path d="M68 92 L74 120 L62 120Z" fill="#c0392b"/><path d="M46 87 H74" stroke="#fff" stroke-width="2" opacity=".6"/>`;
    case 'labcoat': return `<path d="M46 84 L60 110 L74 84" fill="#9ec7e8"/><path d="M46 84 L52 150 M74 84 L68 150" stroke="#cfc9bd" stroke-width="2"/><rect x="70" y="112" width="12" height="9" rx="1" fill="none" stroke="#cfc9bd" stroke-width="1.6"/>`;
    default: return '';
  }
}

/** A raised hand holding a prop, at the viewer's right, so it shows in the round crop too. */
function prop(p: Prop, skin: string, coat: string): string {
  const hand = `<circle cx="96" cy="112" r="7" fill="${skin}"/><path d="M91 108 Q96 104 101 108" fill="none" stroke="#000" stroke-width="1" opacity=".2"/>`;
  const arm = (c: string) => `<path d="M80 150 Q82 122 90 112 L102 114 Q98 130 100 150Z" fill="${c}"/><path d="M80 150 Q82 122 90 112" fill="none" stroke="#000" stroke-width="2" opacity=".15"/>`;
  const items: Record<Prop, string> = {
    trumpet: `<path d="M96 110 L86 72" stroke="#e9b949" stroke-width="5"/><path d="M80 52 L92 56 L86 74 L76 70Z" fill="#e9b949"/><ellipse cx="78" cy="58" rx="9" ry="12" fill="#f6d27a" stroke="#c99a12" stroke-width="2" transform="rotate(20 78 58)"/>`,
    champagne: `<path d="M96 108 V88" stroke="#e8e4f2" stroke-width="2"/><path d="M88 66 H104 L100 88 H92Z" fill="#f6e3a1" stroke="#e8e4f2" stroke-width="1.5"/><circle cx="95" cy="74" r="1.2" fill="#fff"/><circle cx="98" cy="80" r="1" fill="#fff"/>`,
    flask: `<rect x="88" y="84" width="18" height="26" rx="4" fill="#b8c0cc" stroke="#7a8494" stroke-width="1.5"/><rect x="93" y="78" width="8" height="7" rx="1" fill="#7a8494"/><path d="M92 92 H102" stroke="#fff" stroke-width="2" opacity=".5"/>`,
    mic: `<path d="M96 110 L92 84" stroke="#3a3a46" stroke-width="5"/><ellipse cx="91" cy="76" rx="7" ry="10" fill="#c0c4d6" stroke="#8a8fa8" stroke-width="1.5"/><path d="M85 74 H97 M85 79 H97" stroke="#8a8fa8" stroke-width="1"/>`,
    magnifier: `<path d="M98 112 L90 92" stroke="#6b4a2a" stroke-width="5" stroke-linecap="round"/><circle cx="86" cy="80" r="12" fill="#d6ecff" fill-opacity=".6" stroke="#c99a12" stroke-width="3.5"/><path d="M80 75 Q83 71 88 71" stroke="#fff" stroke-width="2" fill="none"/>`,
    shaker: `<path d="M88 108 L90 78 H104 L106 108Z" fill="#d8dde6" stroke="#9aa3b5" stroke-width="1.5"/><path d="M90 78 Q97 66 104 78Z" fill="#c0c7d4"/><rect x="95" y="64" width="4" height="6" fill="#9aa3b5"/>`,
    notepad: `<rect x="84" y="84" width="22" height="28" rx="2" fill="#fff" stroke="#c9c3b6" stroke-width="1.5" transform="rotate(-10 95 98)"/><path d="M88 92 H102 M88 98 H102 M88 104 H98" stroke="#9aa3b5" stroke-width="1.4" transform="rotate(-10 95 98)"/><path d="M104 80 L110 104" stroke="#f2c46d" stroke-width="3"/>`,
    trophy: `<path d="M86 74 H106 Q106 94 96 96 Q86 94 86 74Z" fill="#f2c46d" stroke="#b8862b" stroke-width="1.5"/><path d="M86 78 Q78 78 80 86 Q82 90 87 88 M106 78 Q114 78 112 86 Q110 90 105 88" fill="none" stroke="#b8862b" stroke-width="2"/><rect x="93" y="96" width="6" height="8" fill="#b8862b"/><rect x="88" y="104" width="16" height="5" rx="1" fill="#7a5c1e"/>`,
    tray: `<path d="M74 104 H118" stroke="#7a4a2a" stroke-width="4" stroke-linecap="round"/><rect x="80" y="94" width="8" height="10" rx="1" fill="#ff4f3a"/><rect x="90" y="92" width="8" height="12" rx="1" fill="#f2c46d"/><rect x="100" y="95" width="8" height="9" rx="1" fill="#4fd1ff"/>`,
    flag: `<path d="M96 112 V58" stroke="#7a5c1e" stroke-width="3"/><circle cx="96" cy="57" r="2.4" fill="#f2c46d"/><path d="M97 60 L120 68 L97 78Z" fill="#c0392b"/><path d="M104 66 L105.3 68.6 L108 69 L106 70.8 L106.5 73.5 L104 72.2 L101.5 73.5 L102 70.8 L100 69 L102.7 68.6Z" fill="#fff"/>`,
    wand: `<path d="M98 112 L84 72" stroke="${DARK}" stroke-width="4.5" stroke-linecap="round"/><path d="M85 75 L83 70" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><g fill="#f2c46d"><path d="M78 60 L80 65 L85 66 L80 68 L78 73 L76 68 L71 66 L76 65Z"/><circle cx="90" cy="60" r="1.6"/><circle cx="72" cy="76" r="1.4"/></g>`,
    keys: `<circle cx="96" cy="96" r="9" fill="none" stroke="#c99a12" stroke-width="2.5"/><path d="M90 102 L84 116 M98 104 L100 120 M103 100 L110 112" stroke="#f2c46d" stroke-width="3" stroke-linecap="round"/>`,
    whistle: `<path d="M96 110 L94 92" stroke="#ff4f3a" stroke-width="2"/><rect x="86" y="80" width="18" height="11" rx="5" fill="#d8dde6" stroke="#9aa3b5" stroke-width="1.5"/><rect x="100" y="81" width="9" height="5" fill="#d8dde6" stroke="#9aa3b5" stroke-width="1.2"/>`,
    phone: `<rect x="86" y="72" width="20" height="36" rx="4" fill="${DARK}"/><rect x="88" y="76" width="16" height="27" rx="2" fill="#ff8fb1"/><path d="M92 86 Q96 82 100 86 Q96 92 92 86Z" fill="#fff"/>`,
    cash: `${[-20, -5, 10].map(a => `<rect x="86" y="74" width="16" height="30" rx="2" fill="#7bbf6a" stroke="#3a7a22" stroke-width="1.2" transform="rotate(${a} 96 110)"/>`).join('')}<circle cx="96" cy="88" r="4" fill="none" stroke="#3a7a22" stroke-width="1.4"/>`,
    cleaver: `<path d="M98 112 L96 96" stroke="#6b4a2a" stroke-width="6" stroke-linecap="round"/><path d="M84 66 H108 V96 H88 Q84 82 84 66Z" fill="#d8dde6" stroke="#9aa3b5" stroke-width="1.5"/><circle cx="102" cy="72" r="2.2" fill="#9aa3b5"/><path d="M86 70 V90" stroke="#fff" stroke-width="2" opacity=".6"/>`,
    thermo: `<rect x="92" y="66" width="8" height="40" rx="4" fill="#fff" stroke="#9aa3b5" stroke-width="1.5"/><rect x="94.5" y="80" width="3" height="22" fill="#4fd1ff"/><circle cx="96" cy="104" r="6" fill="#4fd1ff" stroke="#9aa3b5" stroke-width="1.5"/>`,
    medal: `<path d="M96 110 L96 92" stroke="#2d5aa8" stroke-width="4"/><circle cx="96" cy="82" r="11" fill="#f2c46d" stroke="#b8862b" stroke-width="2"/><text x="96" y="87" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" font-size="12" fill="#7a5c1e">1</text>`,
    briefcase: `<rect x="80" y="96" width="32" height="24" rx="3" fill="#5a3a26" stroke="#3a2416" stroke-width="1.5"/><path d="M90 96 V90 H102 V96" fill="none" stroke="#3a2416" stroke-width="3"/><rect x="93" y="104" width="6" height="4" fill="#f2c46d"/>`,
    board: `<rect x="98" y="40" width="16" height="90" rx="8" fill="#ff4f3a" transform="rotate(12 106 85)"/><path d="M100 60 L112 62 M98 100 L110 102" stroke="#fff" stroke-width="3" transform="rotate(12 106 85)"/>`,
    crystal: `<path d="M96 70 L106 84 L96 106 L86 84Z" fill="#b49cff" stroke="#7a5cd6" stroke-width="1.5"/><path d="M96 70 L96 106 M86 84 H106" stroke="#fff" stroke-width="1" opacity=".6"/><g fill="#fff"><circle cx="82" cy="72" r="1.4"/><circle cx="110" cy="76" r="1.2"/></g>`,
    shovel: `<path d="M96 112 L92 70" stroke="#7a4a2a" stroke-width="4.5"/><path d="M84 52 H100 L98 72 Q92 76 86 72Z" fill="#9aa3b5" stroke="#5a6272" stroke-width="1.5"/><path d="M86 66 Q92 64 98 66" stroke="#fff" stroke-width="2" opacity=".7"/>`,
    pen: `<path d="M98 112 L84 70" stroke="#1d1a2e" stroke-width="5" stroke-linecap="round"/><path d="M84 70 L82 62 L88 68Z" fill="#f2c46d"/><path d="M102 64 Q110 58 112 66 Q108 72 100 70" fill="none" stroke="#1d1a2e" stroke-width="1.4" opacity=".6"/>`,
    oldkey: `<path d="M96 110 L92 78" stroke="#c99a12" stroke-width="4"/><circle cx="91" cy="70" r="7" fill="none" stroke="#c99a12" stroke-width="4"/><path d="M94 100 H102 M95 106 H100" stroke="#c99a12" stroke-width="3"/>`,
    tablet: `<rect x="82" y="76" width="28" height="36" rx="3" fill="#2d3b66"/><rect x="85" y="79" width="22" height="28" rx="1" fill="#7fd0ff"/><path d="M88 86 H104 M88 92 H100 M88 98 H104" stroke="#fff" stroke-width="1.6"/>`,
    teacup: `<path d="M76 104 H116" stroke="#d8dde6" stroke-width="4" stroke-linecap="round"/><path d="M86 90 H102 Q102 102 94 102 Q86 102 86 90Z" fill="#fff" stroke="#c9c3b6" stroke-width="1.5"/><path d="M102 93 Q108 94 102 99" fill="none" stroke="#c9c3b6" stroke-width="2"/><path d="M90 84 Q92 80 90 76 M96 84 Q98 80 96 76" stroke="#fff" stroke-width="1.5" fill="none" opacity=".7"/>`,
    pick: `<path d="M98 112 L86 68" stroke="#7a4a2a" stroke-width="5" stroke-linecap="round"/><path d="M70 72 Q86 58 106 64 Q88 66 70 72Z" fill="#9aa3b5" stroke="#5a6272" stroke-width="1.5"/>`,
    gavel: `<path d="M98 112 L88 82" stroke="#7a4a2a" stroke-width="5" stroke-linecap="round"/><rect x="74" y="66" width="28" height="14" rx="3" fill="#a0522d" transform="rotate(-18 88 73)"/><rect x="74" y="66" width="5" height="14" fill="#f2c46d" transform="rotate(-18 88 73)"/>`,
    syringe: `<path d="M98 112 L86 74" stroke="#9aa3b5" stroke-width="2"/><rect x="84" y="78" width="10" height="26" rx="2" fill="#e8f7ff" stroke="#9aa3b5" stroke-width="1.5" transform="rotate(-18 89 91)"/><rect x="86" y="90" width="6" height="12" fill="#7fe08a" transform="rotate(-18 89 91)"/><path d="M84 76 L80 64" stroke="#9aa3b5" stroke-width="1.5"/>`,
    cards: `${[-28, -14, 0, 14, 28].map((a, i) => `<rect x="88" y="70" width="16" height="24" rx="2" fill="#fff" stroke="#c9c3b6" stroke-width="1" transform="rotate(${a} 96 108)"/><circle cx="96" cy="78" r="2.6" fill="${i % 2 ? '#c0392b' : DARK}" transform="rotate(${a} 96 108)"/>`).join('')}`,
    hook: `<rect x="90" y="100" width="12" height="12" rx="2" fill="#5a3a26"/><path d="M96 100 V84 Q96 72 86 74 Q80 76 82 84" fill="none" stroke="#c0c4d6" stroke-width="4" stroke-linecap="round"/>`,
    plant: `<path d="M86 96 H106 L102 116 H90Z" fill="#c96b2c"/><path d="M96 96 Q90 80 80 76 Q90 74 96 90 Q98 72 106 66 Q106 80 98 94" fill="#5aa83a"/><path d="M96 96 Q100 84 110 82 Q106 92 97 96" fill="#7bc95a"/>`,
    dog: `<ellipse cx="96" cy="100" rx="12" ry="9" fill="#f4efe8"/><circle cx="96" cy="86" r="9" fill="#f4efe8"/><ellipse cx="88" cy="82" rx="3.5" ry="6" fill="#d9c2a0" transform="rotate(-20 88 82)"/><ellipse cx="104" cy="82" rx="3.5" ry="6" fill="#d9c2a0" transform="rotate(20 104 82)"/><circle cx="93" cy="86" r="1.4" fill="${DARK}"/><circle cx="99" cy="86" r="1.4" fill="${DARK}"/><circle cx="96" cy="90" r="1.6" fill="${DARK}"/><path d="M90 76 L93 70 L96 75 L99 70 L102 76Z" fill="#f2c46d"/>`,
    wrench: `<path d="M98 112 L88 80" stroke="#9aa3b5" stroke-width="6" stroke-linecap="round"/><path d="M80 66 Q84 60 90 62 L88 70 L94 72 L96 66 Q100 72 96 78 Q90 82 84 78 Q78 74 80 66Z" fill="#9aa3b5" stroke="#5a6272" stroke-width="1.2"/>`,
    watch: `<path d="M96 110 Q90 96 94 88" fill="none" stroke="#c99a12" stroke-width="1.6" stroke-dasharray="2 2"/><circle cx="94" cy="78" r="11" fill="#f2c46d" stroke="#b8862b" stroke-width="2"/><circle cx="94" cy="78" r="8" fill="#fff"/><path d="M94 78 V72 M94 78 L98 80" stroke="${DARK}" stroke-width="1.6" stroke-linecap="round"/>`
  };
  return arm(coat) + items[p] + hand;
}

export interface PortraitOpts { theme?: ThemeKey; full?: boolean; guilty?: boolean; ghost?: boolean }

/** One illustrated character. `full` gives the half-body card (3:4); otherwise a round crop of the same drawing. */
export function portrait(title: string, name: string, o: PortraitOpts = {}): string {
  const sp = SPECS[title] ?? S('round', 'dot', 'flat', 'smile', 'short', '', '', '#8a2a3c', 'champagne');
  const h = hash(name + title);
  const robot = sp.eyes === 'robot';
  const skin = robot ? '#cfd6e2' : idx(SKIN, h);
  const hairC = idx(HAIR, h >>> 3);
  const browC = hairC === '#d8d2c8' ? '#8a847c' : hairC;
  const id = `p${h.toString(36)}${o.full ? 'f' : 'c'}${o.guilty ? 'g' : ''}${o.ghost ? 'x' : ''}`;
  const mouthKind: Mouth = o.guilty && !robot && sp.mouth !== 'sneer' ? 'smirk' : sp.mouth;
  const eyeKind: Eyes = o.ghost ? 'closed' : o.guilty && (sp.eyes === 'dot' || sp.eyes === 'happy' || sp.eyes === 'sparkle' || sp.eyes === 'wide') ? 'side' : sp.eyes;
  const vb = o.full ? '0 0 120 150' : '14 12 92 92';
  let s = `<svg viewBox="${vb}" class="pt" aria-hidden="true"><defs><radialGradient id="${id}h"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`;
  s += backdrop(o.theme ?? 'none', id);
  s += hairBack(sp.hair, hairC);
  if (sp.neck === 'cape') s += `<path d="M14 150 L26 96 Q60 82 94 96 L106 150Z" fill="${DARK}"/><path d="M26 98 L16 78 L40 90Z M94 98 L104 78 L80 90Z" fill="${sp.coat}"/>`;
  s += `<path d="M16 150 Q16 96 44 88 L76 88 Q104 96 104 150Z" fill="${sp.neck === 'hivis' ? '#f2c21b' : sp.coat}"/>`;
  s += `<path d="M16 150 Q18 110 34 96" fill="none" stroke="#000" stroke-width="3" opacity=".12"/>`;
  s += `<rect x="52" y="72" width="16" height="16" rx="5" fill="${skin}"/><path d="M52 80 Q60 86 68 80 V86 Q60 92 52 86Z" fill="#000" opacity=".12"/>`;
  s += neckwear(sp.neck, sp.coat);
  s += prop(sp.prop, skin, sp.neck === 'hivis' ? '#f2c21b' : sp.coat);
  s += `<ellipse cx="${sp.head === 'wide' ? 34 : 38}" cy="54" rx="4.5" ry="6.5" fill="${skin}"/><ellipse cx="${sp.head === 'wide' ? 86 : 82}" cy="54" rx="4.5" ry="6.5" fill="${skin}"/>`;
  s += headShape(sp.head, skin);
  s += `<path d="M44 70 Q60 82 76 70 Q68 80 60 80 Q52 80 44 70Z" fill="#000" opacity=".06"/>`;
  s += robot ? '' : hairFront(sp.hair, hairC);
  s += sp.eyes === 'shades' ? '' : brows(sp.brows, browC);
  s += eyes(eyeKind, skin);
  if (!robot) s += `<path d="M59 56 Q61 62 63 61" fill="none" stroke="#000" stroke-width="1.4" opacity=".25"/><circle cx="46" cy="62" r="4.5" fill="#ff6b6b" opacity=".22"/><circle cx="74" cy="62" r="4.5" fill="#ff6b6b" opacity=".22"/>`;
  s += mouth(mouthKind);
  if (sp.extra) s += extras(sp.extra, hairC);
  s += hat(sp.hat, sp.coat);
  if (o.ghost) s += `<rect width="120" height="150" fill="#1a1020" opacity=".45"/>`;
  return `${s}</svg>`;
}

/** The face-down card for hidden roles. */
export function mysteryPortrait(full = false): string {
  return `<svg viewBox="${full ? '0 0 120 150' : '14 12 92 92'}" class="pt" aria-hidden="true"><rect width="120" height="150" fill="#3b0f1d"/><circle cx="60" cy="52" r="36" fill="#5a1a2b"/><ellipse cx="60" cy="50" rx="21" ry="25" fill="#22100f"/><path d="M16 150 Q16 96 44 88 L76 88 Q104 96 104 150Z" fill="#22100f"/><text x="60" y="62" text-anchor="middle" font-family="DM Serif Display,Georgia,serif" font-size="34" fill="#f2c46d">?</text></svg>`;
}
