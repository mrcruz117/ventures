export interface RawTable {
  headers: string[];
  keys: string[];
  rows: string[][];
}

export function normKey(h: string): string {
  return h
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function splitLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"') {
        if (line[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { out.push(cell); cell = ''; }
    else cell += c;
  }
  out.push(cell);
  return out;
}

function pickDelimiter(line: string): string {
  let best = ',';
  let bestN = 0;
  for (const d of ['\t', ',', ';', '|']) {
    const n = splitLine(line, d).length;
    if (n > bestN) { best = d; bestN = n; }
  }
  return best;
}

function parseRecords(body: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (q) {
      if (c === '"') {
        if (body[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && body[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export function parseDelimited(text: string, isHeader: (keys: string[]) => boolean): RawTable | null {
  const clean = text.replace(/^﻿/, '');
  const lines = clean.split(/\r?\n|\r/);
  const limit = Math.min(lines.length, 30);
  for (let i = 0; i < limit; i++) {
    const line = lines[i] ?? '';
    if (!line.trim()) continue;
    const delim = pickDelimiter(line);
    const headers = splitLine(line, delim).map((h) => h.trim());
    const keys = headers.map(normKey);
    if (!isHeader(keys)) continue;
    const rest = lines.slice(i + 1).join('\n');
    const rows = parseRecords(rest, delim)
      .filter((r) => r.some((c) => c.trim() !== ''))
      .map((r) => r.map((c) => c.trim()));
    return { headers, keys, rows };
  }
  return null;
}
