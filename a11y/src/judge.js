import Anthropic from '@anthropic-ai/sdk';

export const JUDGED = ['1.1.1', '1.3.3', '1.4.1', '1.4.5', '2.4.4', '2.4.6', '3.1.2', '3.3.2'];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['findings'],
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['criterion', 'outcome', 'what', 'ref'],
        properties: {
          criterion: { type: 'string', enum: JUDGED },
          outcome: { type: 'string', enum: ['pass', 'fail', 'review'] },
          what: { type: 'string' },
          ref: { type: 'string' },
        },
      },
    },
  },
};

const SYSTEM = `You are an IAAP-certified web accessibility auditor reviewing one page against WCAG 2.2 Level A and AA.
Automated tools have already tested everything mechanical. Your job is only the criteria that need human judgement:
- 1.1.1: does each image's alt text convey what the image shows or does in context? Decorative images should have empty alt.
- 1.3.3: do instructions rely only on shape, size, position or sound ("click the round button", "see the box on the right")?
- 1.4.1: is colour the only way information is shown (status dots, required fields, links distinguished only by colour, chart series)?
- 1.4.5: is text shown as an image where real text could be used (logos excepted)?
- 2.4.4: can each link's purpose be told from its text plus its surrounding context?
- 2.4.6: do headings and labels describe their topic or purpose?
- 3.1.2: are passages in a different language from the page marked with lang?
- 3.3.2: do inputs have labels or instructions that tell users what to enter, including formats?

Rules:
- Report a "fail" only when you are confident a real user would be affected; quote the evidence in "what" in one plain sentence a developer can act on.
- Use "review" when it depends on information you can't see.
- For each criterion you checked and found fine, return one "pass" with a short reason and ref "page".
- "ref" must be one of the element ids given (like img-2, a-5, h-1, in-3) or "page".
- Leave out criteria that don't apply to this page.`;

export async function collectForJudge(page) {
  return page.evaluate(() => {
    const a = window.__a11y;
    const ctx = (el) => a.text((el.closest('p,li,td,figure,section,article,div') || el.parentElement || el).innerText).slice(0, 160);
    const pick = (sel, n) => [...document.querySelectorAll(sel)].filter((e) => a.visible(e)).slice(0, n);
    const items = [];
    pick('img,[role=img],svg[aria-label]', 12).forEach((e, i) => items.push({ id: `img-${i + 1}`, selector: a.cssPath(e), kind: 'image', alt: e.getAttribute('alt') ?? e.getAttribute('aria-label') ?? null, src: (e.currentSrc || e.src || '').split('/').pop()?.slice(0, 60), context: ctx(e) }));
    pick('a[href]', 30).forEach((e, i) => items.push({ id: `a-${i + 1}`, selector: a.cssPath(e), kind: 'link', text: a.name(e).slice(0, 80), href: e.getAttribute('href')?.slice(0, 80), context: ctx(e) }));
    pick('h1,h2,h3,h4,h5,h6,[role=heading]', 20).forEach((e, i) => { const next = e.nextElementSibling; items.push({ id: `h-${i + 1}`, selector: a.cssPath(e), kind: 'heading', level: e.tagName, text: a.text(e.innerText).slice(0, 100), following: next ? a.text(next.innerText).slice(0, 120) : '' }); });
    pick('input:not([type=hidden]),select,textarea', 20).forEach((e, i) => items.push({ id: `in-${i + 1}`, selector: a.cssPath(e), kind: 'field', type: e.type, label: a.name(e).slice(0, 80), placeholder: e.placeholder || '', describedBy: e.getAttribute('aria-describedby') ? a.text((document.getElementById(e.getAttribute('aria-describedby')) || {}).textContent || '') : '' }));
    return { title: document.title, lang: document.documentElement.lang, text: a.text(document.body.innerText).slice(0, 4000), items };
  });
}

export function makeJudge({ client = new Anthropic(), model = 'claude-opus-5-5', effort = 'medium' } = {}) {
  return async function judge(page, url) {
    const data = await collectForJudge(page);
    const png = (await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize().width, height: 2400 } }).catch(() => page.screenshot())).toString('base64');
    const response = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort, format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: png } },
          { type: 'text', text: `Page: ${url}\nTitle: ${data.title}\nDeclared language: ${data.lang || '(none)'}\n\nElements:\n${JSON.stringify(data.items, null, 1)}\n\nVisible text:\n${data.text}` },
        ],
      }],
    });
    if (response.stop_reason === 'refusal') return [];
    const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    let parsed;
    try { parsed = JSON.parse(text); } catch { return []; }
    const bySel = Object.fromEntries(data.items.map((i) => [i.id, i.selector]));
    return (parsed.findings || []).filter((x) => JUDGED.includes(x.criterion)).map((x) => ({
      c: x.criterion,
      outcome: x.outcome,
      what: x.what,
      where: bySel[x.ref],
      judged: true,
    }));
  };
}
