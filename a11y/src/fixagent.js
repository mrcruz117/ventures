import Anthropic from '@anthropic-ai/sdk';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const SYSTEM = `You are a senior front-end engineer who specialises in accessibility. You are fixing a real product's source code so it meets WCAG 2.2 Level A and AA.
You get the audit's remaining failures, each with the criterion, the page, a CSS selector for the element and what is wrong.
Work like a careful engineer:
- Read the relevant files before editing. Make the smallest change that fixes the problem properly; keep the product's visual design and behaviour.
- Prefer native HTML (button, a href, dialog, label) over ARIA. Never add ARIA that contradicts native semantics.
- Icon-only buttons: name them from what the icon shows and where it sits (e.g. a bell in the header is "Notifications").
- Dialogs: give them role="dialog" (or use <dialog>), aria-modal="true", an accessible name from their heading; move focus in on open, keep Tab inside while open, close on Escape, return focus to the opener.
- Reflow (1.4.10) and zoom (1.4.4): fix with responsive CSS (wrapping, min-width:0, media queries) rather than hiding content.
- Field boundaries (1.4.11): darken borders of inputs and selects to at least 3:1 against their background without changing other dividers.
- Use the edit tool with an exact, unique snippet. After a batch of edits call reaudit; keep going until it reports no remaining failures you can fix, then stop.
- If a failure cannot be fixed in this code (third-party widget, content decision), leave it and say why in your final message.
Finish with a short plain-language summary of what you changed, one line per change.`;

const TOOLS = [
  { name: 'list_files', description: 'List the source files of the site (paths relative to the project root).', input_schema: { type: 'object', additionalProperties: false, properties: {}, required: [] } },
  { name: 'read_file', description: 'Read one source file.', input_schema: { type: 'object', additionalProperties: false, properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'edit_file', description: 'Replace one exact, unique snippet in a file. old_str must appear exactly once. Use an empty old_str with a new path to create a file.', input_schema: { type: 'object', additionalProperties: false, properties: { path: { type: 'string' }, old_str: { type: 'string' }, new_str: { type: 'string' } }, required: ['path', 'old_str', 'new_str'] } },
  { name: 'reaudit', description: 'Re-run the accessibility audit on the current code and return the remaining failures.', input_schema: { type: 'object', additionalProperties: false, properties: {}, required: [] } },
];

const listFiles = (root, dir = root) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return /^(node_modules|\.git|dist|build)$/.test(n) ? [] : listFiles(root, p);
  return /\.(html?|css|js|mjs|jsx|tsx?|vue|svelte)$/i.test(n) ? [relative(root, p)] : [];
});

export function describeFailures(audit) {
  const seen = new Set();
  return audit.findings.filter((f) => f.outcome === 'fail').filter((f) => {
    const k = `${f.c}|${f.rule || ''}|${f.where || ''}|${new URL(f.url).pathname}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, 60).map((f) => `- ${f.c}${f.rule ? ` (${f.rule})` : ''} on ${new URL(f.url).pathname}${f.where ? ` at \`${f.where}\`` : ''}: ${f.what}${f.detail ? ` [${f.detail.slice(0, 160)}]` : ''}`).join('\n');
}

export function makeTools(root) {
  const base = resolve(root);
  const inside = (p) => { const full = resolve(base, String(p || '')); if (full !== base && !full.startsWith(base + sep)) throw new Error('path is outside the project'); return full; };
  return {
    list_files: () => listFiles(base).join('\n'),
    read_file: ({ path }) => { const f = inside(path); if (!existsSync(f)) throw new Error(`no such file: ${path}`); return readFileSync(f, 'utf8').slice(0, 60000); },
    edit_file: ({ path, old_str, new_str }) => {
      const f = inside(path);
      if (!old_str) { if (existsSync(f)) throw new Error('file exists; give old_str to edit it'); writeFileSync(f, new_str); return `created ${path}`; }
      const s = readFileSync(f, 'utf8');
      const n = s.split(old_str).length - 1;
      if (n !== 1) throw new Error(`old_str must appear exactly once in ${path}; it appears ${n} times`);
      writeFileSync(f, s.replace(old_str, () => new_str));
      return `edited ${path}`;
    },
  };
}

export async function fixWithAgent({ root, audit, reaudit, client = new Anthropic(), model = 'claude-opus-5-5', effort = 'high', maxTurns = 40, log = () => {} }) {
  const tools = makeTools(root);
  const edits = [];
  let current = audit;
  const messages = [{ role: 'user', content: `These WCAG 2.2 A/AA failures remain after automatic fixes:\n\n${describeFailures(audit)}\n\nFix them in the source.` }];
  let summary = '';
  for (let turn = 0; turn < maxTurns; turn++) {
    const res = await client.beta.messages.create({
      model, max_tokens: 16000, system: SYSTEM, tools: TOOLS, messages,
      thinking: { type: 'adaptive' },
      output_config: { effort },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    });
    messages.push({ role: 'assistant', content: res.content });
    if (res.stop_reason === 'refusal') { summary = 'The model declined to continue.'; break; }
    if (res.stop_reason === 'pause_turn') continue;
    const calls = res.content.filter((b) => b.type === 'tool_use');
    if (res.stop_reason === 'end_turn' || !calls.length) { summary = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim(); break; }
    const results = [];
    for (const call of calls) {
      let content, is_error = false;
      try {
        if (call.name === 'reaudit') {
          current = await reaudit();
          const left = describeFailures(current);
          content = left ? `Remaining failures:\n${left}` : 'No remaining failures.';
        } else if (tools[call.name]) {
          content = String(tools[call.name](call.input || {}));
          if (call.name === 'edit_file') edits.push({ path: call.input.path });
        } else throw new Error(`unknown tool ${call.name}`);
      } catch (e) { content = e.message; is_error = true; }
      log(`  ${call.name}${call.input?.path ? ` ${call.input.path}` : ''}${is_error ? ` (error: ${content})` : ''}`);
      results.push({ type: 'tool_result', tool_use_id: call.id, content, ...(is_error ? { is_error } : {}) });
    }
    messages.push({ role: 'user', content: results });
  }
  return { summary, edits, audit: current };
}
