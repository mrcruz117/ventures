import { readFileSync } from 'node:fs';
import type { Episode } from './episode.ts';
import { lemmatize, loadLexicon, type Lexicon, type Token } from './lemmatize.ts';

export const RULES = { minCoverage: 0.95, maxNewLemmas: 8, minUses: 3 } as const;

export type NewLemma = { lemma: string; count: number; inTable: boolean };

export type GateReport = {
  episode: string;
  tokens: number;
  known: number;
  properNouns: number;
  coverage: number;
  newLemmas: NewLemma[];
  checks: { coverage: boolean; newLemmaCount: boolean; repetition: boolean };
  pass: boolean;
};

const WORD = /[\p{L}]+/gu;

export function episodeTexts(episode: Episode): string[] {
  const texts: string[] = [];
  for (const scene of episode.scenes) {
    for (const line of scene.lines) texts.push(line.text);
    if ('choice' in scene.then) for (const reply of scene.then.choice.replies) texts.push(reply.text);
  }
  return texts;
}

function nameParts(episode: Episode): string[][] {
  return [...episode.cast.map((m) => m.name), ...episode.properNouns].map((name) => name.match(WORD) ?? []);
}

function nameMask(tokens: readonly Token[], names: readonly string[][]): boolean[] {
  const capitalizedParts = new Set(names.flat().filter((part) => part[0] !== part[0]?.toLowerCase()));
  const mask = tokens.map((t) => capitalizedParts.has(t.form) || (t.capitalized && !t.sentenceStart));
  for (const parts of names) {
    for (let i = 0; i + parts.length <= tokens.length; i++) {
      if (!parts.every((part, j) => tokens[i + j]?.form === part)) continue;
      for (let j = 0; j < parts.length; j++) mask[i + j] = true;
    }
  }
  return mask;
}

export function readKnownWords(file: string): Set<string> {
  return new Set(
    readFileSync(file, 'utf8')
      .split('\n')
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w !== '' && !w.startsWith('#')),
  );
}

export function gate(episode: Episode, known: ReadonlySet<string>, lex: Lexicon = loadLexicon()): GateReport {
  const names = nameParts(episode);
  const counts = new Map<string, NewLemma>();
  let tokens = 0;
  let knownTokens = 0;
  let properNouns = 0;
  for (const text of episodeTexts(episode)) {
    const textTokens = lemmatize(text, lex);
    const isName = nameMask(textTokens, names);
    for (const [i, token] of textTokens.entries()) {
      if (isName[i]) {
        properNouns++;
        continue;
      }
      tokens++;
      const inTable = token.analysis.kind === 'lemma';
      const lemmas = token.analysis.kind === 'lemma' ? token.analysis.lemmas : [token.form.toLowerCase()];
      const unknown = lemmas.filter((l) => !known.has(l));
      if (unknown.length === 0) knownTokens++;
      for (const lemma of unknown) {
        const entry = counts.get(lemma) ?? { lemma, count: 0, inTable };
        entry.count++;
        counts.set(lemma, entry);
      }
    }
  }
  const newLemmas = [...counts.values()].sort((a, b) => b.count - a.count || a.lemma.localeCompare(b.lemma, 'es'));
  const coverage = tokens === 0 ? 1 : knownTokens / tokens;
  const checks = {
    coverage: coverage >= RULES.minCoverage,
    newLemmaCount: newLemmas.length <= RULES.maxNewLemmas,
    repetition: newLemmas.every((l) => l.count >= RULES.minUses),
  };
  return {
    episode: episode.id,
    tokens,
    known: knownTokens,
    properNouns,
    coverage,
    newLemmas,
    checks,
    pass: checks.coverage && checks.newLemmaCount && checks.repetition,
  };
}

const pct = (n: number) => `${(Math.floor(n * 1000) / 10).toFixed(1)}%`;

export function formatReport(r: GateReport): string {
  const rarely = r.newLemmas.filter((l) => l.count < RULES.minUses);
  const out = [
    `${r.episode}: ${r.pass ? 'PASS' : 'FAIL'}`,
    `  coverage   ${pct(r.coverage)} (${r.known}/${r.tokens} tokens known, ${r.properNouns} names left out)  need ≥ ${pct(RULES.minCoverage)}  ${r.checks.coverage ? 'ok' : 'FAIL'}`,
    `  new lemmas ${r.newLemmas.length}  need ≤ ${RULES.maxNewLemmas}  ${r.checks.newLemmaCount ? 'ok' : 'FAIL'}`,
    `  each new lemma used ≥ ${RULES.minUses} times  ${r.checks.repetition ? 'ok' : `FAIL (${rarely.map((l) => l.lemma).join(', ')})`}`,
  ];
  if (r.newLemmas.length > 0) {
    out.push('  new lemmas:');
    for (const l of r.newLemmas) out.push(`    ${l.lemma.padEnd(16)} ×${l.count}${l.inTable ? '' : '  (unknown to the table)'}`);
  }
  return out.join('\n');
}
