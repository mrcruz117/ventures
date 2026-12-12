// Generates REVIEW.md: a checklist for the human safety reviewer, one section per talk,
// every point with its citation, plus the open questions collected from LOG.md.
//   node --no-warnings src/review-sheet.js
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TALKS } from './talks.js';

export const OPEN_QUESTIONS = [
  'Source links: osha.gov was blocked from the build environment, so links were checked via search results, not opened. Click each once.',
  'Forklifts: 1910.178(m)(5)(i) as the paragraph for "unattended truck: forks lowered, controls neutral, power off, brakes set" (text matches; paragraph label from memory).',
  'PPE: 1926.96 referencing ASTM F2412/F2413 (or older ANSI Z41) for safety-toe footwear.',
  'Confined spaces: section titles for 1926.1204 (permit program), 1926.1209 (attendants), 1926.1211 (rescue).',
  'Hand tools: OSHA 3080 (Hand and Power Tools) PDF link.',
  'Overhead power lines: the 10 ft minimum is stated for lines up to 50 kV per 1926.1408 (cranes); the talk applies it as a general rule for ladders and tools. Is that wording acceptable?',
  'Heat: the 20%-per-day acclimatization schedule is OSHA/NIOSH guidance, not a federal rule (talk says "a common schedule"). State heat rules (CA, WA, OR) are mentioned without detail.',
  'Fire prevention: 1926.152(a)(1) paragraph numbering for "only approved containers" (may have shifted in the 2018 Standards Improvement revision).',
  'Confined spaces: OSHA guidance that an attic with a full-size doorway or stair-type pull-down stairs is usually not a confined space (general position confirmed; the pull-down detail is not).',
  'Struck-by: the "secured seat" rule is cited as 1926.601(b) because sources disagree on the sub-paragraph ((b)(6) vs (b)(8)).',
  'Spanish: regional terms (mayordomo, cimbra, varilla, troca) and overall reading level for crews.',
];

export function reviewMarkdown(talks = TALKS) {
  const out = [
    '# CrewTalk content review checklist',
    '',
    `Generated from the talk library (${talks.length} talks). For a construction safety professional: tick each point that is correct as written, and note anything wrong, missing or misleading. Spanish versions mirror the English point for point (same order, same citations); a Spanish speaker should read them separately.`,
    '',
    'Regenerate with `node --no-warnings src/review-sheet.js` after content changes.',
    '',
    '## Open questions (please answer these first)',
    '',
    ...OPEN_QUESTIONS.map((q) => `- [ ] ${q}`),
    '',
  ];
  talks.forEach((t, i) => {
    out.push(`## ${i + 1}. ${t.en.title}`, '', `*${t.es.title}* · trades: ${t.trades.join(', ')} · [EN page](/talks/${t.slug}) · [ES page](/es/charlas/${t.slugEs})`, '');
    t.en.points.forEach((p) => out.push(`- [ ] ${p}`));
    out.push('', 'Sources:', ...t.sources.map((s) => `- ${s.label} — ${s.url}`), '', 'Reviewer notes:', '', '');
  });
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = fileURLToPath(new URL('../REVIEW.md', import.meta.url));
  writeFileSync(file, reviewMarkdown());
  console.log(`wrote REVIEW.md (${TALKS.length} talks)`);
}
