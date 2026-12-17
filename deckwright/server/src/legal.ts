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

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
const NOTE_RE = /\[\[([\s\S]*?)\]\]/g;

function maskComments(src: string): string {
  return src
    .split('\n')
    .map((line) => (/^<!--/.test(line) ? ' '.repeat(line.length) : line))
    .join('\n');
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
  let remaining = masked;
  for (const match of masked.matchAll(NOTE_RE)) {
    const offset = match.index ?? 0;
    const idx = locateOffset(starts, offset);
    const cleaned = fillConfiguredTokens(match[1].replace(/\s+/g, ' ').trim(), cfg);
    found.push({
      offset,
      item: {
        kind: 'note',
        page,
        file,
        line: idx + 1,
        section: sections[idx],
        text: cleaned || '(empty note)',
      },
    });
    remaining = remaining.slice(0, offset) + ' '.repeat(match[0].length) + remaining.slice(offset + match[0].length);
  }

  const unclosed = remaining.indexOf('[[');
  if (unclosed !== -1) {
    const idx = locateOffset(starts, unclosed);
    const snippet = lines[idx].slice(unclosed - starts[idx]).trim();
    found.push({
      offset: unclosed,
      item: {
        kind: 'note',
        page,
        file,
        line: idx + 1,
        section: sections[idx],
        text: `unclosed reviewer note: ${snippet}`,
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

function stripNotesForFinal(src: string): string {
  const withoutComments = src
    .split('\n')
    .filter((line) => !/^<!--/.test(line))
    .join('\n');
  const stripped = withoutComments.replace(NOTE_RE, '');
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

function renderInline(s: string, cfg: Config): string {
  const bolded = esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const parts = bolded.split(/(\[\[[\s\S]*?\]\])/g);
  return parts
    .map((part) => {
      if (part.startsWith('[[') && part.endsWith(']]')) {
        if (cfg.legalFinal) return '';
        const inner = part.slice(2, -2);
        return `<mark class="review-note">${substituteTokens(inner, cfg, true)}</mark>`;
      }
      const linked = part.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
      return substituteTokens(linked, cfg, false);
    })
    .join('');
}

export function renderLegalMarkdown(src: string, cfg: Config = config): { title: string; html: string } {
  const prepared = cfg.legalFinal ? stripNotesForFinal(src) : src;
  const out: string[] = [];
  let list: { t: 'ol' | 'ul'; items: string[] } | null = null;
  let para: string[] = [];
  let title = 'Deckwright';

  const flush = (): void => {
    if (para.length) {
      const rendered = renderInline(para.join(' '), cfg).trim();
      if (rendered) out.push(`<p>${rendered}</p>`);
      para = [];
    }
    if (list) {
      const renderedItems = list.items
        .map((item) => renderInline(item, cfg).trim())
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
      if (n === 1) title = fillConfiguredTokens(m[2].trim(), cfg);
      out.push(n === 1 ? `<h1>${renderInline(m[2], cfg)}</h1>` : `<h${n}>${renderInline(m[2], cfg)}</h${n}>`);
      continue;
    }
    if ((m = line.match(/^\s*[-*]\s+(.*)/)) || (m = line.match(/^\s*\d+\.\s+(.*)/))) {
      const t = /^\s*\d/.test(line) ? 'ol' : 'ul';
      if (para.length) {
        const rendered = renderInline(para.join(' '), cfg).trim();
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
