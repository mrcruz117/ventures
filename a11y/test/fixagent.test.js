import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fixWithAgent, makeTools, describeFailures } from '../src/fixagent.js';

const failing = { findings: [{ c: '4.1.2', outcome: 'fail', rule: 'button-name', where: 'button.icon', what: 'Buttons must have discernible text', url: 'http://x/index.html' }] };

test('the fix agent edits files, re-audits and stops when clean', async () => {
  const root = mkdtempSync(join(tmpdir(), 'fixagent-'));
  writeFileSync(join(root, 'index.html'), '<header><button class="icon"><svg><path d="bell"/></svg></button></header>');
  const script = [
    [{ type: 'tool_use', id: 't1', name: 'list_files', input: {} }],
    [{ type: 'tool_use', id: 't2', name: 'read_file', input: { path: 'index.html' } }],
    [{ type: 'tool_use', id: 't3', name: 'edit_file', input: { path: 'index.html', old_str: '<button class="icon">', new_str: '<button class="icon" aria-label="Notifications">' } },
     { type: 'tool_use', id: 't4', name: 'edit_file', input: { path: '../escape.html', old_str: '', new_str: 'x' } }],
    [{ type: 'tool_use', id: 't5', name: 'reaudit', input: {} }],
    [{ type: 'text', text: 'Named the bell button "Notifications".' }],
  ];
  const sent = [];
  const client = { beta: { messages: { create: async (req) => {
    sent.push(JSON.parse(JSON.stringify(req)));
    const content = script[sent.length - 1];
    return { content, stop_reason: content.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn' };
  } } } };
  let audits = 0;
  const out = await fixWithAgent({ root, audit: failing, client, reaudit: async () => { audits++; return { findings: [] }; } });
  assert.match(readFileSync(join(root, 'index.html'), 'utf8'), /aria-label="Notifications"/);
  assert.equal(audits, 1);
  assert.equal(out.summary, 'Named the bell button "Notifications".');
  assert.equal(sent[0].model, 'claude-opus-5-5');
  assert.match(sent[0].messages[0].content, /button-name/);
  const escape = sent[3].messages.at(-1).content.find((r) => r.tool_use_id === 't4');
  assert.ok(escape.is_error && /outside/.test(escape.content));
  assert.match(sent[4].messages.at(-1).content[0].content, /No remaining failures/);
});

test('edit_file needs a unique snippet', () => {
  const root = mkdtempSync(join(tmpdir(), 'fixagent-'));
  writeFileSync(join(root, 'a.css'), 'a{}a{}');
  const t = makeTools(root);
  assert.throws(() => t.edit_file({ path: 'a.css', old_str: 'a{}', new_str: 'b{}' }), /exactly once/);
  assert.ok(describeFailures(failing).includes('button.icon'));
});
