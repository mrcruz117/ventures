import fs from 'node:fs';
import path from 'node:path';
import { bundle, emptyDir } from '../../shared/build.ts';

const ROOT = import.meta.dirname;
export const APP_DIST = path.join(ROOT, 'dist');

export async function buildApp(out = APP_DIST): Promise<string> {
  emptyDir(out);
  const SHEDS = path.join(ROOT, '../sheds/app');
  await bundle({ entry: path.join(ROOT, 'main.ts'), outFile: path.join(out, 'main.js'), minify: true });
  await bundle({ entry: path.join(SHEDS, 'main.ts'), outFile: path.join(out, 'sheds.js'), minify: true });
  for (const f of ['index.html', 'pdffont.js']) fs.copyFileSync(path.join(ROOT, f), path.join(out, f));
  fs.copyFileSync(path.join(SHEDS, 'sheds.html'), path.join(out, 'sheds.html'));
  return out;
}

if (process.argv[1] === import.meta.filename) console.log('built', await buildApp());
