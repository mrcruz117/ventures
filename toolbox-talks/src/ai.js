// Optional AI tailoring. Adds a short "this week on our job" intro and a few site-specific
// discussion questions in English and Spanish around a curated talk. It never replaces the
// curated, cited key points. Enabled only when both ANTHROPIC_API_KEY and AI_MODEL are set;
// any failure returns null and the curated talk is used as-is.

export const aiEnabled = (env = process.env) => Boolean(env.ANTHROPIC_API_KEY && env.AI_MODEL);

export function buildPrompt(talk, { trade, activities = [], site, notes }) {
  return [
    'You help a small construction crew foreman open a weekly toolbox talk.',
    `Talk: "${talk.en.title}". Its key points (already written and cited, do not restate or change them):`,
    ...talk.en.points.map((p) => `- ${p}`),
    `Trade: ${trade || 'general'}. This week\'s work: ${activities.join(', ') || 'not specified'}.`,
    site ? `Job site: ${site}.` : '',
    notes ? `Foreman notes about this week: ${notes}` : '',
    '',
    'Write: (1) a 2-3 sentence intro connecting this talk to this week\'s work on this job;',
    '(2) three short discussion questions specific to this job. Do not invent regulations, numbers or citations.',
    'Plain words, sixth-grade reading level. Give natural Latin American Spanish versions as well.',
    'Respond with only JSON: {"intro":{"en":"","es":""},"questions":{"en":["","",""],"es":["","",""]}}',
  ].filter(Boolean).join('\n');
}

export function parseTailoring(text) {
  try {
    const json = JSON.parse(String(text).slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const ok = (s) => typeof s === 'string' && s.trim().length > 0 && s.length < 1200;
    const okList = (a) => Array.isArray(a) && a.length >= 1 && a.length <= 5 && a.every(ok);
    if (!ok(json?.intro?.en) || !ok(json?.intro?.es) || !okList(json?.questions?.en) || !okList(json?.questions?.es)) return null;
    return { intro: { en: json.intro.en.trim(), es: json.intro.es.trim() }, questions: { en: json.questions.en, es: json.questions.es }, source: 'ai' };
  } catch {
    return null;
  }
}

export async function tailor(talk, ctx, { env = process.env, fetchImpl = fetch, timeoutMs = 20000 } = {}) {
  if (!aiEnabled(env)) return null;
  try {
    const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env.AI_MODEL, max_tokens: 800, messages: [{ role: 'user', content: buildPrompt(talk, ctx) }] }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    return parseTailoring(text);
  } catch {
    return null;
  }
}
