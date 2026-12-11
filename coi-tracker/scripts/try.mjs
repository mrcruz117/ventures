import { extractPdf } from '../src/extract.js';
import fs from 'node:fs';
for (const f of process.argv.slice(2)) console.log(f, JSON.stringify(await extractPdf(fs.readFileSync(f)), null, 1));
