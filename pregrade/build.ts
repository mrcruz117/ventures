import fs from 'node:fs';
import path from 'node:path';
import { bundle, emptyDir, inlineScript } from '../shared/build.ts';
import { SCANS } from './src/fixtures/scans.ts';

const ROOT = import.meta.dirname;
const OUT = path.join(ROOT, 'dist');

const scans = Object.fromEntries(SCANS.map((s) => [s.id, `data:image/jpeg;base64,${fs.readFileSync(path.join(ROOT, 'fixtures/scans', `${s.id}.jpg`)).toString('base64')}`]));

emptyDir(OUT);
const js = await bundle({ entry: path.join(ROOT, 'debug/main.ts'), outFile: path.join(OUT, 'main.js'), minify: process.env['PREGRADE_MINIFY'] !== '0', define: { __SCANS__: JSON.stringify(scans) } });
fs.rmSync(path.join(OUT, 'main.js'));
const html = fs.readFileSync(path.join(ROOT, 'debug/index.html'), 'utf8').replace('<!--JS-->', () => inlineScript(js));
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`pregrade debug page: dist/index.html, ${(html.length / 1024).toFixed(0)} KB`);
