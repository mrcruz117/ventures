// Builds one page per city from the sections of the hub page, so the hub stays the single source.
// Run: npm run gen   (then commit web/traffic-control-plan-*.html)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../web/', import.meta.url));
const HUB = 'traffic-control-plan-permit-requirements.html';
const STATE = { 'los-angeles': 'CA', houston: 'TX', phoenix: 'AZ', chicago: 'IL', 'new-york-city': 'NY', 'san-diego': 'CA', austin: 'TX', dallas: 'TX', 'san-antonio': 'TX', seattle: 'WA', denver: 'CO', philadelphia: 'PA', 'san-jose': 'CA', 'fort-worth': 'TX', columbus: 'OH', charlotte: 'NC', nashville: 'TN', boston: 'MA', jacksonville: 'FL' };

export function citySections(hub) {
  const re = /<section class="city" id="([a-z-]+)">\s*<h2>([^<]+)<\/h2>([\s\S]*?)<\/section>/g;
  return [...hub.matchAll(re)].map(([, id, name, body]) => ({ id, name, body: body.trim() }));
}

export function cityPage(hub, c) {
  const style = hub.slice(hub.indexOf('<style>'), hub.indexOf('</style>') + 8);
  const header = hub.slice(hub.indexOf('<header class="site">'), hub.indexOf('</header>') + 9);
  const footer = hub.slice(hub.indexOf('<footer class="site">'), hub.indexOf('</footer>') + 9);
  const file = `traffic-control-plan-${c.id}.html`;
  const st = STATE[c.id] || '';
  const plan = `./#state=${st}&setting=urban-low&speed=35&road=multilane&closure=lane&side=right&laneWidth=12&workLength=100`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Traffic Control Plan for a ${c.name} Permit — when it's required, which manual | ConePlan</title>
<meta name="description" content="When ${c.name} wants a traffic control plan with a street or right-of-way permit, which manual it must follow and what to submit, with links to the city's own pages.">
<meta property="og:title" content="Traffic control plan for a ${c.name} permit">
<meta property="og:description" content="When it's required, which manual applies and what to submit in ${c.name}, with sources.">
<meta property="og:image" content="og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="/${file}">
<link rel="stylesheet" href="styles.css">
${style}
</head>
<body>
${header}
<main>
  <section class="hero">
    <h1>Traffic control plan for a ${c.name} permit</h1>
    <p>What ${c.name} publishes about traffic control plans for work in its streets and sidewalks, with links to the city's own pages. Rules change: open the source before you apply.</p>
  </section>
  <article class="prose">
  <section class="city" id="${c.id}">
    <h2>What ${c.name} asks for</h2>
    ${c.body}
  </section>
    <a class="cta" href="${plan.replace(/&/g, '&amp;')}">Build a plan for ${c.name} →</a>
    <p class="small">Last checked December 11–12, 2026, from the city's own published pages. ConePlan isn't affiliated with any city. Not legal or engineering advice. <a href="${HUB}">Other cities</a></p>
  </article>
</main>
${footer}
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let hub = readFileSync(web + HUB, 'utf8');
  for (const c of citySections(hub)) {
    writeFileSync(web + `traffic-control-plan-${c.id}.html`, cityPage(hub, c));
    console.log(`wrote traffic-control-plan-${c.id}.html`);
  }
}
