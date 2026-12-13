import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocument } from 'htmlparser2';
import { LABELS, shapeKey } from '../src/icons.js';

const dirs = process.argv.slice(2);
const SHAPE = new Set(['path', 'circle', 'line', 'rect', 'polyline', 'polygon', 'ellipse']);
const walk = (el, out = []) => { for (const c of el.children || []) if (c.type === 'tag') { out.push(c); walk(c, out); } return out; };
const map = {}, clash = new Set();
for (const dir of dirs) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) {
    const name = f.replace(/\.svg$/, '');
    if (!LABELS[name]) continue;
    const nodes = walk(parseDocument(readFileSync(join(dir, f), 'utf8'), { xmlMode: true })).filter((e) => SHAPE.has(e.name)).map((e) => [e.name, e.attribs]);
    const k = shapeKey(nodes);
    if (map[k] && LABELS[map[k]] !== LABELS[name]) clash.add(k);
    else map[k] ??= name;
  }
}
for (const k of clash) delete map[k];
writeFileSync(new URL('../src/icon-shapes.json', import.meta.url), JSON.stringify(map) + '\n');
console.log(Object.keys(map).length, 'shapes,', clash.size, 'dropped as ambiguous');
