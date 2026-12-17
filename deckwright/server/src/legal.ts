import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.ts';
import type { BusinessConfig, Config } from './config.ts';

export const LEGAL_PAGES = {
  terms: 'terms-of-sale.md',
  refunds: 'refund-and-redraw-policy.md',
  'plan-disclaimer': 'plan-disclaimer.md',
  privacy: 'privacy-policy.md',
} as const;

export type LegalSlug = keyof typeof LEGAL_PAGES;

export type BusinessFactKey = keyof BusinessConfig;

export interface BusinessFactSpec {
  readonly key: BusinessFactKey;
  readonly token: string;
  readonly envVar: string;
  readonly label: string;
}

export const BUSINESS_FACTS: readonly BusinessFactSpec[] = [
  { key: 'name', token: '{{COMPANY}}', envVar: 'BUSINESS_NAME', label: 'LLC name' },
  { key: 'fictitiousNameReg', token: '{{FICTITIOUS_NAME_REG}}', envVar: 'BUSINESS_FICTITIOUS_NAME_REG', label: 'fictitious-name registration number' },
  { key: 'address', token: '{{ADDRESS}}', envVar: 'BUSINESS_ADDRESS', label: 'mailing address' },
  { key: 'state', token: '{{STATE}}', envVar: 'BUSINESS_STATE', label: 'governing state' },
  { key: 'launchDate', token: '{{LAUNCH_DATE}}', envVar: 'BUSINESS_LAUNCH_DATE', label: 'launch date' },
] as const;

export type OpenLegalItem =
  | {
      readonly kind: 'note';
      readonly page: LegalSlug;
      readonly file: string;
      readonly line: number;
      readonly section: string;
      readonly text: string;
    }
  | {
      readonly kind: 'missing-fact';
      readonly page: LegalSlug | 'config';
      readonly file: string;
      readonly line: number;
      readonly section: string;
      readonly fact: BusinessFactSpec;
    };

export type LegalCheckResult =
  | { readonly ok: true; readonly items: readonly [] }
  | { readonly ok: false; readonly items: readonly OpenLegalItem[] };

export class LegalNotFinalError extends Error {
  readonly items: readonly OpenLegalItem[];

  constructor(items: readonly OpenLegalItem[], message: string) {
    super(message);
    this.name = 'LegalNotFinalError';
    this.items = items;
  }
}

type NoteSpan =
  | { readonly kind: 'note'; readonly start: number; readonly end: number; readonly inner: string }
  | { readonly kind: 'unclosed'; readonly start: number; readonly end: number; readonly snippet: string }
  | { readonly kind: 'stray-close'; readonly start: number; readonly end: number; readonly snippet: string };

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
const LINK_STICKY_RE = /\[([^\[\]\n]+)\]\(([^)\s]+)\)/y;

function maskComments(src: string): string {
  return src
    .split('\n')
    .map((line) => (/^<!--/.test(line) ? ' '.repeat(line.length) : line))
    .join('\n');
}

function lineEndAfter(src: string, pos: number): number {
  const nl = src.indexOf('\n', pos);
  return nl === -1 ? src.length : nl;
}

function scanNoteSpans(masked: string): NoteSpan[] {
  const spans: NoteSpan[] = [];
  let i = 0;

  while (i < masked.length) {
    const ch = masked[i];
    if (ch === '[') {
      if (masked[i + 1] === '[') {
        const close = masked.indexOf(']]', i + 2);
        if (close !== -1) {
          spans.push({ kind: 'note', start: i, end: close + 2, inner: masked.slice(i + 2, close) });
          i = close + 2;
          continue;
        }
        const end = lineEndAfter(masked, i);
        spans.push({ kind: 'unclosed', start: i, end, snippet: masked.slice(i, end).trim() });
        i = end;
        continue;
      }

      LINK_STICKY_RE.lastIndex = i;
      const linkMatch = LINK_STICKY_RE.exec(masked);
      if (linkMatch) {
        i += linkMatch[0].length;
        continue;
      }

      let close = -1;
      let nextOpen = -1;
      for (let j = i + 1; j < masked.length; j++) {
        if (masked[j] === ']') { close = j; break; }
        if (masked[j] === '[') { nextOpen = j; break; }
      }
      if (close !== -1) {
        spans.push({ kind: 'note', start: i, end: close + 1, inner: masked.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
      const lineEnd = lineEndAfter(masked, i);
      const end = nextOpen !== -1 ? Math.min(nextOpen, lineEnd) : lineEnd;
      spans.push({ kind: 'unclosed', start: i, end, snippet: masked.slice(i, end).trim() });
      i = end;
      continue;
    }

    if (ch === ']') {
      const end = masked[i + 1] === ']' ? i + 2 : i + 1;
      const lineStart = masked.lastIndexOf('\n', i - 1) + 1;
      const lineEnd = lineEndAfter(masked, i);
      spans.push({ kind: 'stray-close', start: i, end, snippet: masked.slice(lineStart, lineEnd).trim() });
      i = end;
      continue;
    }

    i++;
  }

  return spans;
}

function lineIndex(src: string): { starts: number[]; sections: string[] } {
  const lines = src.split('\n');
  const starts: number[] = [];
  const sections: string[] = [];
  let offset = 0;
  let section = '';
  for (const line of lines) {
    starts.push(offset);
    if (!/^<!--/.test(line)) {
      const m = line.match(/^#{1,3}\s+(.*)/);
      if (m) section = m[1].trim();
    }
    sections.push(section);
    offset += line.length + 1;
  }
  return { starts, sections };
}

function locateOffset(starts: number[], offset: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function fillConfiguredTokens(text: string, cfg: Config): string {
  let out = text
    .replaceAll('{{EMAIL}}', cfg.supportEmail)
    .replaceAll('{{SITE}}', cfg.publicUrl);
  for (const fact of BUSINESS_FACTS) {
    const val = cfg.business[fact.key];
    if (val) out = out.replaceAll(fact.token, val);
  }
  return out;
}

export function scanLegalPage(page: LegalSlug, src: string, cfg: Config = config): OpenLegalItem[] {
  const file = LEGAL_PAGES[page];
  const lines = src.split('\n');
  const { starts, sections } = lineIndex(src);
  const found: { offset: number; item: OpenLegalItem }[] = [];
  const seenFacts = new Set<BusinessFactKey>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^<!--/.test(line)) continue;
    for (const fact of BUSINESS_FACTS) {
      if (cfg.business[fact.key] || seenFacts.has(fact.key)) continue;
      const idx = line.indexOf(fact.token);
      if (idx !== -1) {
        seenFacts.add(fact.key);
        found.push({
          offset: starts[i] + idx,
          item: {
            kind: 'missing-fact',
            page,
            file,
            line: i + 1,
            section: sections[i],
            fact,
          },
        });
      }
    }
  }

  const masked = maskComments(src);
  for (const span of scanNoteSpans(masked)) {
    const idx = locateOffset(starts, span.start);
    const text = span.kind === 'note'
      ? fillConfiguredTokens(span.inner.replace(/\s+/g, ' ').trim(), cfg) || '(empty note)'
      : span.kind === 'unclosed'
        ? `unclosed reviewer note: ${span.snippet}`
        : `unmatched closing bracket: ${span.snippet}`;
    found.push({
      offset: span.start,
      item: {
        kind: 'note',
        page,
        file,
        line: idx + 1,
        section: sections[idx],
        text,
      },
    });
  }

  found.sort((a, b) => a.offset - b.offset);
  return found.map((entry) => entry.item);
}

export function checkLegal(cfg: Config = config): LegalCheckResult {
  const items: OpenLegalItem[] = [];
  const seenEmptyFacts = new Set<BusinessFactKey>();

  for (const [slug, file] of Object.entries(LEGAL_PAGES) as [LegalSlug, string][]) {
    const src = fs.readFileSync(path.join(cfg.legalDir, file), 'utf8');
    for (const item of scanLegalPage(slug, src, cfg)) {
      if (item.kind === 'missing-fact') seenEmptyFacts.add(item.fact.key);
      items.push(item);
    }
  }

  for (const fact of BUSINESS_FACTS) {
    if (!cfg.business[fact.key] && !seenEmptyFacts.has(fact.key)) {
      items.push({
        kind: 'missing-fact',
        page: 'config',
        file: '',
        line: 0,
        section: '',
        fact,
      });
    }
  }

  return items.length === 0 ? { ok: true, items: [] } : { ok: false, items };
}

export function formatOpenItem(item: OpenLegalItem): string {
  const loc = item.line > 0 ? `${item.page}:${item.line}` : item.page;
  const sec = item.section ? ` (${item.section})` : '';
  if (item.kind === 'missing-fact') {
    return `${loc}${sec} missing business fact: ${item.fact.label} (${item.fact.envVar})`;
  }
  return `${loc}${sec} note: ${item.text}`;
}

export function formatOpenItems(items: readonly OpenLegalItem[]): string {
  return items.map(formatOpenItem).join('\n');
}

export function assertLegalFinal(cfg: Config = config): void {
  const result = checkLegal(cfg);
  if (!cfg.legalFinal) {
    console.log(`[legal] draft mode (${result.items.length} open ${result.items.length === 1 ? 'item' : 'items'})`);
    return;
  }
  if (!result.ok) {
    const count = result.items.length;
    const msg = `Cannot start with LEGAL_FINAL=1: ${count} open legal ${count === 1 ? 'item remains' : 'items remain'}:\n${formatOpenItems(result.items)}`;
    console.error(`[legal] ${msg}`);
    throw new LegalNotFinalError(result.items, msg);
  }
  console.log('[legal] final mode verified (0 open items)');
}

function stripCommentLines(src: string): string {
  return src
    .split('\n')
    .filter((line) => !/^<!--/.test(line))
    .join('\n');
}

function stripNotesForFinal(src: string): string {
  const withoutComments = stripCommentLines(src);
  const spans = scanNoteSpans(withoutComments);
  let stripped = '';
  let cursor = 0;
  for (const span of spans) {
    stripped += withoutComments.slice(cursor, span.start);
    cursor = span.end;
  }
  stripped += withoutComments.slice(cursor);

  const cleanedLines: string[] = [];
  for (const raw of stripped.split('\n')) {
    const cleaned = raw
      .replace(/\*\*[ \t]*\*\*/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/[ \t]+([,.;:)])/g, '$1')
      .replace(/([(])[ \t]+/g, '$1')
      .replace(/[ \t]+$/g, '');
    if (/^\s*(?:[-*]|\d+\.)\s*$/.test(cleaned)) continue;
    cleanedLines.push(cleaned);
  }
  return cleanedLines.join('\n');
}

function makePlaceholderPrefix(src: string): string {
  let token = '\uE000DWNOTE';
  while (src.includes(token)) token += 'X';
  return token;
}

function prepareDraftSource(src: string): { prepared: string; chunks: string[]; placeholderRe: RegExp | null } {
  const withoutComments = stripCommentLines(src);
  const spans = scanNoteSpans(withoutComments);
  if (spans.length === 0) return { prepared: withoutComments, chunks: [], placeholderRe: null };

  const chunks: string[] = [];
  const prefix = makePlaceholderPrefix(withoutComments);
  let prepared = '';
  let cursor = 0;

  for (const span of spans) {
    prepared += withoutComments.slice(cursor, span.start);
    if (span.kind === 'note') {
      const paras = span.inner
        .split(/\r?\n[ \t]*\r?\n/)
        .map((p) => p.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      const parts = paras.length ? paras : ['(empty note)'];
      const placeholders = parts.map((text) => {
        const id = chunks.length;
        chunks.push(text);
        return `${prefix}:${id}\uE001`;
      });
      prepared += placeholders.join('\n\n');
    } else {
      const id = chunks.length;
      chunks.push(withoutComments.slice(span.start, span.end));
      prepared += `${prefix}:${id}\uE001`;
    }
    cursor = span.end;
  }
  prepared += withoutComments.slice(cursor);

  return {
    prepared,
    chunks,
    placeholderRe: new RegExp(`${prefix}:(\\d+)\uE001`, 'g'),
  };
}

function substituteTokens(escaped: string, cfg: Config, insideNote: boolean): string {
  let out = escaped
    .replaceAll('{{EMAIL}}', esc(cfg.supportEmail))
    .replaceAll('{{SITE}}', esc(cfg.publicUrl));
  for (const fact of BUSINESS_FACTS) {
    const val = cfg.business[fact.key];
    const replacement = val
      ? esc(val)
      : cfg.legalFinal
        ? ''
        : insideNote
          ? `Missing: ${esc(fact.label)}`
          : `<mark class="review-note review-missing">Missing: ${esc(fact.label)}</mark>`;
    out = out.replaceAll(fact.token, replacement);
  }
  return out;
}

function renderInline(
  s: string,
  cfg: Config,
  chunks: readonly string[],
  placeholderRe: RegExp | null,
): string {
  const bolded = esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const parts = placeholderRe ? bolded.split(placeholderRe) : [bolded];
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (placeholderRe && i % 2 === 1) {
      if (cfg.legalFinal) continue;
      const chunk = chunks[Number(parts[i])] ?? '';
      const inner = esc(chunk).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      out += `<mark class="review-note">${substituteTokens(inner, cfg, true)}</mark>`;
    } else {
      const linked = parts[i].replace(/\[([^\[\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
      out += substituteTokens(linked, cfg, false);
    }
  }
  return out;
}

export function renderLegalMarkdown(src: string, cfg: Config = config): { title: string; html: string } {
  const draft = cfg.legalFinal
    ? { prepared: stripNotesForFinal(src), chunks: [] as string[], placeholderRe: null }
    : prepareDraftSource(src);
  const { prepared, chunks, placeholderRe } = draft;
  const out: string[] = [];
  let list: { t: 'ol' | 'ul'; items: string[] } | null = null;
  let para: string[] = [];
  let title = 'Deckwright';

  const flush = (): void => {
    if (para.length) {
      const rendered = renderInline(para.join(' '), cfg, chunks, placeholderRe).trim();
      if (rendered) out.push(`<p>${rendered}</p>`);
      para = [];
    }
    if (list) {
      const renderedItems = list.items
        .map((item) => renderInline(item, cfg, chunks, placeholderRe).trim())
        .filter(Boolean);
      if (renderedItems.length) {
        out.push(`<${list.t}>${renderedItems.map((i) => `<li>${i}</li>`).join('')}</${list.t}>`);
      }
      list = null;
    }
  };

  for (const line of prepared.split('\n')) {
    let m: RegExpMatchArray | null;
    if (/^<!--/.test(line)) continue;
    if (!line.trim()) { flush(); continue; }
    if ((m = line.match(/^(#{1,3})\s+(.*)/))) {
      flush();
      const n = m[1].length;
      if (n === 1) {
        const cleanTitle = (placeholderRe ? m[2].replace(placeholderRe, '') : m[2]).replace(/\s+/g, ' ').trim();
        title = fillConfiguredTokens(cleanTitle, cfg);
      }
      out.push(n === 1 ? `<h1>${renderInline(m[2], cfg, chunks, placeholderRe)}</h1>` : `<h${n}>${renderInline(m[2], cfg, chunks, placeholderRe)}</h${n}>`);
      continue;
    }
    if ((m = line.match(/^\s*[-*]\s+(.*)/)) || (m = line.match(/^\s*\d+\.\s+(.*)/))) {
      const t = /^\s*\d/.test(line) ? 'ol' : 'ul';
      if (para.length) {
        const rendered = renderInline(para.join(' '), cfg, chunks, placeholderRe).trim();
        if (rendered) out.push(`<p>${rendered}</p>`);
        para = [];
      }
      if (!list || list.t !== t) { flush(); list = { t, items: [] }; }
      list.items.push(m[1]);
      continue;
    }
    if (list && /^\s{2,}/.test(line)) { list.items[list.items.length - 1] += ' ' + line.trim(); continue; }
    if (list) flush();
    para.push(line.trim());
  }
  flush();
  return { title, html: out.join('\n') };
}

export function readLegalPage(slug: LegalSlug, cfg: Config = config): { title: string; html: string } {
  const src = fs.readFileSync(path.join(cfg.legalDir, LEGAL_PAGES[slug]), 'utf8');
  return renderLegalMarkdown(src, cfg);
}
