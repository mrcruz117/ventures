#!/usr/bin/env node
'use strict';
// Builds public/: the marketing site and the tools (deckwright/site/build.ts), plus shop.js wired into
// both tools so their Buy button talks to this server. The tools carry the hook themselves
// (window.DeckwrightPayments in app/main.ts and sheds/app/main.ts); this only adds the script tag.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = path.join(__dirname, '..');
const DW = path.join(HERE, '..');
const OUT = process.env.PUBLIC_DIR || path.join(HERE, 'public');

execFileSync(process.execPath, [path.join(DW, 'site/build.ts')], { cwd: path.join(DW, '..'), stdio: ['ignore', 'inherit', 'inherit'] });
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(DW, 'site/dist'), OUT, { recursive: true });

function tag(file, before) {
  const p = path.join(OUT, 'app', file);
  const s = fs.readFileSync(p, 'utf8');
  const anchor = `<script src="${before}"></script>`;
  if (!s.includes(anchor)) { console.error(`${file}: ${anchor} not found`); process.exit(1); }
  fs.writeFileSync(p, s.replace(anchor, `<script src="shop.js"></script>\n${anchor}`));
}
tag('index.html', fs.readFileSync(path.join(OUT, 'app/index.html'), 'utf8').includes('<script src="prefill.js"></script>') ? 'prefill.js' : 'main.js');
tag('sheds.html', 'sheds.js');
fs.copyFileSync(path.join(HERE, 'client/shop.js'), path.join(OUT, 'app/shop.js'));
for (const f of ['main.js', 'sheds.js', 'pdffont.js']) if (!fs.existsSync(path.join(OUT, 'app', f))) { console.error('missing', f); process.exit(1); }
console.log('built', OUT);
