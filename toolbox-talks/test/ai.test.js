import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tailor, parseTailoring, aiEnabled, buildPrompt } from '../src/ai.js';
import { getTalk } from '../src/talks.js';

const talk = getTalk('ladder-safety');
const good = { intro: { en: 'This week we reroof the Oak St house.', es: 'Esta semana cambiamos el techo de la casa de Oak St.' }, questions: { en: ['Where will the ladder go?'], es: ['¿Dónde va la escalera?'] } };
const fakeFetch = (payload, ok = true) => async () => ({ ok, json: async () => ({ content: [{ type: 'text', text: payload }] }) });
const env = { ANTHROPIC_API_KEY: 'k', AI_MODEL: 'm' };

test('disabled without key or model', async () => {
  assert.equal(aiEnabled({}), false);
  assert.equal(aiEnabled({ ANTHROPIC_API_KEY: 'k' }), false);
  assert.equal(await tailor(talk, {}, { env: {}, fetchImpl: () => { throw new Error('should not call'); } }), null);
});

test('parses valid JSON, even wrapped in prose', async () => {
  const r = await tailor(talk, { trade: 'roofing' }, { env, fetchImpl: fakeFetch('Sure:\n' + JSON.stringify(good)) });
  assert.equal(r.intro.es, good.intro.es);
  assert.equal(r.source, 'ai');
});

test('falls back to null on bad output, HTTP errors and exceptions', async () => {
  assert.equal(await tailor(talk, {}, { env, fetchImpl: fakeFetch('not json') }), null);
  assert.equal(await tailor(talk, {}, { env, fetchImpl: fakeFetch(JSON.stringify(good), false) }), null);
  assert.equal(await tailor(talk, {}, { env, fetchImpl: async () => { throw new Error('net'); } }), null);
  assert.equal(parseTailoring(JSON.stringify({ intro: { en: 'x' }, questions: { en: [], es: [] } })), null);
});

test('prompt forbids inventing rules and includes the cited points', () => {
  const p = buildPrompt(talk, { trade: 'roofing', activities: ['Ladders'], site: 'Oak St', notes: 'two new guys' });
  assert.match(p, /Do not invent regulations/);
  assert.ok(p.includes('1926.1053(b)(1)'));
  assert.match(p, /two new guys/);
});
