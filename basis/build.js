const fs=require('fs'),path=require('path');
const d=__dirname;
const src=fs.readFileSync(path.join(d,'app/index.src.html'),'utf8');
const txt=fs.readFileSync(path.join(d,'tests/fixtures/sample-notice.txt'),'utf8');
const out=src.replace('/*SAMPLE_TEXT*/""',JSON.stringify(txt).replace(/</g,'\\u003c'));
fs.mkdirSync(path.join(d,'dist'),{recursive:true});
fs.writeFileSync(path.join(d,'dist/index.html'),out);
for(const f of ['engine.js','parse.js','packet.js'])fs.copyFileSync(path.join(d,'app',f),path.join(d,'dist',f));
console.log('built',out.length);
