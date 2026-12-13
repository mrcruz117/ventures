import { fixFor, CHECK_TITLE, RULE_TITLE } from './fixes.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const path = (u) => { try { const x = new URL(u); return x.pathname + x.search || '/'; } catch { return u; } };

const ORDER = ['Does Not Support', 'Partially Supports', 'Needs review', 'Not evaluated', 'No failures found', 'Supports', 'Not Applicable'];
const TONE = {
  'Does Not Support': 'bad', 'Partially Supports': 'warn', 'Needs review': 'ask', 'Not evaluated': 'ask',
  'No failures found': 'ask', Supports: 'ok', 'Not Applicable': 'na',
};
const ACR = {
  'Does Not Support': 'Does Not Support', 'Partially Supports': 'Partially Supports', Supports: 'Supports',
  'No failures found': 'To confirm', 'Not Applicable': 'Not Applicable', 'Needs review': 'To confirm', 'Not evaluated': 'To confirm',
};

function remarks(c, n = 1) {
  if (c.status === 'Not Applicable') return esc(c.na || 'The site has no content this criterion applies to.');
  if (c.fails.length) {
    const ai = c.fails.every((f) => f.judged) ? ' <span class="ai">AI-judged, confirm</span>' : '';
    const pages = [...new Set(c.fails.map((f) => path(f.url)))];
    const kinds = [...new Set(c.fails.map((f) => (f.rule && RULE_TITLE[f.rule]) || f.what))].slice(0, 3).map((k) => /[.!?]$/.test(k) ? k : `${k}.`);
    return `${esc(kinds.join(' '))} Found on ${pages.length === 1 ? esc(pages[0]) : `${pages.length} pages`}.${ai}`;
  }
  if (c.reviews.length) return esc((c.reviews[0].rule && RULE_TITLE[c.reviews[0].rule]) || c.reviews[0].what);
  const own = c.passes.find((p) => !p.rule);
  if (c.status === 'Supports') return `${esc(own?.what || 'No failures found by the checks listed below.')} Based on ${n === 1 ? 'the one page' : `the ${n} pages`} tested.`;
  if (c.passes.length) return `No failures found${own ? `: ${esc(own.what.replace(/\.$/, ''))}` : ''}. Automated checks can’t prove this criterion is met; a person should confirm.`;
  return 'Needs a person: this criterion depends on meaning or intent that can’t be judged automatically yet.';
}

export function groupIssues(criteria) {
  const groups = new Map();
  for (const c of criteria) {
    for (const f of c.fails) {
      const key = `${c.id}|${f.rule || 'check'}`;
      if (!groups.has(key)) groups.set(key, { c, items: [], rule: f.rule, what: f.what, impact: f.impact });
      groups.get(key).items.push(f);
    }
  }
  const rank = (g) => (g.c.level === 'A' ? 0 : 1) * 10 + ({ critical: 0, serious: 1, moderate: 2, minor: 3 }[g.impact] ?? 1);
  return [...groups.values()].sort((a, b) => rank(a) - rank(b) || b.items.length - a.items.length);
}

function issueCard(g, i) {
  const pages = [...new Set(g.items.map((f) => path(f.url)))];
  const uniq = new Set(g.items.map((f) => f.where || f.what)).size;
  const shots = g.items.filter((f) => f.shot).slice(0, 3);
  const wheres = [...new Set(g.items.map((f) => f.where).filter(Boolean))].slice(0, 12);
  const notes = g.items.length > 1 && !g.rule ? [...new Set(g.items.map((f) => f.what))].slice(0, 12) : [];
  const fix = [...new Set(g.items.map(fixFor).filter(Boolean))].slice(0, 4).join(' ');
  const title = g.rule ? (RULE_TITLE[g.rule] || g.what) : g.items.length > 1 ? (CHECK_TITLE[g.c.id] || g.items[0].what) : g.items[0].what;
  return `<article class="issue" id="issue-${i + 1}">
  <div class="issue-head">
    <span class="num">${i + 1}</span>
    <div>
      <h3>${esc(title)}</h3>
      <p class="meta">${g.items.every((f) => f.judged) ? '<span class="ai">AI-judged, confirm</span> ' : ''}<a href="#c-${g.c.id}">${g.c.id} ${esc(g.c.name)}</a> · Level ${g.c.level} · ${uniq} element${uniq > 1 ? 's' : ''}${pages.length > 1 ? `, on ${pages.length} pages` : ''}</p>
    </div>
  </div>
  ${fix ? `<p class="fix"><b>Fix</b> ${esc(fix)}</p>` : ''}
  ${notes.length ? `<details><summary>Each instance</summary><ul class="where">${notes.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><p class="pages">${pages.map(esc).join(' · ')}</p></details>` : wheres.length ? `<details><summary>Where</summary><ul class="where">${wheres.map((w) => `<li><code>${esc(w)}</code></li>`).join('')}</ul><p class="pages">${pages.map(esc).join(' · ')}</p></details>` : `<p class="pages">${pages.map(esc).join(' · ')}</p>`}
  ${shots.length ? `<div class="shots">${shots.map((s) => `<figure><img src="${esc(s.shot)}" alt="Screenshot: ${esc(s.rule ? title : s.what)}${s.where ? ` (${esc(s.where)})` : ''}" loading="lazy">${s.rule ? '' : `<figcaption>${esc(s.what)}</figcaption>`}</figure>`).join('')}</div>` : ''}
</article>`;
}

export function renderReport(res, { product, version, contact, description, diff } = {}) {
  const name = product || new URL(res.startUrl).host;
  const t = res.tools || {};
  const date = new Date(res.testedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const count = (s) => res.criteria.filter((c) => c.status === s).length;
  const failing = count('Does Not Support') + count('Partially Supports');
  const passing = count('Supports');
  const confirm = count('Needs review') + count('Not evaluated') + count('No failures found');
  const na = count('Not Applicable');
  const issues = groupIssues(res.criteria);
  const total = res.criteria.length;
  const bar = [['bad', failing], ['ok', passing], ['ask', confirm], ['na', na]]
    .map(([t, n]) => n ? `<span class="seg ${t}" style="flex:${n}" title="${n}"></span>` : '').join('');
  const rowsFor = (level) => [...res.criteria].filter((c) => c.level === level).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
    .map((c) => `<tr id="c-${c.id}" class="${TONE[c.status]}">
  <th scope="row"><span class="cid">${c.id}</span> ${esc(c.name)} <span class="lvl">(Level ${c.level})</span></th>
  <td><span class="pill ${TONE[c.status]}">${ACR[c.status]}</span></td>
  <td>${remarks(c, res.pages.length)}<div class="how">${esc(c.method || '')}</div></td>
</tr>`).join('\n');
  const table = (level, n) => `<table class="acr">
      <caption>Table ${n}: Success Criteria, Level ${level}</caption>
      <thead><tr><th scope="col">Criteria</th><th scope="col">Conformance level</th><th scope="col">Remarks and explanations</th></tr></thead>
      <tbody>
${rowsFor(level)}
      </tbody>
    </table>`;
  const methods = [
    `Automated testing in Chromium${t.chromium ? ` ${t.chromium}` : ''} driven by Playwright${t.playwright ? ` ${t.playwright}` : ''}`,
    `axe-core${t.axe ? ` ${t.axe}` : ''} rule engine`,
    'Scripted keyboard operation (tab order, focus visibility, traps, dialogs and disclosures), viewport and zoom changes, text-spacing overrides, pointer hover, and timed screenshots for flashing and motion',
    t.judged ? 'A vision-language model reviewed screenshots and the text of images, links, headings and fields; its findings are marked “AI-judged” and need confirmation' : '',
    'No assistive technology (screen reader, voice control) was used; rows marked “To confirm” need manual testing',
  ].filter(Boolean);
  const toConfirm = res.criteria.filter((c) => ['Needs review', 'Not evaluated', 'No failures found'].includes(c.status));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accessibility report: ${esc(name)}</title>
<style>
:root{--ink:#16181d;--ink2:#4a505c;--ink3:#5b6170;--line:#e3e1dc;--bg:#fbfaf7;--card:#fff;--bad:#b42318;--bad-bg:#fdecea;--warn:#a15c00;--warn-bg:#fff4e0;--ok:#1d7a46;--ok-bg:#e6f4ec;--ask:#3d4ab8;--ask-bg:#ebedfb;--na:#6f747d;--na-bg:#f0f0ee;--accent:#1f3a8a}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 ui-sans-serif,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
a{color:var(--accent)}
a:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px;border-radius:2px}
.wrap{max-width:980px;margin:0 auto;padding:0 20px}
header.top{background:var(--ink);color:#fff;padding:40px 0 36px}
header.top .kicker{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#aab0bd;margin:0 0 10px}
header.top h1{font-size:clamp(28px,5vw,44px);line-height:1.1;margin:0 0 8px;letter-spacing:-.02em}
header.top .sub{color:#c9ced8;margin:0}
.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:-22px 0 0}
.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:16px 16px 14px}
.stat b{display:block;font-size:34px;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.stat span{font-size:14px;color:var(--ink2)}
.stat.bad b{color:var(--bad)}.stat.ok b{color:var(--ok)}.stat.ask b{color:var(--ask)}.stat.na b{color:var(--na)}
.bar{display:flex;height:10px;border-radius:5px;overflow:hidden;margin:18px 0 6px;gap:2px}
.seg.bad{background:var(--bad)}.seg.ok{background:var(--ok)}.seg.ask{background:var(--ask)}.seg.na{background:#c9ccd1}
.barnote{font-size:14px;color:var(--ink3);margin:0}
section{margin:48px 0}
h2{font-size:24px;letter-spacing:-.01em;margin:0 0 6px}
.lede{color:var(--ink2);margin:0 0 20px;max-width:62ch}
.issue{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--bad);border-radius:8px;padding:18px 20px;margin:0 0 14px}
.issue-head{display:flex;gap:14px;align-items:flex-start}
.num{flex:none;width:28px;height:28px;border-radius:50%;background:var(--ink);color:#fff;font-size:14px;font-weight:600;display:grid;place-items:center;margin-top:2px}
.issue h3{font-size:17px;margin:0 0 2px;line-height:1.35}
.meta{margin:0;font-size:14px;color:var(--ink3)}
.meta a{color:inherit}
.fix{margin:12px 0 0 42px;padding:10px 12px;background:#f5f7ff;border-radius:6px;font-size:15px}
.fix b{color:var(--accent);margin-right:6px}
details{margin:10px 0 0 42px}
summary{cursor:pointer;font-size:14px;color:var(--ink2)}
.where{margin:6px 0;padding-left:18px;font-size:13px}
code{font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;background:#f2f1ed;padding:1px 5px;border-radius:4px;word-break:break-all}
.pages{margin:6px 0 0 42px;font-size:13px;color:var(--ink3)}
details .pages{margin-left:0}
.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:14px 0 0 42px}
figure{margin:0;border:1px solid var(--line);border-radius:6px;overflow:hidden;background:#fafafa}
figure img{display:block;width:100%;height:150px;object-fit:contain;background:#fff}
figcaption{font-size:12px;color:var(--ink3);padding:6px 8px;border-top:1px solid var(--line)}
.empty{background:var(--ok-bg);color:var(--ok);padding:16px 18px;border-radius:8px}
table.acr{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:8px;overflow:hidden;font-size:15px}
.acr caption{text-align:left;font-size:14px;color:var(--ink3);padding:0 0 8px}
.acr thead th{text-align:left;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink3);background:#f6f5f1;padding:10px 14px;border-bottom:1px solid var(--line)}
.acr tbody th,.acr td{padding:12px 14px;border-bottom:1px solid var(--line);vertical-align:top;text-align:left}
.acr tbody th{font-weight:600;width:34%}
.acr td:nth-child(2){width:150px}
.cid{font-variant-numeric:tabular-nums;color:var(--ink3);font-weight:500;margin-right:4px}
.lvl{font-weight:400;color:var(--ink3);font-size:13px;white-space:nowrap}
.ai{display:inline-block;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--ask);background:var(--ask-bg);padding:1px 6px;border-radius:4px;margin-left:4px}
.how{font-size:12.5px;color:var(--ink3);margin-top:6px}
.pill{display:inline-block;font-size:13px;font-weight:600;padding:3px 9px;border-radius:999px;white-space:nowrap}
.pill.bad{background:var(--bad-bg);color:var(--bad)}.pill.warn{background:var(--warn-bg);color:var(--warn)}.pill.ok{background:var(--ok-bg);color:var(--ok)}.pill.ask{background:var(--ask-bg);color:var(--ask)}.pill.na{background:var(--na-bg);color:#5d626b}
.confirm{columns:2;gap:28px;padding-left:18px;font-size:15px}
.confirm li{break-inside:avoid;margin:0 0 6px}
.scope{font-size:14px;color:var(--ink2)}
.scope li{margin:0 0 4px;word-break:break-all}

.dgrid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.dcol{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:14px 16px;font-size:15px}
.dcol b{font-size:28px;display:block;line-height:1.1}
.dcol.new{border-top:4px solid var(--bad)}.dcol.new b{color:var(--bad)}
.dcol.gone{border-top:4px solid var(--ok)}.dcol.gone b{color:var(--ok)}
.dcol ul{margin:8px 0 0;padding-left:18px;font-size:14px}
@media (max-width:700px){.dgrid{grid-template-columns:1fr}}
footer{border-top:1px solid var(--line);padding:24px 0 48px;font-size:13px;color:var(--ink3)}
@media (max-width:700px){
  .summary{grid-template-columns:repeat(2,1fr)}
  .fix,details,.pages,.shots{margin-left:0}
  .confirm{columns:1}
  table.acr,.acr tbody,.acr tr,.acr th,.acr td{display:block;width:auto!important}
  .acr thead{display:none}
  .acr tr{border-bottom:1px solid var(--line);padding:12px 14px}
  .acr tbody th,.acr td{border:0;padding:0 0 6px}
}
@media print{
  body{background:#fff;font-size:11pt}
  header.top{background:#fff;color:var(--ink);padding:0 0 12px;border-bottom:2px solid var(--ink)}
  header.top .kicker,header.top .sub{color:var(--ink2)}
  .summary{margin:16px 0 0}
  .issue,.acr tr,figure{break-inside:avoid}
  details{display:block}details>*{display:block}
  a{color:inherit;text-decoration:none}
}
.info dl{display:grid;gap:0;margin:20px 0 0;border:1px solid var(--line);border-radius:10px;background:var(--card);overflow:hidden}
.info dl>div{display:grid;grid-template-columns:minmax(140px,220px) 1fr;gap:12px;padding:10px 14px;border-top:1px solid var(--line)}
.info dl>div:first-child{border-top:0}
.info dt{font-weight:600;font-size:14px}
.info dd{margin:0;font-size:14px;color:var(--ink2)}
.info ul{margin:0;padding-left:18px}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.acr+.acr{margin-top:28px}
@media (max-width:600px){.info dl>div{grid-template-columns:1fr;gap:2px}}
</style>
</head>
<body>
<header class="top">
  <div class="wrap">
    <p class="kicker">WCAG 2.2 Level A &amp; AA · Accessibility Conformance Report (draft)</p>
    <h1>${esc(name)}</h1>
    <p class="sub">Tested ${esc(date)} · ${res.pages.length} page${res.pages.length > 1 ? 's' : ''} · ${total} success criteria</p>
  </div>
</header>
<main class="wrap">
  <section aria-labelledby="info-h" class="info">
    <h2 id="info-h" class="vh">Report information</h2>
    <dl>
      <div><dt>Name of product / version</dt><dd>${esc(name)}${version ? ` ${esc(version)}` : ''}</dd></div>
      <div><dt>Report date</dt><dd>${esc(date)}</dd></div>
      ${description ? `<div><dt>Product description</dt><dd>${esc(description)}</dd></div>` : ''}
      ${contact ? `<div><dt>Contact information</dt><dd>${esc(contact)}</dd></div>` : ''}
      <div><dt>Evaluation methods used</dt><dd><ul>${methods.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></dd></div>
      <div><dt>Applicable standards</dt><dd>Web Content Accessibility Guidelines 2.2, Level A and Level AA. Success criterion 4.1.1 Parsing is obsolete and removed in WCAG 2.2, so it is not listed.</dd></div>
      <div><dt>Notes</dt><dd>${res.pages.length} page${res.pages.length > 1 ? 's' : ''} tested (listed under Scope). This is a draft: rows marked “To confirm” must be completed by a person before the report is final.${(res.failedRequests || []).length ? ` ${res.failedRequests.reduce((a, b) => a + b.count, 0)} requests failed to load during testing (from ${res.failedRequests.slice(0, 4).map((h) => esc(h.host)).join(', ')}${res.failedRequests.length > 4 ? ' and others' : ''}). If these served images, styles or embedded media, results that depend on them (alt text, images of text, contrast over images, captions) may be incomplete.` : ''}</dd></div>
    </dl>
  </section>
  <div class="summary" role="list">
    <div class="stat bad" role="listitem"><b>${failing}</b><span>criteria failing</span></div>
    <div class="stat ok" role="listitem"><b>${passing}</b><span>criteria passing</span></div>
    <div class="stat ask" role="listitem"><b>${confirm}</b><span>need a person to confirm</span></div>
    <div class="stat na" role="listitem"><b>${na}</b><span>don’t apply</span></div>
  </div>
  <div class="bar" aria-hidden="true">${bar}</div>
  <p class="barnote">${failing ? `${issues.length} distinct problem${issues.length > 1 ? 's' : ''} to fix, listed below in priority order. Level A problems come first.` : 'No failures were found in the pages tested.'}</p>

  ${diff ? `<section aria-labelledby="diff-h" class="diff">
    <h2 id="diff-h">Since the last audit</h2>
    <p class="lede">Compared with the audit of ${esc(new Date(diff.since).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }))}.</p>
    <div class="dgrid">
      <div class="dcol new"><b>${diff.added.length}</b> new problem${diff.added.length === 1 ? '' : 's'}<ul>${diff.added.slice(0, 12).map((f) => `<li><span class="cid">${f.c}</span> ${esc(f.what)}${f.where ? ` <code>${esc(f.where)}</code>` : ''}</li>`).join('')}</ul></div>
      <div class="dcol gone"><b>${diff.fixed.length}</b> fixed<ul>${diff.fixed.slice(0, 12).map((f) => `<li><span class="cid">${f.c}</span> ${esc(f.what)}</li>`).join('')}</ul></div>
    </div>
    ${diff.changed.length ? `<p class="scope">${diff.changed.map((c) => `${c.id} ${esc(c.name)}: ${esc(ACR[c.from])} → <b>${esc(ACR[c.to])}</b>`).join(' · ')}</p>` : ''}
  </section>` : ''}

  <section aria-labelledby="fix-h">
    <h2 id="fix-h">Fix these first</h2>
    <p class="lede">Each problem comes from one of three sources: operating the site with a keyboard and pointer, measuring the rendered page, or the axe-core rule engine. The criterion’s method is listed in the table below. Screenshots show the element as it looked during the test.</p>
    ${issues.length ? issues.map(issueCard).join('\n') : '<p class="empty">Nothing failed. See the table below for the criteria that still need a person to confirm.</p>'}
  </section>

  <section aria-labelledby="acr-h">
    <h2 id="acr-h">Conformance table</h2>
    <p class="lede">Laid out like the WCAG section of a VPAT® 2.5 Accessibility Conformance Report. “To confirm” rows need a human judgement before this becomes a final ACR.</p>
    ${table('A', 1)}
    ${table('AA', 2)}
  </section>

  ${toConfirm.length ? `<section aria-labelledby="todo-h">
    <h2 id="todo-h">Still to confirm by a person</h2>
    <p class="lede">These need a person: either they depend on meaning or intent (is this alt text accurate? is this heading descriptive?), or automated checks found no failures but can’t prove the criterion is met. Test them with a screen reader and by hand.</p>
    <ul class="confirm">${toConfirm.map((c) => `<li><a href="#c-${c.id}">${c.id} ${esc(c.name)}</a></li>`).join('')}</ul>
  </section>` : ''}

  <section aria-labelledby="scope-h">
    <h2 id="scope-h">Scope and method</h2>
    <p class="lede">${res.pages.length === 1 ? 'One page was tested.' : `${res.pages.length} pages were tested, found by following links from the start page.`} Each page was loaded in Chromium at 1280×900 and then tested at 320px wide, at the equivalent of 200% browser zoom (half-width layout), with WCAG text-spacing overrides, in portrait and landscape, by tabbing through the focusable elements, by opening menus and dialogs from the keyboard, and with the axe-core rule engine. No screen reader was used.</p>
    <ul class="scope">${res.pages.map((p) => `<li>${esc(p.title || '(no title)')} — <code>${esc(p.url)}</code></li>`).join('')}</ul>
  </section>
</main>
<footer><div class="wrap">Draft generated ${esc(new Date(res.testedAt).toISOString().slice(0, 16).replace('T', ' '))} UTC. “VPAT” is a registered service mark of the Information Technology Industry Council (ITI). This draft is not a legal opinion.</div></footer>
</body>
</html>`;
}
