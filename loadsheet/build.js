#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'dist');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of ['index.html', 'engine.js', 'pdf.js']) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
fs.copyFileSync(path.join(__dirname, '../shared/vendor/jspdf-2.5.1.umd.min.js'), path.join(OUT, 'jspdf.umd.min.js'));
console.log('built', OUT);
