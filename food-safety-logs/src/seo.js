// Free printable logs and reference guides: the SEO / lead-magnet surface.
import { html, raw, page, BRAND } from './html.js';
import { referenceRows, COOK_CATEGORIES, REHEAT_CATEGORIES, EDITION, EDITION_NOTE, LOCAL_NOTE, fmtF } from './rules.js';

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
      limits: html`<ul><li>Hot hold at 135°F or above (§3-501.16(A)(1)); roasts cooked per §3-401.11(B) or reheated per §3-403.11(E) at 130°F</li><li>Reheating cooked-and-cooled food for hot holding: 165°F for 15 seconds, reaching it within 2 hours (§3-403.11(A), (D))</li></ul>`,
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

// Spanish printable logs (same limits; Spanish-language search).
const ctaEs = () => html`<aside class="cta no-print"><strong>¿Cansado del papel?</strong> ${BRAND} hace estos registros en cualquier teléfono, en español o inglés, marca las temperaturas fuera de rango y cuenta el tiempo de enfriamiento. <a class="btn" href="/signup">Pruébalo gratis 30 días</a></aside>`;
const printBtnEs = () => html`<p class="no-print"><button class="btn" onclick="window.print()">Imprimir este registro</button></p>`;
const sourceEs = () => html`<p class="source">Límites: FDA Food Code 2022 (§ indicado). Consulta con tu departamento de salud local: tu estado o condado puede usar otra edición o límites más estrictos.</p>`;
function sheetEs({ title, header, columns, rows = 18, limits }) {
  return html`<section class="sheet"><h2>${title}</h2>
    <p class="sheet-head">${header.map((h) => html`<span>${h}: ____________________</span>`)}</p>
    <div class="limits">${limits}</div>
    <table class="blank"><thead><tr>${columns.map((c) => html`<th>${c}</th>`)}</tr></thead>
    <tbody>${Array.from({ length: rows }, () => html`<tr>${columns.map(() => html`<td></td>`)}</tr>`)}</tbody></table>${sourceEs()}</section>`;
}
export const LOGS_ES = {
  'registro-temperatura-alimentos': {
    title: 'Registro de Temperatura de Alimentos (Gratis para Imprimir)',
    h1: 'Registro de temperatura de alimentos',
    description: 'Registro gratis para imprimir de temperaturas de cocción, recalentamiento y mantenimiento caliente/frío, con las temperaturas del FDA Food Code 2022. Para restaurantes, food trucks y banquetes.',
    intro: 'Anota la temperatura de cocción, recalentamiento y mantenimiento de cada alimento. Las temperaturas mínimas del FDA Food Code vienen impresas en la hoja.',
    en: 'food-temperature-log',
    sheet: () => sheetEs({
      title: 'Registro de temperatura de alimentos', header: ['Negocio', 'Semana del'],
      columns: ['Fecha', 'Hora', 'Alimento', 'Proceso (cocinar / recalentar / caliente / frío)', 'Temp °F', '¿OK?', 'Acción correctiva', 'Iniciales'],
      limits: html`<ul><li>Aves, rellenos: 165°F (§3-401.11(A)(3)) · Carne molida: 155°F (§3-401.11(A)(2)) · Cortes enteros, cerdo, pescado: 145°F (§3-401.11(A)(1))</li><li>Recalentar comida cocinada y enfriada aquí: 165°F en menos de 2 horas (§3-403.11(A), (D))</li><li>Mantener caliente: 135°F o más · Mantener frío: 41°F o menos (§3-501.16)</li></ul>`,
    }),
  },
  'registro-temperatura-refrigerador': {
    title: 'Registro de Temperatura de Refrigerador y Congelador (Gratis para Imprimir)',
    h1: 'Registro de temperatura de refrigerador y congelador',
    description: 'Hoja gratis para imprimir para revisar refrigeradores, walk-ins y congeladores dos veces al día, con el límite de 41°F del FDA Food Code.',
    intro: 'Revisa cada refrigerador y congelador al abrir y al cerrar. Si alguno está fuera de rango, anota qué hiciste.',
    en: 'cooler-temperature-log',
    sheet: () => sheetEs({
      title: 'Registro de refrigerador / congelador', header: ['Negocio', 'Mes'],
      columns: ['Fecha', 'Equipo', 'Temp AM °F', 'Iniciales AM', 'Temp PM °F', 'Iniciales PM', 'Acción correctiva'], rows: 20,
      limits: html`<ul><li>Refrigeradores: 41°F o menos (§3-501.16(A)(2))</li><li>Congeladores: la comida debe estar congelada (§3-501.11); se recomienda 0°F o menos (USDA)</li></ul>`,
    }),
  },
  'registro-enfriamiento': {
    title: 'Registro de Enfriamiento de Alimentos en 2 Etapas (Gratis para Imprimir)',
    h1: 'Registro de enfriamiento (2 etapas)',
    description: 'Registro gratis para imprimir para la regla de enfriamiento del FDA Food Code: de 135°F a 70°F en 2 horas y a 41°F en 6 horas en total.',
    intro: 'La comida cocinada debe enfriarse de 135°F a 70°F en 2 horas, y a 41°F o menos en 6 horas en total. Escribe las horas límite al empezar.',
    en: 'cooling-log',
    sheet: () => sheetEs({
      title: 'Registro de enfriamiento', header: ['Negocio', 'Semana del'],
      columns: ['Fecha', 'Alimento', 'Hora / temp inicial', 'Límite 2 h', 'Temp a las 2 h (≤70°F)', 'Límite 6 h', 'Temp final (≤41°F)', 'Método', 'Acción correctiva', 'Iniciales'], rows: 14,
      limits: html`<ul><li>Etapa 1: 135°F → 70°F en 2 horas (§3-501.14(A)(1))</li><li>Etapa 2: 70°F → 41°F, 6 horas en total (§3-501.14(A)(2))</li><li>Comida hecha con ingredientes a temperatura ambiente: a 41°F en 4 horas (§3-501.14(B))</li><li>¿No llegó a 70°F en 2 horas? Lo usual: recalentar a 165°F y empezar otra vez, o tirarla. Pregunta a tu inspector.</li></ul>`,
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
      <p>Ground meat may also be cooked to 145°F for 3 minutes, 150°F for 1 minute or 158°F for less than 1 second (§3-401.11(A)(2) table). Whole roasts have their own time/temperature table (§3-401.11(B)). Consumers can order raw or undercooked animal food if you post a consumer advisory (§3-603.11).</p>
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
      <p>Manual: immerse at 171°F (77°C) or above for at least 30 seconds (§4-501.111, §4-703.11(A)).</p>
      <p>Test every new batch with the right test strips (§4-302.14) and write it down.</p>`,
  },
  'thermometer-calibration': {
    title: 'How to Calibrate a Food Thermometer (Ice Point Method) | FDA Food Code',
    h1: 'How to calibrate a food thermometer',
    description: 'Step-by-step ice-point and boiling-point calibration for probe thermometers, and the FDA Food Code 2022 accuracy rules (±2°F for food thermometers).',
    body: () => html`
      <p>Every reading in your logs is only as good as the thermometer. The ${EDITION} requires food thermometers scaled in Fahrenheit to be accurate to <strong>±2°F (±1°C)</strong> (§4-203.11(B)), and thermometers for air or water in equipment to <strong>±3°F (±1.5°C)</strong> (§4-203.12). They must be calibrated per the manufacturer's instructions as often as needed to stay accurate (§4-502.11), and you need a thin probe for thin foods like burger patties (§4-302.12(B)).</p>
      <h2>Ice-point method (most common)</h2>
      <ol><li>Fill a glass to the top with crushed ice, then add cold water. Stir and let it sit 3 minutes.</li>
      <li>Put the probe in the center of the glass, at least 2 inches deep, not touching the sides or bottom.</li>
      <li>Wait until the reading holds steady. It should read <strong>32°F (0°C)</strong>.</li>
      <li>If it's off, adjust: turn the calibration nut on a dial thermometer, or use the reset/calibrate button on a digital one. If it can't be adjusted and it's off by more than 2°F, replace it.</li></ol>
      <h2>Boiling-point method</h2>
      <p>Water boils at 212°F (100°C) at sea level, about 1°F lower for every 500 feet of elevation, so this is less reliable than the ice point unless you know your altitude.</p>
      <h2>How often?</h2>
      <p>Common practice: at the start of each shift or each day, after a drop, and whenever readings look odd. Write it down. ${BRAND} lets you note calibration in the cleaning checklist.</p>`,
  },
  'time-as-public-health-control': {
    title: 'Time as a Public Health Control (TPHC): the 4-Hour and 6-Hour Rules',
    h1: 'Time as a public health control (TPHC)',
    description: 'How the FDA Food Code 2022 lets you hold food without temperature control for 4 hours (or 6 hours for cold food), what written procedures you need, and how to label it.',
    body: () => html`
      <p>Instead of keeping food hot (135°F+) or cold (41°F or below), you can control it with <strong>time</strong>, under ${EDITION} §3-501.19. It's common for buffets, food trucks, catering and pizza by the slice. Many health departments require you to submit your written procedure first.</p>
      <h2>The 4-hour option (§3-501.19(B))</h2>
      <ul><li>Food starts at 41°F or below, or 135°F or above, when you take it out of temperature control.</li>
      <li>Mark it with the time it must be served or thrown out: 4 hours from removal.</li>
      <li>Cook and serve, serve, or discard it within 4 hours. No putting it back under temperature control.</li>
      <li>Unmarked food, or food past 4 hours, gets thrown out.</li></ul>
      <h2>The 6-hour option for cold food (§3-501.19(C))</h2>
      <ul><li>Food starts at 41°F or below and never goes above 70°F; you must monitor that.</li>
      <li>Mark it with the 6-hour discard time. Discard it at 6 hours or as soon as it goes over 70°F.</li></ul>
      <h2>Written procedures (§3-501.19(A))</h2>
      <p>Write down which foods, how you mark the time, and what staff do at the deadline. Keep it on site and show it to the inspector on request. Facilities serving highly susceptible populations (hospitals, nursing homes, child care) can't use time as the control for raw eggs (§3-501.19(D)).</p>`,
  },
  'food-truck-health-inspection-checklist': {
    title: 'Food Truck Health Inspection Checklist (with FDA Food Code References)',
    h1: 'Food truck health inspection checklist',
    description: 'What inspectors look at on a food truck or cart: temperatures, handwashing, sanitizer, date marking, thermometers and records, with FDA Food Code 2022 section numbers.',
    body: () => html`
      <p>Mobile units are inspected against the same food safety rules as restaurants, plus local rules for water, wastewater and commissaries. Use this as a pre-inspection walk-through. Your local health department's checklist is the one that counts.</p>
      <h2>People</h2>
      <ul><li>Person in charge present and knowledgeable; certified food protection manager where required (§2-102.11, §2-102.12).</li>
      <li>Employee illness reporting policy in place (§2-201.11).</li>
      <li>No bare-hand contact with ready-to-eat food (§3-301.11).</li></ul>
      <h2>Handwashing</h2>
      <ul><li>Handwashing sink accessible, not blocked, with warm water, soap and paper towels (§5-205.11, §6-301.11, §6-301.12).</li></ul>
      <h2>Temperatures</h2>
      <ul><li>Cold food at 41°F or below; hot food at 135°F or above (§3-501.16).</li>
      <li>Cooking temperatures reached and checked (§3-401.11); cooling done in 2 stages (§3-501.14).</li>
      <li>Probe thermometer on board (thin probe for thin foods) and accurate (§4-302.12, §4-203.11, §4-502.11).</li>
      <li>Logs showing checks and corrective actions.</li></ul>
      <h2>Cleaning and sanitizing</h2>
      <ul><li>Sanitizer at the right strength with test strips on hand (§4-501.114, §4-302.14).</li>
      <li>Wiping cloths stored in sanitizer between uses (§3-304.14).</li></ul>
      <h2>Food storage</h2>
      <ul><li>Ready-to-eat TCS food held more than 24 hours is date-marked, 7 days max at 41°F (§3-501.17).</li>
      <li>Raw animal foods stored below ready-to-eat foods (§3-302.11).</li>
      <li>Food from approved sources, with receipts (§3-201.11).</li></ul>
      <h2>Paperwork</h2>
      <ul><li>Permit posted; commissary agreement if your jurisdiction requires one.</li>
      <li>Consumer advisory if you serve raw or undercooked animal food (§3-603.11).</li>
      <li>Written TPHC procedure if you hold food on time instead of temperature (§3-501.19).</li></ul>`,
  },
  'date-marking-7-day-rule': {
    title: 'Date Marking: the 7-Day Rule for Ready-to-Eat Food (FDA Food Code 2022)',
    h1: 'Date marking and the 7-day rule',
    description: 'How to date-mark ready-to-eat TCS food under FDA Food Code 2022 §3-501.17: 7 days at 41°F or below, day of prep is day 1, opened packages, and what to discard.',
    body: () => html`
      <p>Ready-to-eat, time/temperature control for safety (TCS) food that you make on site and hold refrigerated for more than 24 hours must be marked with the date it has to be used or thrown out (${EDITION} §3-501.17(A)).</p>
      <h2>The rule</h2>
      <ul><li>Hold at <strong>41°F (5°C) or below</strong> for no more than <strong>7 days</strong>.</li>
      <li>The day you prepare it counts as <strong>day 1</strong>. Made Monday → use or discard by end of Sunday.</li>
      <li>Commercially packaged ready-to-eat TCS food: once opened, mark it for 7 days (the day you open it is day 1), or the manufacturer's use-by date if that's sooner and was set for food safety (§3-501.17(B)).</li>
      <li>Mixing ingredients? The mix takes the date of the <strong>earliest</strong>-prepared ingredient (§3-501.17(C)).</li>
      <li>Food past its date, or with no date when it needs one, must be discarded (§3-501.18).</li></ul>
      <h2>Making it easy</h2>
      <ul><li>Use day-dot labels or masking tape with the discard day, not just the prep day.</li>
      <li>Check dates during your opening cooler check; it's a common inspection finding.</li>
      <li>Some foods are exempt (for example certain hard cheeses and shellstock; see §3-501.17 for the list). Ask your inspector if unsure.</li></ul>`,
  },
  'catering-food-transport-temperatures': {
    title: 'Catering Food Transport Temperatures: Keeping Food Hot and Cold Off-Site',
    h1: 'Catering: keeping food hot and cold in transport',
    description: 'Catering and off-site events: hold hot food at 135°F+ and cold food at 41°F or below in transport (FDA Food Code 2022), check temperatures on arrival, and what to log.',
    body: () => html`
      <p>The holding limits don't stop when food leaves the kitchen. Under the ${EDITION}, TCS food must stay at <strong>135°F (57°C) or above</strong> or <strong>41°F (5°C) or below</strong> (§3-501.16), unless you're using time as a public health control under written procedures (§3-501.19).</p>
      <h2>Before you leave</h2>
      <ul><li>Cook or reheat to the required temperature (165°F for food that was cooked and cooled, reached within 2 hours, §3-403.11(A), (D)) and log it.</li>
      <li>Preheat insulated carriers with hot water; pre-chill coolers. Pack full; air gaps lose heat.</li>
      <li>Record the departure temperature of each item.</li></ul>
      <h2>On arrival and during service</h2>
      <ul><li>Probe each item on arrival and every 2 hours during the event.</li>
      <li>Hot food below 135°F: reheat to 165°F if possible on site, otherwise discard. Cold food above 41°F: re-chill if it's been under 2 hours, otherwise discard.</li>
      <li>If you hold on time instead (4-hour TPHC), label each pan with the discard time and throw out leftovers.</li></ul>
      <h2>Records</h2>
      <p>Log departure, arrival and holding checks with corrective actions. ${BRAND} does this on a phone; the free <a href="/logs/hot-holding-log">hot holding log</a> works on paper.</p>`,
  },
  'what-inspectors-look-for-in-temperature-logs': {
    title: 'What Health Inspectors Look For in Temperature Logs',
    h1: 'What inspectors look for in your temperature logs',
    description: 'How health inspectors read food temperature, cooling and sanitizer logs: completeness, real-time entries, corrective actions, calibrated thermometers, and the FDA Food Code sections behind them.',
    body: () => html`
      <p>The FDA Food Code doesn't require a specific log form for most kitchens, but the person in charge must show that food is kept at safe temperatures (${EDITION} §2-103.11), and logs are how most kitchens show it. Some records are required outright: for example written procedures and records for time as a public health control (§3-501.19) and HACCP plans for special processes (§8-201.13). Here's what inspectors commonly check.</p>
      <h2>1. Are readings actually being taken?</h2>
      <ul><li>Entries every shift, not a week filled in with the same pen at the same time.</li>
      <li>Times that make sense: opening and closing checks, cooling checks at the 2- and 6-hour marks.</li>
      <li>Readings that vary a little. A column of identical "38°F" is a red flag.</li></ul>
      <h2>2. What happened when something was out of range?</h2>
      <p>An out-of-range number with no corrective action is often a bigger problem than the number itself. Inspectors look for what you did: discarded, reheated to 165°F, moved to another unit, called for repair.</p>
      <h2>3. Cooling records</h2>
      <p>Cooling (§3-501.14) is one of the most-cited problems. Inspectors look for start time and temperature, a reading at or before the 2-hour mark at 70°F or below, and a final reading at 41°F or below within 6 hours.</p>
      <h2>4. Do the numbers match reality?</h2>
      <p>They'll probe food in your cooler and hot-holding units and compare with your log. They may ask to see your thermometer and how you calibrate it (§4-203.11, §4-502.11).</p>
      <h2>5. Sanitizer</h2>
      <p>Test strips on hand (§4-302.14) and readings in range (§4-501.114). They'll often test your bucket themselves.</p>
      <h2>6. Can you produce the records quickly?</h2>
      <p>Logs that are legible, kept together, and cover the last few weeks make an inspection go faster. ${BRAND} prints any date range as a single report with every reading, who took it and the corrective action.</p>`,
  },
  'handwashing-sink-requirements': {
    title: 'Handwashing Sink Requirements for Restaurants and Food Trucks (FDA Food Code)',
    h1: 'Handwashing sink requirements',
    description: 'What the FDA Food Code requires at a handwashing sink: always accessible, used only for handwashing, soap, paper towels or an approved dryer, a handwashing sign, and warm water. Common inspection findings for food trucks and small kitchens.',
    body: () => html`
      <p>A blocked or unstocked hand sink is one of the most common things inspectors write up, and one of the easiest to fix. Under the ${EDITION}:</p>
      <h2>Keep it usable</h2>
      <ul><li><strong>Accessible at all times</strong> while employees are working: no bus tubs, boxes or prep items in or in front of it (§5-205.11(A)).</li>
      <li><strong>Used only for handwashing.</strong> No dumping, no rinsing produce or utensils, no filling buckets (§5-205.11(B)).</li></ul>
      <h2>Keep it stocked</h2>
      <ul><li><strong>Soap</strong> (hand cleaner) at every handwashing sink (§6-301.11).</li>
      <li><strong>A way to dry hands</strong>: disposable paper towels, a continuous towel system, or an approved hand dryer (§6-301.12).</li>
      <li><strong>A sign</strong> reminding food employees to wash their hands, visible at each handwashing sink they use (§6-301.14).</li></ul>
      <h2>Warm water</h2>
      <p>Handwashing sinks need tempered water through a mixing valve or combination faucet (§5-202.12). The minimum temperature depends on which edition your jurisdiction adopted: older editions (still used in some states) say <strong>100°F (38°C)</strong>, and newer editions lowered it to <strong>85°F (29°C)</strong> to match plumbing codes. Ask your health department which applies to you.</p>
      <h2>Food trucks</h2>
      <p>On a truck, the hand sink is often the only sink within reach of the line, so it fills up with everything. Keep a separate bus tub for dirty utensils, check soap and towels at opening, and make sure the water heater is on before service. Local mobile-unit rules (water tank size, number of sinks) vary; check your permit requirements.</p>
      <p>Add "Handwash sinks stocked (soap, towels)" to your daily checklist. It's on ${BRAND}'s default cleaning list.</p>`,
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
      <h2 lang="es">En español</h2>
      <ul class="cards" lang="es">${Object.entries(LOGS_ES).map(([slug, l]) => html`<li><a href="/logs/${slug}"><strong>${l.h1}</strong><span>${l.description}</span></a></li>`)}</ul>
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
    <p class="source">${EDITION_NOTE} ${LOCAL_NOTE}</p>`;
}

export function logPage(slug, base) {
  if (LOGS_ES[slug]) return logPageEs(slug, base);
  const l = LOGS[slug];
  if (!l) return null;
  const esTwin = Object.keys(LOGS_ES).find((x) => LOGS_ES[x].en === slug);
  return page({
    title: `${l.title} | ${BRAND}`, description: l.description, canonical: `${base}/logs/${slug}`, bodyClass: 'printable',
    head: esTwin ? `<link rel="alternate" hreflang="en" href="${base}/logs/${slug}"><link rel="alternate" hreflang="es" href="${base}/logs/${esTwin}">` : '',
    body: String(html`<div class="no-print"><h1>${l.h1}</h1><p>${l.intro}</p>${printBtn()}${esTwin ? html`<p><a href="/logs/${esTwin}" lang="es">Versión en español</a></p>` : ''}</div>${l.sheet()}${cta()}
      <div class="no-print"><h2>More free logs</h2><ul>${Object.entries(LOGS).filter(([s]) => s !== slug).map(([s, x]) => html`<li><a href="/logs/${s}">${x.h1}</a></li>`)}</ul></div>`),
  });
}

export function guidePage(slug, base) {
  const g = GUIDES[slug];
  if (!g) return null;
  return page({
    title: `${g.title} | ${BRAND}`, description: g.description, canonical: `${base}/guides/${slug}`,
    body: String(html`<article class="guide"><h1>${g.h1}</h1>${g.body()}<p class="source">Source: ${EDITION}. ${EDITION_NOTE} ${LOCAL_NOTE}</p></article>${cta()}
      <h2>Related</h2><ul>${Object.entries(GUIDES).filter(([s]) => s !== slug).map(([s, x]) => html`<li><a href="/guides/${s}">${x.h1}</a></li>`)}${Object.entries(LOGS).slice(0, 3).map(([s, x]) => html`<li><a href="/logs/${s}">Free printable: ${x.h1}</a></li>`)}</ul>`),
  });
}

export function sitemap(base) {
  const urls = ['/', '/free-logs', '/guides', '/signup', '/terms', '/privacy', ...Object.keys(LOGS).map((s) => `/logs/${s}`), ...Object.keys(LOGS_ES).map((s) => `/logs/${s}`), ...Object.keys(GUIDES).map((s) => `/guides/${s}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
}

export { raw };

function logPageEs(slug, base) {
  const l = LOGS_ES[slug];
  return page({
    lang: 'es', title: `${l.title} | ${BRAND}`, description: l.description, canonical: `${base}/logs/${slug}`, bodyClass: 'printable',
    head: `<link rel="alternate" hreflang="es" href="${base}/logs/${slug}"><link rel="alternate" hreflang="en" href="${base}/logs/${l.en}">`,
    body: String(html`<div class="no-print"><h1>${l.h1}</h1><p>${l.intro}</p>${printBtnEs()}<p><a href="/logs/${l.en}" lang="en">English version</a></p></div>${l.sheet()}${ctaEs()}
      <div class="no-print"><h2>Más registros gratis</h2><ul>${Object.entries(LOGS_ES).filter(([x]) => x !== slug).map(([x, y]) => html`<li><a href="/logs/${x}">${y.h1}</a></li>`)}</ul></div>`),
  });
}
