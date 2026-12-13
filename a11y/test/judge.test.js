import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { HELPERS } from '../src/inpage.js';
import { makeJudge } from '../src/judge.js';

const { chromium } = createRequire(import.meta.url)('playwright');

test('judge sends a screenshot and the page elements, and maps refs back to selectors', async () => {
  let sent;
  const client = { beta: { messages: { create: async (req) => { sent = req; return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ findings: [
    { criterion: '1.1.1', outcome: 'fail', what: 'Alt "image1" says nothing about the revenue chart.', ref: 'img-1' },
    { criterion: '2.4.4', outcome: 'fail', what: '"Click here" doesn’t say where it goes.', ref: 'a-1' },
    { criterion: '2.4.6', outcome: 'pass', what: 'Headings describe their sections.', ref: 'page' },
    { criterion: '9.9.9', outcome: 'fail', what: 'bogus', ref: 'page' },
  ] }) }] }; } } } };
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.addInitScript({ content: HELPERS });
  const page = await ctx.newPage();
  await page.setContent('<h1>Revenue</h1><img alt="image1" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="50" height="50"><p>See the numbers. <a href="/r">Click here</a></p>');
  const out = await makeJudge({ client })(page, 'https://x.test/');
  await browser.close();
  assert.equal(sent.model, 'claude-opus-5-5');
  assert.equal(sent.messages[0].content[0].type, 'image');
  assert.match(sent.messages[0].content[1].text, /img-1.*image1/s);
  assert.equal(sent.output_config.format.type, 'json_schema');
  assert.deepEqual(out.map((x) => [x.c, x.outcome, x.where]), [['1.1.1', 'fail', 'body > img'], ['2.4.4', 'fail', 'body > p > a'], ['2.4.6', 'pass', undefined]]);
  assert.ok(out.every((x) => x.judged));
});

test('a refusal or unparseable reply yields no findings', async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.addInitScript({ content: HELPERS });
  const page = await ctx.newPage();
  await page.setContent('<p>hi</p>');
  for (const reply of [{ stop_reason: 'refusal', content: [] }, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'not json' }] }]) {
    const client = { beta: { messages: { create: async () => reply } } };
    assert.deepEqual(await makeJudge({ client })(page, 'u'), []);
  }
  await browser.close();
});
