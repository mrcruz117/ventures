import { analyze } from './analyze.ts';
import { emptyReports, readReport, type ParsedFile } from './reports.ts';
import type { Day, ReportKind, Scan } from './types.ts';

export interface InputFile { name: string; text: string }

export interface ScanResult {
  files: ParsedFile[];
  have: Set<ReportKind>;
  scan: Scan;
}

export function scanFiles(files: InputFile[], today: Day): ScanResult {
  const R = emptyReports();
  const parsed = files.map((f) => readReport(f.name, f.text, R));
  const have = new Set<ReportKind>();
  for (const p of parsed) if (p.kind) have.add(p.kind);
  return { files: parsed, have, scan: analyze(R, today) };
}

export { analyze, restatus } from './analyze.ts';
export { readReport, detectKind, emptyReports } from './reports.ts';
export { letter, KIND_NAMES, WHERE_TO_FILE } from './letters.ts';
export { WINDOWS, POLICY_NOTE } from './rules.ts';
export { sampleReports } from './sample.ts';
export { localToday, fmtDay, dayOf, parseDay } from './dates.ts';
export { money, money0, parseAmount } from './money.ts';
export type * from './types.ts';
