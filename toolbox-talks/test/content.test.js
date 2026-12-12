import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TALKS, ACTIVITIES, TRADES } from '../src/talks.js';

const OFFICIAL = /^https:\/\/(www\.osha\.gov|www\.dir\.ca\.gov|lni\.wa\.gov|www\.cdc\.gov|www\.epa\.gov|www\.ecfr\.gov)\//;

test('library has unique slugs in both languages', () => {
  const all = TALKS.flatMap((t) => [t.slug, t.slugEs]);
  assert.equal(new Set(all).size, all.length);
  for (const s of all) assert.match(s, /^[a-z0-9-]+$/);
});

for (const t of TALKS) {
  test(`talk ${t.slug}: complete, bilingual, cited`, () => {
    for (const lang of ['en', 'es']) {
      const c = t[lang];
      for (const k of ['title', 'summary', 'why']) assert.ok(c[k]?.length > 10, `${lang}.${k}`);
      assert.ok(c.points.length >= 5, `${lang} needs 5+ points`);
      assert.ok(c.questions.length >= 3, `${lang} needs 3+ questions`);
    }
    // Spanish mirrors English point for point.
    assert.equal(t.es.points.length, t.en.points.length);
    assert.equal(t.es.questions.length, t.en.questions.length);
    // Any citation in an English point appears in the matching Spanish point.
    t.en.points.forEach((p, i) => {
      const cites = p.match(/\d{4}\.\d+(\([a-z0-9]+\))*/g) || [];
      for (const c of cites) assert.ok(t.es.points[i].includes(c), `${t.slug} point ${i}: ES missing ${c}`);
    });
    assert.ok(t.sources.length >= 2);
    for (const s of t.sources) assert.match(s.url, OFFICIAL, `${t.slug}: non-official source ${s.url}`);
    assert.ok(t.trades.length && t.trades.every((x) => TRADES[x]));
    assert.ok(t.activities.length && t.activities.every((x) => ACTIVITIES[x]));
  });
}

test('every activity and trade has at least one talk', () => {
  for (const a of Object.keys(ACTIVITIES)) assert.ok(TALKS.some((t) => t.activities.includes(a)), a);
  for (const tr of Object.keys(TRADES)) assert.ok(TALKS.some((t) => t.trades.includes(tr)), tr);
});

test('cited 1926 sections are listed in that talk\'s sources', () => {
  for (const t of TALKS) {
    const text = t.en.points.join(' ');
    const sections = new Set((text.match(/1926\.\d+/g) || []));
    const srcs = t.sources.map((s) => s.url).join(' ');
    const missing = [...sections].filter((s) => !srcs.includes(`/${s}`));
    // Allow cross-references to a closely related section, but at most two per talk.
    assert.ok(missing.length <= 2, `${t.slug} cites ${missing.join(', ')} without listing them`);
  }
});
