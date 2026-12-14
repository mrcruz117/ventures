import fs from 'node:fs';
import path from 'node:path';
import { install } from '../tools/install.ts';
import { bundle, emptyDir } from '../../shared/build.ts';
import type { Brief } from '../core/types.ts';
import type { Site } from '../core/site.ts';
import type { World } from '../core/sim.ts';
import type { Product } from '../board/main.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'demo/out');
const SITE = process.env.DECKWRIGHT_SITE || path.join(ROOT, '../deckwright/site/dist');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

emptyDir(OUT);
fs.copyFileSync(path.join(ROOT, 'board/index.html'), path.join(OUT, 'index.html'));
fs.cpSync(path.join(ROOT, 'demo/src/ads'), path.join(OUT, 'ads'), { recursive: true });

const brief = read<Brief>('products/deckwright/brief.json');
const pages = install(SITE, path.join(OUT, 'site'), brief, { send: 'function(e){try{parent.postMessage({rw:e},"*")}catch(x){}};window.RW.allowBots=true' });
const worlds = {
  pay: { label: 'Ads that pay', data: read<World>('products/deckwright/rehearsal.json') },
  lose: { label: 'Ads that lose money', data: read<World>('products/deckwright/rehearsal-losing.json') },
};
type Launch = Omit<Brief, 'price'> & { price: number | null; productUrl: string; site: Site };
const tl = read<Launch>('products/tractline/launch.json');
fs.copyFileSync(path.join(ROOT, 'products/tractline/shot.jpg'), path.join(OUT, 'ads/tractline.jpg'));
fs.copyFileSync(path.join(ROOT, 'products/tractline/shot-square.jpg'), path.join(OUT, 'ads/tractline-sq.jpg'));
const products: Product[] = [
  { id: 'deckwright', kind: 'site', pages, worlds, brief },
  { id: 'tractline', kind: 'made', siteImg: 'ads/tractline.jpg', adImg: 'ads/tractline-sq.jpg', brief: { ...tl, site: { ...tl.site, productUrl: tl.productUrl }, goalWord: 'deeds plotted' } },
];
await bundle({ entry: path.join(ROOT, 'board/main.ts'), outFile: path.join(OUT, 'main.js'), define: { PRODUCTS: JSON.stringify(products) } });
console.log(`demo built: ${pages} tracked pages`);
