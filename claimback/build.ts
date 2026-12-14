import fs from 'node:fs';
import path from 'node:path';
import { bundleText, emptyDir, inlineScript } from '../shared/build.ts';

const ROOT = import.meta.dirname;
const OUT = process.env.CLAIMBACK_OUT ?? path.join(ROOT, 'dist');
const api = process.env.CLAIMBACK_API ?? '';
emptyDir(OUT);
const js = await bundleText(path.join(ROOT, 'src/main.ts'), true);
const html = fs
  .readFileSync(path.join(ROOT, 'src/index.html'), 'utf8')
  .replace('%API%', api.replace(/"/g, ''))
  .replace('<script src="main.js"></script>', () => inlineScript(js));
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('built', path.join(OUT, 'index.html'), api ? `api ${api}` : 'local unlock');
