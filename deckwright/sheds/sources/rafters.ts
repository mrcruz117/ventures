import fs from 'node:fs';

const SPACING = [12, 16, 19.2, 24];
const ROW = /^\s*(Douglas fir-larch|Hem-fir|Southern pine|Spruce-pine-fir)\s+(SS|#1|#2|#3)\s+(.*)$/;

export function parse(file: string, start: number, end: number): Record<string, Record<string, string[]>> {
  const lines = fs.readFileSync(file, 'utf8').split('\n').slice(start - 1, end - 1);
  const out: Record<string, Record<string, string[]>> = {};
  const count = new Map<string, number>();
  for (const l of lines) {
    const m = ROW.exec(l);
    if (!m) continue;
    const [, species, grade, rest] = m;
    const vals = (rest.match(/Note b|\d+\s?-\s?\d+/g) ?? []).map((v) => v.replace(/ /g, ''));
    const k = species + '|' + grade, i = count.get(k) ?? 0;
    count.set(k, i + 1);
    if (grade !== '#2') continue;
    (out[species] ??= {})[String(SPACING[i])] = vals;
  }
  return out;
}

if (process.argv[1] === import.meta.filename) {
  const [file, a, b] = process.argv.slice(2);
  console.log(JSON.stringify(parse(file, Number(a), Number(b))));
}
