import { readFileSync } from 'node:fs';

export const LABELS = {
  bell: 'Notifications', 'bell-ring': 'Notifications', notifications: 'Notifications',
  'circle-help': 'Help', 'help-circle': 'Help', 'question-mark-circle': 'Help', help: 'Help', 'circle-question-mark': 'Help',
  search: 'Search', 'magnifying-glass': 'Search',
  x: 'Close', close: 'Close', 'x-mark': 'Close', times: 'Close', xmark: 'Close',
  menu: 'Menu', 'bars-3': 'Menu', bars: 'Menu', hamburger: 'Menu',
  settings: 'Settings', 'cog-6-tooth': 'Settings', 'cog-8-tooth': 'Settings', cog: 'Settings', gear: 'Settings', 'settings-2': 'Settings',
  user: 'Account', 'user-circle': 'Account', 'circle-user': 'Account', 'circle-user-round': 'Account', 'user-round': 'Account',
  plus: 'Add', 'plus-circle': 'Add', 'circle-plus': 'Add', add: 'Add',
  trash: 'Delete', 'trash-2': 'Delete', delete: 'Delete',
  pencil: 'Edit', edit: 'Edit', 'edit-2': 'Edit', 'edit-3': 'Edit', 'pencil-square': 'Edit', 'square-pen': 'Edit', 'pencil-line': 'Edit', pen: 'Edit',
  'chevron-left': 'Previous', 'chevron-right': 'Next', 'arrow-left': 'Back',
  'log-out': 'Sign out', 'arrow-right-on-rectangle': 'Sign out', 'arrow-right-start-on-rectangle': 'Sign out', 'sign-out': 'Sign out',
  download: 'Download', 'arrow-down-tray': 'Download', upload: 'Upload', 'arrow-up-tray': 'Upload',
  share: 'Share', 'share-2': 'Share', filter: 'Filter', funnel: 'Filter',
  'more-horizontal': 'More options', 'more-vertical': 'More options', ellipsis: 'More options', 'ellipsis-vertical': 'More options', 'ellipsis-horizontal': 'More options',
  'ellipsis-h': 'More options', 'ellipsis-v': 'More options',
  copy: 'Copy', 'document-duplicate': 'Copy', mail: 'Email', envelope: 'Email', 'shopping-cart': 'Cart', cart: 'Cart', 'shopping-bag': 'Bag',
  heart: 'Favorite', star: 'Favorite', home: 'Home', house: 'Home', calendar: 'Calendar', refresh: 'Refresh', 'refresh-cw': 'Refresh', 'rotate-cw': 'Refresh', 'arrow-path': 'Refresh',
  printer: 'Print', print: 'Print', info: 'Information', 'information-circle': 'Information', 'circle-info': 'Information',
  sun: 'Light mode', moon: 'Dark mode', 'external-link': 'Open in new tab', link: 'Copy link',
  play: 'Play', pause: 'Pause', 'volume-2': 'Mute', 'speaker-wave': 'Mute', maximize: 'Full screen', 'maximize-2': 'Full screen', 'arrows-pointing-out': 'Full screen',
  'info-circle': 'Information', check: 'Done', 'exclamation-triangle': 'Warning', 'triangle-exclamation': 'Warning', 'triangle-alert': 'Warning', 'alert-triangle': 'Warning', flag: 'Flag',
  'sign-out-alt': 'Sign out', 'right-from-bracket': 'Sign out', 'arrow-right': 'Next', 'angle-up': 'Back to top', 'arrow-up': 'Back to top', 'chevron-up': 'Back to top',
  'angle-left': 'Previous', 'angle-right': 'Next', cogs: 'Settings', gears: 'Settings', 'user-cog': 'Account settings', comments: 'Messages', 'comment-dots': 'Messages', 'message-square': 'Messages',
  'facebook-f': 'Facebook', google: 'Google', 'x-twitter': 'X (Twitter)', 'circle-xmark': 'Close', 'times-circle': 'Close', 'x-circle': 'Close', 'circle-x': 'Close',
  'magnifying-glass-plus': 'Zoom in', 'zoom-in': 'Zoom in', 'zoom-out': 'Zoom out', 'eye': 'Show', 'eye-off': 'Hide', 'eye-slash': 'Hide', bookmark: 'Bookmark', 'thumbs-up': 'Like',
  github: 'GitHub', twitter: 'Twitter', linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube',
};

const PREFIX = /(?:^|\s)(?:lucide|feather|fa|fas|far|fal|fa-solid|fa-regular|bi|icon|ti|tabler-icon|ri|heroicon|hi)-([a-z0-9-]+)/g;
const ATTR = ['data-lucide', 'data-feather', 'data-icon', 'icon', 'name'];

let SHAPES;
const shapes = () => (SHAPES ??= JSON.parse(readFileSync(new URL('./icon-shapes.json', import.meta.url), 'utf8')));

const R = (n) => Math.round(n);
const ARITY = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
export function normPath(d = '') {
  const toks = String(d).match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || [];
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0, i = 0, cmd = null;
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    if (!cmd) break;
    const U = cmd.toUpperCase(), rel = cmd !== U, n = ARITY[U];
    if (n === undefined) break;
    if (U === 'Z') { out.push('Z'); x = sx; y = sy; cmd = null; continue; }
    const a = toks.slice(i, i + n).map(Number);
    if (a.length < n || a.some(Number.isNaN)) break;
    i += n;
    if (U === 'H') { const nx = rel ? x + a[0] : a[0]; out.push(['L', nx, y]); x = nx; }
    else if (U === 'V') { const ny = rel ? y + a[0] : a[0]; out.push(['L', x, ny]); y = ny; }
    else if (U === 'A') { const ex = rel ? x + a[5] : a[5], ey = rel ? y + a[6] : a[6]; out.push(['A', a[0], a[1], a[2], a[3], a[4], ex, ey]); x = ex; y = ey; }
    else {
      const pts = [];
      for (let k = 0; k < n; k += 2) pts.push(rel ? x + a[k] : a[k], rel ? y + a[k + 1] : a[k + 1]);
      x = pts[n - 2]; y = pts[n - 1];
      out.push([U, ...pts]);
      if (U === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; }
    }
  }
  const segs = [];
  for (let k = 0; k < out.length; k++) {
    const s = out[k];
    if (s === 'Z') { segs.push('Z'); continue; }
    const [c, ...v] = s;
    const nums = v.map(R);
    if (c === 'L' && k > 0) {
      const prev = segs[segs.length - 1];
      const end = prev && prev.split(' ').slice(-2).map(Number);
      if (end && end[0] === nums[0] && end[1] === nums[1]) continue;
    }
    segs.push(`${c}${nums.join(' ')}`);
  }
  return segs.join('');
}
const shapeOf = (tag, a) => {
  if (tag === 'path') return `p:${normPath(a.d)}`;
  if (tag === 'line') return `p:${normPath(`M${a.x1} ${a.y1}L${a.x2} ${a.y2}`)}`;
  if (tag === 'polyline' || tag === 'polygon') { const v = String(a.points || '').trim().split(/[\s,]+/); return `p:${normPath(`M${v.slice(0, 2).join(' ')}L${v.slice(2).join(' ')}${tag === 'polygon' ? 'Z' : ''}`)}`; }
  if (tag === 'circle') return `c:${[a.cx, a.cy, a.r].map((n) => R(Number(n || 0))).join(',')}`;
  if (tag === 'ellipse') return `e:${[a.cx, a.cy, a.rx, a.ry].map((n) => R(Number(n || 0))).join(',')}`;
  if (tag === 'rect') return `r:${[a.x, a.y, a.width, a.height, a.rx].map((n) => R(Number(n || 0))).join(',')}`;
  return tag;
};
export const shapeKey = (nodes) => nodes.flatMap(([tag, a]) => { const k = shapeOf(tag, a); return k.startsWith('p:') ? k.slice(2).split(/(?=M)/).map((x) => `p:${x}`) : [k]; }).sort().join('|');

const walk = (el, out = []) => { for (const c of el.children || []) if (c.type === 'tag') { out.push(c); walk(c, out); } return out; };
const SHAPE_TAGS = new Set(['path', 'circle', 'line', 'rect', 'polyline', 'polygon', 'ellipse']);

export function iconName(el) {
  for (const e of [el, ...walk(el)]) {
    const a = e.attribs || {};
    for (const k of ATTR) if (a[k] && LABELS[a[k].replace(/^(fa-|bi-|lucide-)/, '')]) return { name: a[k].replace(/^(fa-|bi-|lucide-)/, ''), how: `its ${k} attribute` };
    for (const m of (a.class || '').matchAll(PREFIX)) if (LABELS[m[1]]) return { name: m[1], how: `its "${m[0].trim()}" class` };
    const use = a.href || a['xlink:href'];
    if (e.name === 'use' && use) { const id = use.replace(/^.*#/, '').replace(/^(icon-|i-|ico-)/, ''); if (LABELS[id]) return { name: id, how: `the sprite it uses (${use})` }; }
    const t = e.name === 'title' && (e.children || []).map((c) => c.data || '').join('').trim();
    if (t) return { name: null, label: t, how: 'its <title>' };
  }
  const svg = el.name === 'svg' ? el : walk(el).find((e) => e.name === 'svg');
  if (svg) {
    const nodes = walk(svg).filter((e) => SHAPE_TAGS.has(e.name)).map((e) => [e.name, e.attribs || {}]);
    const hit = nodes.length && shapes()[shapeKey(nodes)];
    if (hit) return { name: hit, how: `its drawing matches the "${hit}" icon` };
  }
  return null;
}

export function iconLabel(el) {
  const n = iconName(el);
  if (!n) return null;
  return { label: n.label || LABELS[n.name], how: n.how };
}
