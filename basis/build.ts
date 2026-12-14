import fs from 'node:fs';
import path from 'node:path';
import { bundle, emptyDir } from '../shared/build.ts';

const ROOT = import.meta.dirname;
const OUT = path.join(ROOT, 'dist');
const sample = fs.readFileSync(path.join(ROOT, 'tests/fixtures/sample-notice.txt'), 'utf8');
emptyDir(OUT);
await bundle({ entry: path.join(ROOT, 'app/main.ts'), outFile: path.join(OUT, 'main.js'), define: { SAMPLE_TEXT: JSON.stringify(sample) } });
fs.copyFileSync(path.join(ROOT, 'app/index.html'), path.join(OUT, 'index.html'));
console.log('built', OUT);
