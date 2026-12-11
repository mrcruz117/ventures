// Free printable logs and reference guides: the SEO / lead-magnet surface.
import { html, raw, page, BRAND } from './html.js';
import { referenceRows, COOK_CATEGORIES, REHEAT_CATEGORIES, EDITION, LOCAL_NOTE, fmtF } from './rules.js';

const cta = () => html`<aside class="cta no-print"><strong>Tired of clipboards?</strong> ${BRAND} does these logs on any phone, flags out-of-range temps, times your cooling and prints an inspection-ready report. <a class="btn" href="/signup">Try free for 30 days</a></aside>`;
const printBtn = () => html`<p class="no-print"><button class="btn" onclick="window.print()">Print this log</button> <span class="muted">Prints on one page (letter, landscape works best).</span></p>`;
const source = () => html`<p class="source">Limits: ${EDITION} (§ shown). ${LOCAL_NOTE}</p>`;

function sheet({ title, header, columns, rows = 18, limits }) {
  return html`<section class="sheet">
    <h2>${title}</h2>
    <p class="sheet-head">${header.map((h) => html`<span>${h}: ____________________</span>`)}</p>
    <div class="limits">${limits}</div>
    ${rows ? html`<table class="blank"><thead><tr>${columns.map((c) => html`<th>${c}</th>`)}</tr></thead>
    <tbody>${Array.from({ length: rows }, () => html`<tr>${columns.map(() => html`<td></td>`)}</tr>`)}</tbody></table>` : ''}
    ${source()}
  </section>`;
}

export const LOGS = {
  'food-temperature-log': {
    title: 'Food Temperature Log (Free Printable)',
    h1: 'Food temperature log template',
    description: 'Free printable food temperature log for restaurants, food trucks and caterers, with FDA Food Code 2022 cooking, holding and reheating temperatures printed on the sheet.',
    intro: 'Record cooking, reheating and hot/cold holding temperatures for each food item. The required minimums from the FDA Food Code are printed on the sheet so staff don\'t have to remember them.',
    sheet: () => sheet({
      title: 'Food temperature log', header: ['Business', 'Week of'],
      columns: ['Date', 'Time', 'Food item', 'Process (cook / reheat / hot hold / cold hold)', 'Temp °F', 'OK?', 'Corrective action', 'Initials'],
      limits: html`<ul>${[
        ...Object.values(COOK_CATEGORIES).map((c) => `Cook ${c.label}: ${fmtF(c.min)}${c.hold ? ' ' + c.hold : ''} (§${c.cite})`),
        ...Object.values(REHEAT_CATEGORIES).map((c) => `Reheat ${c.label}: ${fmtF(c.min)} (§${c.cite})`),
        'Hot hold: 135°F or above · Cold hold: 41°F or below (§3-501.16)',
      ].map((l) => html`<li>${l}</li>`)}</ul>`,
    }),
  },
  'cooler-temperature-log': {
    title: 'Refrigerator & Freezer Temperature Log (Free Printable)',
    h1: 'Cooler and freezer temperature log',
    description: 'Free printable walk-in cooler, reach-in refrigerator and freezer temperature log sheet. Twice-daily checks with the 41°F cold holding limit from the FDA Food Code.',
    intro: 'Check each cooler and freezer at least at opening and closing. Write what you did if a unit is out of range: moving food, calling for repair, discarding.',
    sheet: () => sheet({
      title: 'Cooler / freezer temperature log', header: ['Business', 'Month'],
      columns: ['Date', 'Unit', 'AM temp °F', 'AM initials', 'PM temp °F', 'PM initials', 'Corrective action'],
      rows: 20,
      limits: html`<ul><li>Coolers: 41°F or below (§3-501.16(A)(2))</li><li>Freezers: food kept frozen (§3-501.11); 0°F or below recommended (USDA)</li></ul>`,
    }),
  },
  'cooling-log': {
    title: 'Cooling Log Template: FDA 2-Stage Cooling (Free Printable)',
    h1: 'Cooling log (2-stage cooling)',
    description: 'Free printable cooling log for the FDA Food Code 2-stage cooling rule: 135°F to 70°F within 2 hours, then to 41°F within 6 hours total.',
    intro: 'Cooked food must cool from 135°F to 70°F within 2 hours, and to 41°F or below within 6 hours total. Write the deadlines at the start so nobody has to do clock math at 10pm.',
    sheet: () => sheet({
      title: 'Cooling log', header: ['Business', 'Week of'],
      columns: ['Date', 'Food item', 'Start time / temp', '2-hr deadline', 'Temp at 2 hr (≤70°F)', '6-hr deadline', 'Final temp (≤41°F)', 'Method', 'Corrective action', 'Initials'],
      rows: 14,
      limits: html`<ul><li>Stage 1: 135°F → 70°F within 2 hours (§3-501.14(A)(1))</li><li>Stage 2: 70°F → 41°F, total 6 hours (§3-501.14(A)(2))</li><li>Food made from room-temperature ingredients: to 41°F within 4 hours (§3-501.14(B))</li><li>Missed stage 1? Commonly accepted: reheat to 165°F and restart, or discard. Ask your inspector.</li></ul>`,
    }),
  },
  'hot-holding-log': {
    title: 'Hot Holding Temperature Log (Free Printable)',
    h1: 'Hot holding temperature log',
    description: 'Free printable hot holding log for steam tables, warmers and catering. Check every 2 hours against the 135°F FDA Food Code limit.',
    intro: 'Check hot-held food at least every 2 hours. That leaves time to reheat before food has been below 135°F for 4 hours.',
    sheet: () => sheet({
      title: 'Hot holding log', header: ['Business', 'Date'],
      columns: ['Food item', 'Time', 'Temp °F', 'Time', 'Temp °F', 'Time', 'Temp °F', 'Time', 'Temp °F', 'Corrective action', 'Initials'],
      limits: html`<ul><li>Hot hold at 135°F or above (§3-501.16(A)(1)); roasts cooked per §3-401.11(B) at 130°F</li><li>Reheating cooked-and-cooled food for hot holding: 165°F for 15 seconds within 2 hours (§3-403.11(A))</li></ul>`,
    }),
  },
  'sanitizer-log': {
    title: 'Sanitizer Concentration Log (Free Printable)',
    h1: 'Sanitizer log: chlorine, quat and iodine',
    description: 'Free printable sanitizer concentration log for 3-compartment sinks and sanitizer buckets, with FDA Food Code chlorine, quat and iodine ranges.',
    intro: 'Test sanitizer with test strips every time you make a new bucket or fill the sink, and whenever it looks dirty.',
    sheet: () => sheet({
      title: 'Sanitizer log', header: ['Business', 'Week of'],
      columns: ['Date', 'Time', 'Where (sink / bucket)', 'Chemical', 'ppm', 'Water temp °F', 'OK?', 'Corrective action', 'Initials'],
      limits: html`<ul><li>Chlorine: 50–99 ppm at ≥75°F (pH ≤ 8) or ≥100°F (pH ≤ 10); 100+ ppm at ≥55°F; not over 200 ppm (§4-501.114(A), §7-204.11)</li><li>Quat: per EPA label (often 200–400 ppm), water ≥75°F (§4-501.114(C))</li><li>Iodine: 12.5–25 ppm, water ≥68°F, pH ≤ 5 (§4-501.114(B))</li></ul>`,
    }),
  },
  'receiving-log': {
    title: 'Food Receiving Log Template (Free Printable)',
    h1: 'Food receiving log',
    description: 'Free printable food receiving log: check delivery temperatures against FDA Food Code 2022 limits (41°F cold, 45°F eggs and shellfish, 135°F hot, frozen) and record rejections.',
    intro: 'Probe deliveries before the driver leaves. Reject anything out of range or showing signs of thawing, leaks or damage, and write down what you did.',
    sheet: () => sheet({
      title: 'Receiving log', header: ['Business', 'Week of'],
      columns: ['Date', 'Time', 'Supplier', 'Food item', 'Temp °F', 'Packaging OK?', 'Accept / reject', 'Corrective action', 'Initials'],
      limits: html`<ul><li>Refrigerated TCS food: 41°F or below (§3-202.11(A))</li><li>Milk, shellstock, shucked shellfish: 45°F or per law (§3-202.11(B))</li><li>Raw shell eggs: delivered in air at 45°F or below (§3-202.11(C))</li><li>Hot food: 135°F or above (§3-202.11(D)) · Frozen food: received frozen (§3-202.11(E))</li><li>No signs of temperature abuse; packages intact (§3-202.11(F), §3-202.15)</li></ul>`,
    }),
  },
  'cleaning-checklist': {
    title: 'Restaurant Cleaning Checklist (Free Printable)',
    h1: 'Daily kitchen cleaning checklist',
    description: 'Free printable daily cleaning and sanitizing checklist for small restaurants, food trucks and caterers.',
    intro: 'A simple close-of-day checklist. Initial each task when it\'s done.',
    sheet: () => sheet({
      title: 'Daily cleaning checklist', header: ['Business', 'Week of'],
      columns: ['Task', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      rows: 0,
      limits: html`<table class="blank"><thead><tr><th>Task</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th><th>Sat</th><th>Sun</th></tr></thead><tbody>${[
        'Food-contact surfaces washed, rinsed, sanitized', 'Sanitizer buckets changed', 'Handwash sinks stocked (soap, towels)', 'Cutting boards washed and sanitized',
        'Thermometers sanitized', 'Cooler shelves wiped, food dated and covered', 'Floors swept and mopped', 'Trash removed', 'Grease trap / hood filters (weekly)', 'Ice machine scoop and bin',
      ].map((t) => html`<tr><td>${t}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`)}</tbody></table>`,
    }),
  },
};

export const GUIDES = {
  'safe-holding-temperatures': {
    title: 'Safe Hot and Cold Holding Temperatures (FDA Food Code 2022)',
    h1: 'Safe holding temperatures',
    description: 'Hot holding at 135°F or above, cold holding at 41°F or below: the FDA Food Code 2022 holding temperatures, with section numbers and what to do when food is out of range.',
    body: () => html`
      <p>Under the ${EDITION}, time/temperature control for safety (TCS) food must be held:</p>
      <ul><li><strong>Hot:</strong> at <strong>135°F (57°C) or above</strong>, except roasts cooked per §3-401.11(B), which may be held at 130°F (54°C). (§3-501.16(A)(1))</li>
      <li><strong>Cold:</strong> at <strong>41°F (5°C) or below</strong>. (§3-501.16(A)(2))</li></ul>
      <p>Between 41°F and 135°F is the "danger zone" where bacteria multiply quickly.</p>
      <h2>How often should you check?</h2>
      <p>The Food Code doesn't fix a frequency, but checking every 2 hours is the common practice because it leaves time to fix a problem (reheat, re-chill) before food has spent 4 hours out of temperature.</p>
      <h2>Food out of range: typical corrective actions</h2>
      <ul><li>Hot food below 135°F: reheat to 165°F if it's been less than 2 hours; otherwise discard.</li>
      <li>Cold food above 41°F: re-chill if it's been less than 2 hours; otherwise discard. Fix or service the unit.</li>
      <li>Write down what you did. Inspectors look for the corrective action, not just the number.</li></ul>
      <h2>Time as a public health control</h2>
      <p>Food can be held without temperature control for up to 4 hours (then served or discarded), or up to 6 hours for cold food starting at 41°F or below that never goes above 70°F, if you follow written procedures (§3-501.19). Many jurisdictions require approval first.</p>`,
  },
  'cooling-food-fda-2-stage': {
    title: 'FDA 2-Stage Cooling Rule: 135°F to 70°F in 2 Hours, 41°F in 6',
    h1: 'The FDA 2-stage cooling rule',
    description: 'How the FDA Food Code 2022 cooling rule works (135°F to 70°F within 2 hours, then 41°F within 6 hours total), with methods that work and what to do when you miss a deadline.',
    body: () => html`
      <p>Cooked TCS food must be cooled (${EDITION} §3-501.14):</p>
      <ol><li><strong>From 135°F (57°C) to 70°F (21°C) within 2 hours</strong>, and</li>
      <li><strong>From 135°F to 41°F (5°C) or less within 6 hours total.</strong> If stage 1 finishes early, the extra time doesn't carry over: the 6 hours runs from the start.</li></ol>
      <p>Food prepared from ingredients at room temperature (like canned tuna salad) must reach 41°F within 4 hours (§3-501.14(B)).</p>
      <h2>Example</h2>
      <p>A pot of chili is at 135°F at 2:00pm. It must be at 70°F or below by <strong>4:00pm</strong> and 41°F or below by <strong>8:00pm</strong>.</p>
      <h2>Methods that work (§3-501.15)</h2>
      <ul><li>Shallow pans (2 inches deep or less), uncovered until cooled</li><li>Ice bath with stirring, or ice wands</li><li>Cut large items (roasts) into smaller pieces</li><li>Add ice as an ingredient</li><li>Blast chiller</li></ul>
      <h2>Missed a deadline?</h2>
      <p>The common practice (check with your inspector): if food isn't at 70°F within 2 hours, reheat it to 165°F and start cooling again, or discard it. If it misses the 6-hour mark, discard it.</p>
      <p>${BRAND} starts a timer for every batch and shows the exact clock times for both deadlines.</p>`,
  },
  'minimum-cooking-temperatures': {
    title: 'Minimum Internal Cooking Temperatures (FDA Food Code 2022 Chart)',
    h1: 'Minimum internal cooking temperatures',
    description: 'FDA Food Code 2022 minimum internal cooking temperatures for poultry (165°F), ground meat (155°F), whole cuts and fish (145°F), and reheating (165°F).',
    body: () => html`
      <table class="ref"><thead><tr><th>Food</th><th>Minimum internal temperature</th><th>Food Code 2022</th></tr></thead><tbody>
      ${Object.values(COOK_CATEGORIES).map((c) => html`<tr><td>${c.label}</td><td>${fmtF(c.min)}${c.hold ? ', ' + c.hold : ''}</td><td>§${c.cite}</td></tr>`)}
      ${Object.values(REHEAT_CATEGORIES).map((c) => html`<tr><td>Reheat: ${c.label}</td><td>${fmtF(c.min)}${c.hold ? ', ' + c.hold : ''}</td><td>§${c.cite}</td></tr>`)}
      </tbody></table>
      <p>Ground meat may also be cooked to 150°F for 1 minute or 158°F for less than 1 second (§3-401.11(A)(2) table). Whole roasts have their own time/temperature table (§3-401.11(B)). Consumers can order raw or undercooked animal food if you post a consumer advisory (§3-603.11).</p>
      <p>Measure in the thickest part with a calibrated probe thermometer, and log it.</p>`,
  },
  'sanitizer-concentration': {
    title: 'Sanitizer Concentration: Chlorine, Quat and Iodine PPM (FDA Food Code)',
    h1: 'Sanitizer concentration: chlorine, quat, iodine',
    description: 'What ppm should sanitizer be? FDA Food Code 2022 chlorine, quaternary ammonium and iodine concentrations and water temperatures for food-contact surfaces.',
    body: () => html`
      <h2>Chlorine (§4-501.114(A))</h2>
      <table class="ref"><thead><tr><th>Concentration</th><th>Min. water temp, pH ≤ 10</th><th>Min. water temp, pH ≤ 8</th></tr></thead><tbody>
      <tr><td>25–49 ppm</td><td>120°F (49°C)</td><td>120°F (49°C)</td></tr>
      <tr><td>50–99 ppm</td><td>100°F (38°C)</td><td>75°F (24°C)</td></tr>
      <tr><td>100 ppm+</td><td>55°F (13°C)</td><td>55°F (13°C)</td></tr></tbody></table>
      <p>Don't exceed 200 ppm on food-contact surfaces (§7-204.11, referencing 40 CFR 180.940). Most kitchens target 50–100 ppm.</p>
      <h2>Quaternary ammonium (§4-501.114(C))</h2>
      <p>Use the concentration on the EPA-registered label (commonly 200–400 ppm), water at least 75°F (24°C), and water hardness within the label limit.</p>
      <h2>Iodine (§4-501.114(B))</h2>
      <p>12.5–25 ppm, water at least 68°F (20°C), pH 5.0 or less (or per label).</p>
      <h2>Hot-water sanitizing</h2>
      <p>Manual: immerse at 171°F (77°C) or above for at least 30 seconds (§4-501.111, §4-703.11).</p>
      <p>Test every new batch with the right test strips (§4-302.14) and write it down.</p>`,
  },
};

export function freeLogsIndex(base) {
  return page({
    title: `Free Printable Food Safety Logs | ${BRAND}`,
    description: 'Free printable food temperature, cooler, cooling, hot holding, sanitizer and cleaning logs for small restaurants, food trucks and caterers.',
    canonical: `${base}/free-logs`,
    body: String(html`<h1>Free printable food safety logs</h1>
      <p>Print-ready sheets with the FDA Food Code 2022 limits printed right on them. Free, no signup.</p>
      <ul class="cards">${Object.entries(LOGS).map(([slug, l]) => html`<li><a href="/logs/${slug}"><strong>${l.h1}</strong><span>${l.description}</span></a></li>`)}</ul>
      ${cta()}`),
  });
}

export function guidesIndex(base) {
  return page({
    title: `Food Safety Reference Guides | ${BRAND}`,
    description: 'Plain-English food safety references with FDA Food Code 2022 section numbers: holding temperatures, cooling, cooking temperatures, sanitizer.',
    canonical: `${base}/guides`,
    body: String(html`<h1>Food safety reference guides</h1>
      <ul class="cards">${Object.entries(GUIDES).map(([slug, g]) => html`<li><a href="/guides/${slug}"><strong>${g.h1}</strong><span>${g.description}</span></a></li>`)}</ul>
      <h2>All limits at a glance</h2>${refTable()}${cta()}`),
  });
}

export function refTable() {
  return html`<table class="ref"><thead><tr><th>What</th><th>Limit</th><th>Food Code 2022</th></tr></thead><tbody>
    ${referenceRows().map(([a, b, c]) => html`<tr><td>${a}</td><td>${b}</td><td>§${c}</td></tr>`)}</tbody></table>
    <p class="source">${LOCAL_NOTE}</p>`;
}

export function logPage(slug, base) {
  const l = LOGS[slug];
  if (!l) return null;
  return page({
    title: `${l.title} | ${BRAND}`, description: l.description, canonical: `${base}/logs/${slug}`, bodyClass: 'printable',
    body: String(html`<div class="no-print"><h1>${l.h1}</h1><p>${l.intro}</p>${printBtn()}</div>${l.sheet()}${cta()}
      <div class="no-print"><h2>More free logs</h2><ul>${Object.entries(LOGS).filter(([s]) => s !== slug).map(([s, x]) => html`<li><a href="/logs/${s}">${x.h1}</a></li>`)}</ul></div>`),
  });
}

export function guidePage(slug, base) {
  const g = GUIDES[slug];
  if (!g) return null;
  return page({
    title: `${g.title} | ${BRAND}`, description: g.description, canonical: `${base}/guides/${slug}`,
    body: String(html`<article class="guide"><h1>${g.h1}</h1>${g.body()}<p class="source">Source: ${EDITION}. ${LOCAL_NOTE}</p></article>${cta()}
      <h2>Related</h2><ul>${Object.entries(GUIDES).filter(([s]) => s !== slug).map(([s, x]) => html`<li><a href="/guides/${s}">${x.h1}</a></li>`)}${Object.entries(LOGS).slice(0, 3).map(([s, x]) => html`<li><a href="/logs/${s}">Free printable: ${x.h1}</a></li>`)}</ul>`),
  });
}

export function sitemap(base) {
  const urls = ['/', '/free-logs', '/guides', '/signup', '/terms', '/privacy', ...Object.keys(LOGS).map((s) => `/logs/${s}`), ...Object.keys(GUIDES).map((s) => `/guides/${s}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export { raw };
