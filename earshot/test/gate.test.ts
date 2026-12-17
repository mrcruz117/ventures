import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { loadEpisode, parseEpisode, type Episode } from '../src/episode.ts';
import { formatReport, gate, readKnownWords } from '../src/gate.ts';

const fixture = (name: string) => new URL(`fixtures/${name}`, import.meta.url).pathname;
const known = readKnownWords(fixture('known-beginner.txt'));
const CLI = new URL('../src/cli.ts', import.meta.url).pathname;

function oneLiner(lines: string[], properNouns: string[] = [], castName = 'Inés'): Episode {
  return parseEpisode({
    format: 'earshot.episode/1',
    id: 'test',
    title: 'test',
    cast: [{ id: 'ines', name: castName }],
    properNouns,
    start: 'a',
    scenes: [{ id: 'a', lines: lines.map((text) => ({ speaker: 'ines', text, meaning: '-' })), then: { end: true } }],
  });
}

test('the ~90% draft fails and the report names every new lemma', () => {
  const report = gate(loadEpisode(fixture('episode-draft.json')), known);
  assert.equal(report.pass, false);
  assert.ok(report.coverage > 0.88 && report.coverage < 0.92, `coverage ${report.coverage}`);
  assert.deepEqual(report.checks, { coverage: false, newLemmaCount: false, repetition: false });
  assert.deepEqual(
    report.newLemmas.map((l) => l.lemma).sort(),
    ['averiguar', 'desaparecido', 'descansar', 'faro', 'gaveta', 'inconveniente', 'inquilino', 'llave', 'madrugada', 'posada', 'pretender', 'sustraer'],
  );
  const text = formatReport(report);
  for (const l of report.newLemmas) assert.ok(text.includes(l.lemma), l.lemma);
});

test('the repaired episode passes', () => {
  const report = gate(loadEpisode(fixture('episode-repaired.json')), known);
  assert.equal(report.pass, true, formatReport(report));
  assert.ok(report.coverage >= 0.95);
  assert.deepEqual(report.newLemmas, [
    { lemma: 'faro', count: 4, inTable: true },
    { lemma: 'llave', count: 4, inTable: true },
  ]);
});

test('character names and proper nouns do not count against coverage', () => {
  const report = gate(oneLiner(['Inés vive en Puerto Lumbre.', 'Vivo con Marisol.'], ['Puerto Lumbre']), known);
  assert.equal(report.properNouns, 4);
  assert.equal(report.tokens, 4);
  assert.equal(report.coverage, 1);
});

test('lowercase words inside a name count everywhere except inside that name', () => {
  const tiny = new Set(['venir', 'casa']);
  const apart = gate(oneLiner(['Vengo de la casa.'], [], 'María de la Cruz'), tiny);
  assert.equal(apart.coverage, 0.5);
  assert.equal(apart.pass, false);
  const named = gate(oneLiner(['María de la Cruz viene. Cruz viene.'], [], 'María de la Cruz'), tiny);
  assert.equal(named.properNouns, 5);
  assert.equal(named.coverage, 1);
});

test('a known lemma covers every inflection of it', () => {
  const report = gate(oneLiner(['Fuimos, iremos, tendríamos, hicieron, pudiste, dijeron.']), known);
  assert.equal(report.coverage, 1);
});

test('the gate fails each rule on its own', () => {
  const tooFew = gate(oneLiner(['El faro.', ...Array(40).fill('Yo como pan.')]), known);
  assert.deepEqual(tooFew.checks, { coverage: true, newLemmaCount: true, repetition: false });
  const nine = 'faro llave cajón gaviota muelle red ancla barca vela'.split(' ');
  const tooMany = gate(oneLiner([...nine.flatMap((w) => [`El ${w}.`, `El ${w}.`, `El ${w}.`]), ...Array(600).fill('Yo como pan.')]), known);
  assert.deepEqual(tooMany.checks, { coverage: true, newLemmaCount: false, repetition: true });
  const thin = gate(oneLiner(['El faro, el faro, el faro.', 'Yo como pan.']), known);
  assert.deepEqual(thin.checks, { coverage: false, newLemmaCount: true, repetition: true });
});

test('a word the table does not know is a new lemma marked unknown to the table', () => {
  const report = gate(oneLiner(['El zorblax.', 'El zorblax.', 'El zorblax.', ...Array(60).fill('Yo como pan.')]), known);
  assert.deepEqual(report.newLemmas, [{ lemma: 'zorblax', count: 3, inTable: false }]);
});

test('the command line prints the report and exits by verdict', () => {
  const pass = execFileSync('node', [CLI, fixture('episode-repaired.json'), fixture('known-beginner.txt')], { encoding: 'utf8' });
  assert.match(pass, /^s1e01: PASS/);
  const fail = spawnSync('node', [CLI, fixture('episode-draft.json'), fixture('known-beginner.txt')], { encoding: 'utf8' });
  assert.equal(fail.status, 1);
  assert.match(fail.stdout, /FAIL/);
  assert.match(fail.stdout, /sustraer/);
  const json = spawnSync('node', [CLI, fixture('episode-draft.json'), fixture('known-beginner.txt'), '--json'], { encoding: 'utf8' });
  assert.equal(JSON.parse(json.stdout).pass, false);
  const big = spawnSync('node', ['-e', `
    const { execFileSync } = require('node:child_process');
    const fs = require('node:fs');
    const e = JSON.parse(fs.readFileSync(${JSON.stringify(fixture('episode-repaired.json'))}, 'utf8'));
    e.scenes[0].lines[0].text = Array.from({ length: 3000 }, (_, i) => 'zz' + i.toString(36).replace(/[0-9]/g, (d) => 'abcdefghij'[d])).join(' ') + '.';
    fs.writeFileSync('/tmp/earshot-big-episode.json', JSON.stringify(e));
    fs.writeFileSync('/tmp/earshot-empty-known.txt', '');
  `], { encoding: 'utf8' });
  assert.equal(big.status, 0, big.stderr);
  const piped = spawnSync('bash', ['-c', `node ${CLI} /tmp/earshot-big-episode.json /tmp/earshot-empty-known.txt --json | cat`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.ok(piped.stdout.length > 65536, `${piped.stdout.length} bytes`);
  assert.ok(JSON.parse(piped.stdout).newLemmas.length > 1000);
  const broken = spawnSync('node', [CLI, fixture('broken-no-right-reply.json'), fixture('known-beginner.txt')], { encoding: 'utf8' });
  assert.equal(broken.status, 2);
  assert.match(broken.stderr, /scenes\[0\]\.then\.choice\.replies: no reply is marked right/);
});
