import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { install } from '../tools/install.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'demo/out');
const SITE = process.env.DECKWRIGHT_SITE || path.join(ROOT, '../deckwright/site/dist');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'core'), { recursive: true });
fs.cpSync(path.join(ROOT, 'board'), OUT, { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'core'))) fs.copyFileSync(path.join(ROOT, 'core', f), path.join(OUT, 'core', f));
fs.cpSync(path.join(ROOT, 'demo/src/ads'), path.join(OUT, 'ads'), { recursive: true });

const brief = read('products/deckwright/brief.json');
const pages = install(SITE, path.join(OUT, 'site'), brief, { send: 'function(e){try{parent.postMessage({rw:e},"*")}catch(x){}};window.RW.allowBots=true' });
const worlds = {
  pay: { label: 'Ads that pay', data: read('products/deckwright/rehearsal.json') },
  lose: { label: 'Ads that lose money', data: read('products/deckwright/rehearsal-losing.json') },
};
const tl = read('products/tractline/launch.json');
fs.copyFileSync(path.join(ROOT, 'products/tractline/shot.jpg'), path.join(OUT, 'ads/tractline.jpg'));
fs.copyFileSync(path.join(ROOT, 'products/tractline/shot-square.jpg'), path.join(OUT, 'ads/tractline-sq.jpg'));
const products = [
  { id: 'deckwright', kind: 'site', pages, worlds, brief },
  { id: 'tractline', kind: 'made', siteImg: 'ads/tractline.jpg', adImg: 'ads/tractline-sq.jpg', brief: { ...tl, site: { ...tl.site, productUrl: tl.productUrl }, goalWord: 'deeds plotted' } },
];
const data = `export const PRODUCTS = ${JSON.stringify(products)};
export const TRACKER = ${JSON.stringify(fs.readFileSync(path.join(ROOT, 'tracker/rw.js'), 'utf8'))};
`;
fs.writeFileSync(path.join(OUT, 'data.js'), data);
console.log(`demo built: ${pages} tracked pages`);
