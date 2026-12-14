// Builds the intake tool with a client's finished interview as its sample.
//   node intake/app/build.ts                       Marea → intake/app/index.html
//   node intake/app/build.ts <client dir> <blurb> <kind> <out.html>
//   node intake/app/build.ts --linden               Linden → dist/linden/intake.html
import fs from 'node:fs';
import path from 'node:path';

const HERE = import.meta.dirname;
const STUDIO = path.join(HERE, '../..');

interface Turn { role: string; who: string }
type FileInfo = { name: string; rows: number; cols: number } | { name: string; kb: number };

export function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false, started = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
      continue;
    }
    if (c === '"') { q = true; started = true; }
    else if (c === ',') { row.push(cell); cell = ''; started = true; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.push(started || cell ? [...row, cell] : []);
      row = []; cell = ''; started = false;
    } else { cell += c; started = true; }
  }
  if (started || cell) rows.push([...row, cell]);
  return rows;
}

const pyRound = (x: number): number => {
  const f = Math.floor(x), d = x - f;
  return d > 0.5 ? f + 1 : d < 0.5 ? f : f % 2 === 0 ? f : f + 1;
};

function sampleData(dir: string, { textName, allCsv = false }: { textName?: string; allCsv?: boolean } = {}) {
  const read = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const replay = read<Turn[]>('intake-replay.json');
  const spec = read<{ business: { name: string } }>('intake-spec.json');
  const tickets = read<unknown[]>('tickets.json');
  const files: FileInfo[] = [];
  for (const f of fs.readdirSync(path.join(dir, 'files')).sort()) {
    const p = path.join(dir, 'files', f);
    if (allCsv || f.endsWith('.csv')) {
      const rows = csvRows(fs.readFileSync(p, 'utf8'));
      files.push({ name: f, rows: rows.length - 1, cols: rows[0].length });
    } else files.push({ name: textName ?? f, kb: pyRound(fs.statSync(p).size / 1024) });
  }
  const room: string[] = [];
  for (const t of replay) if (t.role !== 'ai' && !room.includes(t.who)) room.push(t.who);
  const js = JSON.stringify({ replay, spec, tickets, files, room }).replace(/</g, '\\u003c');
  return { js, name: spec.business.name };
}

const SRC = (): string => fs.readFileSync(path.join(HERE, 'src.html'), 'utf8');

export function buildMarea(out = path.join(HERE, 'index.html')): number {
  const { js } = sampleData(path.join(STUDIO, 'clients/marea'), { textName: 'Website text' });
  const html = SRC().replaceAll('__MAREA__', () => js);
  fs.writeFileSync(out, html);
  return html.length;
}

export function buildSample(dir: string, blurb: string, kind: string, out: string): number {
  const { js, name } = sampleData(dir);
  let src = SRC();
  const swaps: [string, string][] = [
    ['Marea, a two-location restaurant group. 2-minute replay.', blurb + ' 2-minute replay.'],
    ['fictional restaurant.', 'fictional ' + kind + '.'], ['restaurant intake.', kind + ' intake.'],
    ['the Marea sample', 'the ' + name + ' sample'], ['The Marea sample', 'The ' + name + ' sample'],
    ['finished Marea intake', 'finished ' + name + ' intake'], ["||'Marea'", '||' + JSON.stringify(name)],
  ];
  for (const [a, b] of swaps) src = src.replaceAll(a, () => b);
  fs.writeFileSync(out, src.replaceAll('__MAREA__', () => js));
  return src.length;
}

export function buildLinden(out = path.join(STUDIO, 'dist/linden/intake.html')): number {
  const { js } = sampleData(path.join(STUDIO, 'clients/linden'), { allCsv: true });
  const html = SRC().replaceAll('__MAREA__', () => js).replaceAll('the Marea sample', 'the sample').replaceAll('finished Marea intake', 'finished intake');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  return html.length;
}

if (process.argv[1] === import.meta.filename) {
  const a = process.argv.slice(2);
  if (a[0] === '--linden') console.log('ok', buildLinden(a[1]));
  else if (a.length >= 4) console.log('ok', a[3], buildSample(a[0].replace(/\/$/, ''), a[1], a[2], a[3]));
  else console.log('ok', buildMarea(a[0]));
}
