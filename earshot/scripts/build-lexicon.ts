import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const LEMMAS = 'https://raw.githubusercontent.com/michmech/lemmatization-lists/master/lemmatization-es.txt';
const FREQUENCY = 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt';
const OUT = new URL('../data/lemmas-es.tsv.gz', import.meta.url);
const WORD = /^[a-záéíóúüñ]+$/;

async function text(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.text()).replace(/^\uFEFF/, '');
}

const frequency = new Map<string, number>();
for (const line of (await text(FREQUENCY)).split(/\r?\n/)) {
  const [word, count] = line.split(' ');
  if (word && count) frequency.set(word, Number(count));
}

const forms = new Map<string, Set<string>>();
for (const line of (await text(LEMMAS)).split(/\r?\n/)) {
  const [lemma, form] = line.split('\t');
  if (!lemma || !form || !WORD.test(lemma) || !WORD.test(form)) continue;
  const set = forms.get(lemma) ?? new Set<string>();
  set.add(form);
  forms.set(lemma, set);
}

const ranked = [...forms.keys()].sort((a, b) => (frequency.get(b) ?? 0) - (frequency.get(a) ?? 0) || (a < b ? -1 : a > b ? 1 : 0));
const body = ranked.map((lemma) => `${lemma}\t${[...(forms.get(lemma) ?? [])].sort().join(' ')}`).join('\n') + '\n';
writeFileSync(OUT, gzipSync(Buffer.from(body, 'utf8'), { level: 9 }));
console.log(`wrote ${ranked.length} lemmas to ${OUT.pathname}`);
