// Build a Marea app instance: seed + import the client's own spreadsheets.
import fs from 'fs';
import { App } from '../engine/runtime.js';
import { MemoryStore } from '../engine/store.js';
import { validateSpec } from '../engine/spec.js';
import { runImport } from '../engine/importer.js';
import { runSetup } from '../engine/testkit.js';
export function load(dir, { today = '2026-12-14' } = {}) {
  const spec = JSON.parse(fs.readFileSync(dir + '/system.json', 'utf8'));
  const problems = validateSpec(spec);
  const app = new App(spec, { store: new MemoryStore(), today }).seed();
  const reports = [];
  for (const im of app.spec.imports) {
    const csv = fs.readFileSync(dir + '/files/' + im.file, 'utf8');
    reports.push({ id: im.id, ...runImport(app, { id: 'system', name: 'Import', role: '__system' }, im, csv) });
  }
  const setup = runSetup(app);
  return { app, spec, problems, reports, setup };
}
if (process.argv[2]) {
  const { app, problems, reports } = load(process.argv[2]);
  console.log('spec problems:', problems.length); problems.forEach((p) => console.log('  ', p.where, '-', p.message));
  for (const r of reports) {
    console.log(`import ${r.id}: ${r.total} rows → +${r.created} new, ${r.updated} merged, ${r.skipped} skipped, ${r.duplicates} dup`);
    r.issues.filter((i) => i.level !== 'fix').slice(0, 8).forEach((i) => console.log(`   line ${i.line} [${i.level}] ${i.message}`));
    const fixes = r.issues.filter((i) => i.level === 'fix'); if (fixes.length) console.log(`   ${fixes.length} cells unreadable, e.g.`, fixes.slice(0, 4).map((i) => `L${i.line} ${i.message}`).join(' | '));
    if (r.unmapped.length) console.log('   unmapped columns:', r.unmapped.join(', '));
  }
}
