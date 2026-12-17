#!/usr/bin/env node
// Builds public/: the marketing site and the tools (deckwright/site/build.ts), plus shop.js wired into
// both tools so their Buy button talks to this server. The tools carry the hook themselves
// (window.DeckwrightPayments in app/main.ts and sheds/app/main.ts); this only adds the script tag.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '../../../shared/build.ts';
import { assertNoPlaceholders, requireDeploySite, type DeployedSite } from '../../domain.ts';
import { config } from '../src/config.ts';

const HERE = path.join(import.meta.dirname, '..');
const DW = path.join(HERE, '..');
const OUT = config.publicDir;
const deploy = process.argv.includes('--deploy');
const siteOutIdx = process.argv.indexOf('--site-out');
const siteOut = siteOutIdx >= 0 ? process.argv[siteOutIdx + 1] : undefined;

if (siteOutIdx >= 0 && !siteOut) {
  console.error('--site-out requires a file path');
  process.exit(1);
}
if (siteOut && !deploy) {
  console.error('--site-out can only be used with --deploy');
  process.exit(1);
}

let deploySite: DeployedSite | null = null;
if (deploy) {
  try {
    deploySite = requireDeploySite();
  } catch (err) {
    fs.rmSync(OUT, { recursive: true, force: true });
    if (siteOut) fs.rmSync(siteOut, { force: true });
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

execFileSync(process.execPath, [path.join(DW, 'site/build.ts')], { cwd: path.join(DW, '..'), stdio: ['ignore', 'inherit', 'inherit'] });
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(DW, 'site/dist'), OUT, { recursive: true });

function tag(file: string, before: string): void {
  const p = path.join(OUT, 'app', file);
  const s = fs.readFileSync(p, 'utf8');
  const anchor = `<script src="${before}"></script>`;
  if (!s.includes(anchor)) { console.error(`${file}: ${anchor} not found`); process.exit(1); }
  fs.writeFileSync(p, s.replace(anchor, `<script src="shop.js"></script>\n${anchor}`));
}
tag('index.html', fs.readFileSync(path.join(OUT, 'app/index.html'), 'utf8').includes('<script src="prefill.js"></script>') ? 'prefill.js' : 'main.js');
tag('sheds.html', 'sheds.js');
await bundle({ entry: path.join(HERE, 'client/shop.ts'), outFile: path.join(OUT, 'app/shop.js') });
for (const f of ['main.js', 'sheds.js', 'pdffont.js']) if (!fs.existsSync(path.join(OUT, 'app', f))) { console.error('missing', f); process.exit(1); }

if (deploy && deploySite) {
  if (siteOut) {
    fs.mkdirSync(path.dirname(siteOut), { recursive: true });
    fs.writeFileSync(siteOut, JSON.stringify({ domain: deploySite.domain, checked: deploySite.checked }, null, 2) + '\n');
  }
  try {
    const targets = siteOut ? [OUT, siteOut] : [OUT];
    const baseDir = siteOut ? path.dirname(siteOut) : HERE;
    assertNoPlaceholders(targets, baseDir);
  } catch (err) {
    fs.rmSync(OUT, { recursive: true, force: true });
    if (siteOut) fs.rmSync(siteOut, { force: true });
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

console.log('built', OUT);
