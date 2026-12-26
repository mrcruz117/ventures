import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

export type Analysis = { kind: 'lemma'; lemmas: readonly string[] } | { kind: 'unknown' };

export type Token = {
  form: string;
  capitalized: boolean;
  sentenceStart: boolean;
  analysis: Analysis;
};

export type Lexicon = {
  fixed: ReadonlyMap<string, readonly string[]>;
  forms: ReadonlyMap<string, readonly string[]>;
  verbs: ReadonlySet<string>;
};

const DATA = new URL('../data/', import.meta.url);
const WORD = /[\p{L}]+/gu;
const SENTENCE_END = /[.!?¡¿…:]/;
const ENCLITIC_LAST = ['los', 'las', 'les', 'nos', 'me', 'te', 'se', 'os', 'lo', 'la', 'le'];
const ENCLITIC_FIRST = ['nos', 'me', 'te', 'se', 'os'];
const GERUND = /(ando|iendo|yendo)$/;
const THIRD_PERSON = new Set(['lo', 'la', 'los', 'las', 'le', 'les']);
const UNACCENT: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };
const CLITIC_LEMMA: Record<string, string> = { la: 'lo', las: 'lo', los: 'lo', les: 'le' };

let cached: Lexicon | undefined;

export function loadLexicon(): Lexicon {
  if (cached) return cached;
  const fixed = new Map<string, string[]>();
  for (const line of readFileSync(new URL('fixed-forms-es.tsv', DATA), 'utf8').split('\n')) {
    const [form, lemmas] = line.split('\t');
    if (form && lemmas) fixed.set(form, lemmas.split(' '));
  }
  const forms = new Map<string, string[]>();
  const verbs = new Set<string>();
  const claim = (form: string, lemma: string) => {
    const list = forms.get(form);
    if (!list) forms.set(form, [lemma]);
    else if (!list.includes(lemma)) list.push(lemma);
  };
  const table = gunzipSync(readFileSync(new URL('lemmas-es.tsv.gz', DATA))).toString('utf8');
  for (const line of table.split('\n')) {
    const [lemma, list] = line.split('\t');
    if (!lemma || list === undefined) continue;
    claim(lemma, lemma);
    for (const form of list.split(' ')) {
      if (!form) continue;
      claim(form, lemma);
      if (GERUND.test(form)) verbs.add(lemma);
    }
  }
  cached = { fixed, forms, verbs };
  return cached;
}

function unaccent(word: string): string {
  return word.replace(/[áéíóú]/g, (c) => UNACCENT[c] ?? c);
}

function verbStem(stem: string, clitic: string, lex: Lexicon): string | undefined {
  const tries = [stem, unaccent(stem)];
  if (clitic === 'nos') tries.push(stem + 's', unaccent(stem) + 's');
  if (clitic === 'os') tries.push(stem + 'd', unaccent(stem) + 'd');
  for (const t of tries) {
    const verb = lex.forms.get(t)?.find((lemma) => lex.verbs.has(lemma));
    if (verb) return verb;
  }
  return undefined;
}

type Split = { lemmas: string[]; nonFinite: boolean };

const NON_FINITE = /ndo$/;

function split(stem: string, verb: string, clitics: string[]): Split {
  const infinitive = clitics.length === 1 ? stem === verb : stem !== verb && unaccent(stem) === verb;
  return { lemmas: [verb, ...clitics.map((c) => CLITIC_LEMMA[c] ?? c)], nonFinite: infinitive || NON_FINITE.test(unaccent(stem)) };
}

function withEnclitics(word: string, lex: Lexicon): Split | undefined {
  for (const last of ENCLITIC_LAST) {
    if (!word.endsWith(last) || word.length <= last.length + 1) continue;
    const rest = word.slice(0, -last.length);
    const one = verbStem(rest, last, lex);
    if (one) return split(rest, one, [last]);
    for (const first of ENCLITIC_FIRST) {
      if (!rest.endsWith(first) || rest.length <= first.length + 1) continue;
      if (first === last || !(THIRD_PERSON.has(last) || first === 'se')) continue;
      const stem = rest.slice(0, -first.length);
      const two = verbStem(stem, first, lex);
      if (two) return split(stem, two, [first, last]);
    }
  }
  return undefined;
}

export function analyze(word: string, lex: Lexicon = loadLexicon()): Analysis {
  const lower = word.toLowerCase();
  const fixed = lex.fixed.get(lower);
  if (fixed) return { kind: 'lemma', lemmas: fixed };
  const enclitic = withEnclitics(lower, lex);
  if (enclitic?.nonFinite) return { kind: 'lemma', lemmas: enclitic.lemmas };
  const lemma = lex.forms.get(lower)?.[0];
  if (lemma) return { kind: 'lemma', lemmas: [lemma] };
  if (enclitic) return { kind: 'lemma', lemmas: enclitic.lemmas };
  if (lower.endsWith('mente') && lex.forms.has(lower.slice(0, -5))) return { kind: 'lemma', lemmas: [lower] };
  return { kind: 'unknown' };
}

export function lemmatize(text: string, lex: Lexicon = loadLexicon()): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  let sentenceStart = true;
  for (const match of text.matchAll(WORD)) {
    const form = match[0];
    if (SENTENCE_END.test(text.slice(last, match.index))) sentenceStart = true;
    tokens.push({ form, capitalized: form[0] !== form[0]?.toLowerCase(), sentenceStart, analysis: analyze(form, lex) });
    sentenceStart = false;
    last = match.index + form.length;
  }
  return tokens;
}
