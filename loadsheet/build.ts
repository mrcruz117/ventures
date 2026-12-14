import fs from 'node:fs';
import path from 'node:path';
import { bundle, emptyDir } from '../shared/build.ts';

const ROOT = import.meta.dirname;
const OUT = path.join(ROOT, 'dist');
emptyDir(OUT);
await bundle({ entry: path.join(ROOT, 'src/main.ts'), outFile: path.join(OUT, 'main.js'), minify: true });
fs.copyFileSync(path.join(ROOT, 'src/index.html'), path.join(OUT, 'index.html'));
console.log('built', OUT);
