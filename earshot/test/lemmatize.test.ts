import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, lemmatize } from '../src/lemmatize.ts';

const lemmas = (word: string) => {
  const a = analyze(word);
  return a.kind === 'lemma' ? a.lemmas.join('+') : 'unknown';
};

const FIXTURE = readFileSync(new URL('fixtures/forms-es.tsv', import.meta.url), 'utf8')
  .trim()
  .split('\n')
  .map((line) => line.split('\t') as [string, string]);

test('the form fixture covers 300+ inflected forms, including every required paradigm', () => {
  assert.ok(FIXTURE.length >= 300, `${FIXTURE.length} forms`);
  const expected = new Set(FIXTURE.flatMap(([, want]) => want.split('|').flatMap((w) => w.split('+'))));
  for (const lemma of ['ser', 'ir', 'tener', 'hacer', 'poder', 'decir', 'hablar', 'comer', 'vivir', 'lo', 'me', 'se', 'el', 'a', 'de']) {
    assert.ok(expected.has(lemma), lemma);
  }
});

test('every fixture form gets its lemma', () => {
  const wrong = FIXTURE.filter(([form, want]) => !want.split('|').includes(lemmas(form))).map(([form, want]) => `${form}: want ${want}, got ${lemmas(form)}`);
  assert.deepEqual(wrong, []);
});

test('contractions and enclitic pronouns split into every lemma they carry', () => {
  assert.equal(lemmas('al'), 'a+el');
  assert.equal(lemmas('del'), 'de+el');
  assert.equal(lemmas('dámelo'), 'dar+me+lo');
  assert.equal(lemmas('decírselo'), 'decir+se+lo');
  assert.equal(lemmas('vámonos'), 'ir+nos');
});

test('nouns that look like a verb plus a pronoun stay nouns', () => {
  for (const [form, lemma] of [['parte', 'parte'], ['caros', 'caro'], ['carteles', 'cartel'], ['mentirosos', 'mentiroso'], ['bárbaros', 'bárbaro']] as const) {
    assert.equal(lemmas(form), lemma);
  }
});

test('words outside the table are reported unknown, not guessed', () => {
  assert.equal(lemmas('guesthouse'), 'unknown');
  assert.equal(lemmas('xyzzy'), 'unknown');
});

test('tokens keep their surface form, case and sentence position', () => {
  const tokens = lemmatize('¿Dónde está Inés? Ella no está.');
  assert.deepEqual(
    tokens.map((t) => [t.form, t.capitalized, t.sentenceStart]),
    [['Dónde', true, true], ['está', false, false], ['Inés', true, false], ['Ella', true, true], ['no', false, false], ['está', false, false]],
  );
});

test('the same text always lemmatizes the same way', () => {
  const text = 'Fue al faro, dímelo, porque sé que vino ayer.';
  assert.deepEqual(lemmatize(text), lemmatize(text));
});
