import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import PDFDocument from 'pdfkit';
import SVGtoPDF from 'svg-to-pdfkit';
import type * as DeckEngine from '../../app/engine.ts';
import type * as DeckSheets from '../../app/sheets.ts';
import type * as ShedEngine from '../../sheds/app/shed-engine.ts';
import type * as ShedSheets from '../../sheds/app/shed-sheets-a.ts';
import type { PlanKind } from './db.ts';

export interface DeckLotInput {
  lotW: number | null;
  lotD: number | null;
  houseW: number | null;
  houseD: number | null;
  houseL: number | null;
  front: number | null;
  deckX: number | null;
  street: string;
  rearReq: number | null;
  sideReq: number | null;
}

export interface ShedLotInput {
  lotW: number | null;
  lotD: number | null;
  houseW: number | null;
  houseD: number | null;
  houseL: number | null;
  front: number | null;
  shedRear: number | null;
  shedLeft: number | null;
  street: string;
  [k: string]: number | string | null;
}

export interface CleanDeckDesign {
  shape: 'rect' | 'L';
  wingSide: 'left' | 'right';
  wingW: number;
  wingD: number;
  width: number;
  depth: number;
  height: number;
  attach: 'ledger' | 'free';
  decking: 'wood54' | 'wood2x' | 'composite';
  stairs: 'none' | 'front' | 'left' | 'right';
  species: 'southernPine' | 'douglasFirLarch_hemFir_sprucePineFir' | 'redwood_westernCedars_ponderosaPine_redPine';
  soil: number;
  frost: number;
  snow: number;
  stairPos: number;
  state: '' | 'FL' | 'CA' | 'WA' | 'other';
  lot: DeckLotInput;
  [k: string]: unknown;
}

export interface CleanShedDesign {
  width: number;
  length: number;
  pitch: '4' | '6' | '8' | '12';
  door: '36' | '48' | '60' | '72';
  doorWall: 'front' | 'side';
  windows: '0' | '1' | '2';
  load: 'LL20' | 'S30' | 'S50' | 'S70' | 'over';
  wind: '110' | '115' | '120' | '130' | '135' | '140';
  exposure: 'B' | 'C' | 'D';
  sdc: 'B' | 'D0' | 'D1' | 'D2' | 'E';
  species: 'SPF' | 'DFL' | 'HF' | 'SP';
  state: '' | 'FL' | 'other';
  hill: boolean;
  lot: ShedLotInput;
  [k: string]: unknown;
}

export type CleanDesign = CleanDeckDesign | CleanShedDesign;

export interface RenderMeta {
  project: string;
  date: string;
  preview?: boolean;
  owner?: string;
  address?: string;
}

export interface SheetSvg {
  id: string;
  svg: string;
}

export type DesignResult =
  | ReturnType<typeof DeckEngine.design>
  | ReturnType<typeof ShedEngine.design>
  | { ok: false; reason: string };

interface LoadedEngines {
  deck: {
    Deck: { design: typeof DeckEngine.design };
    Sheets: { sheets: typeof DeckSheets.sheets };
  };
  shed: {
    Shed: { design: typeof ShedEngine.design };
    ShedSheets: { sheets: typeof ShedSheets.sheets };
  };
  fonts: { regular: Buffer; bold: Buffer };
}

const DECK_NUM = ['wingW', 'wingD', 'width', 'depth', 'height', 'soil', 'frost', 'snow', 'stairPos'] as const;
const DECK_ENUM: Record<string, readonly string[]> = {
  shape: ['rect', 'L'],
  wingSide: ['left', 'right'],
  attach: ['ledger', 'free'],
  decking: ['wood54', 'wood2x', 'composite'],
  stairs: ['none', 'front', 'left', 'right'],
  species: ['southernPine', 'douglasFirLarch_hemFir_sprucePineFir', 'redwood_westernCedars_ponderosaPine_redPine'],
  state: ['', 'FL', 'CA', 'WA', 'other'],
};
const DECK_LOT = ['lotW', 'lotD', 'houseW', 'houseD', 'houseL', 'front', 'deckX', 'street', 'rearReq', 'sideReq'] as const;

const SHED_NUM = ['width', 'length'] as const;
const SHED_ENUM: Record<string, readonly string[]> = {
  pitch: ['4', '6', '8', '12'],
  door: ['36', '48', '60', '72'],
  doorWall: ['front', 'side'],
  windows: ['0', '1', '2'],
  load: ['LL20', 'S30', 'S50', 'S70', 'over'],
  wind: ['110', '115', '120', '130', '135', '140'],
  exposure: ['B', 'C', 'D'],
  sdc: ['B', 'D0', 'D1', 'D2', 'E'],
  species: ['SPF', 'DFL', 'HF', 'SP'],
  state: ['', 'FL', 'other'],
};
const SHED_LOT = ['lotW', 'lotD', 'houseW', 'houseD', 'houseL', 'front', 'shedRear', 'shedLeft', 'street'] as const;

const DECK_DEFAULT: CleanDeckDesign = {
  shape: 'rect', wingSide: 'right', wingW: 10, wingD: 18, width: 15, depth: 12, height: 48,
  attach: 'ledger', decking: 'composite', stairs: 'front', species: 'southernPine',
  soil: 2000, frost: 24, snow: 40, stairPos: 0.72, state: '',
  lot: { lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, deckX: 12, street: '', rearReq: null, sideReq: null },
};

const SHED_DEFAULT: CleanShedDesign = {
  width: 10, length: 12, pitch: '6', door: '48', doorWall: 'front', windows: '1',
  load: 'S30', wind: '115', exposure: 'B', sdc: 'B', species: 'SPF', state: '', hill: false,
  lot: { lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, shedRear: 10, shedLeft: 8, street: '' },
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object';
}

function clean<T extends Record<string, unknown>>(
  raw: unknown,
  def: T,
  num: readonly string[],
  en: Record<string, readonly string[]>,
  lotk: readonly string[],
): T {
  const o = JSON.parse(JSON.stringify(def)) as Record<string, unknown>;
  if (!isRecord(raw)) return o as T;
  for (const k of num) {
    const v = raw[k];
    if (v != null && isFinite(Number(v))) o[k] = Number(v);
  }
  for (const [k, vals] of Object.entries(en)) {
    const v = raw[k];
    if (v != null && vals.includes(String(v))) o[k] = String(v);
  }
  if ('hill' in def) o.hill = Boolean(raw.hill);
  const lot = isRecord(raw.lot) ? raw.lot : {};
  const outLot = o.lot as Record<string, number | string | null>;
  for (const k of lotk) {
    if (!(k in lot)) continue;
    const v = lot[k];
    if (k === 'street') outLot.street = String(v ?? '').slice(0, 60);
    else outLot[k] = v === null || v === '' ? null : isFinite(Number(v)) ? Number(v) : outLot[k];
  }
  return o as T;
}

export function cleanDesign(kind: 'shed', raw: unknown): CleanShedDesign;
export function cleanDesign(kind: 'deck', raw: unknown): CleanDeckDesign;
export function cleanDesign(kind: PlanKind, raw: unknown): CleanDesign;
export function cleanDesign(kind: PlanKind, raw: unknown): CleanDesign {
  return kind === 'shed'
    ? clean(raw, SHED_DEFAULT, SHED_NUM, SHED_ENUM, SHED_LOT)
    : clean(raw, DECK_DEFAULT, DECK_NUM, DECK_ENUM, DECK_LOT);
}

let engines: LoadedEngines | null = null;

function requireEngines(): LoadedEngines {
  if (!engines) throw new Error('render engines not loaded');
  return engines;
}

export async function load(srcDir: string): Promise<LoadedEngines> {
  const imp = (f: string): Promise<unknown> => import(pathToFileURL(path.join(srcDir, f)).href);
  const [deckEngine, deckSheets, shedEngine, shedSheets] = (await Promise.all([
    imp('app/engine.ts'),
    imp('app/sheets.ts'),
    imp('sheds/app/shed-engine.ts'),
    imp('sheds/app/shed-sheets-a.ts'),
  ])) as [typeof DeckEngine, typeof DeckSheets, typeof ShedEngine, typeof ShedSheets];
  const fctx: { window: { PDF_FONTS?: { regular: string; bold: string } } } = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(srcDir, 'app/pdffont.js'), 'utf8'), fctx);
  if (!fctx.window.PDF_FONTS) throw new Error('PDF_FONTS missing');
  engines = {
    deck: { Deck: { design: deckEngine.design }, Sheets: { sheets: deckSheets.sheets } },
    shed: { Shed: { design: shedEngine.design }, ShedSheets: { sheets: shedSheets.sheets } },
    fonts: {
      regular: Buffer.from(fctx.window.PDF_FONTS.regular, 'base64'),
      bold: Buffer.from(fctx.window.PDF_FONTS.bold, 'base64'),
    },
  };
  return engines;
}

export function ftName(kind: PlanKind, d: CleanDesign): string {
  if (kind === 'shed') {
    const s = d as CleanShedDesign;
    return `${s.width}' × ${s.length}' shed`;
  }
  const dk = d as CleanDeckDesign;
  return dk.shape === 'L' ? `L-shaped deck, ${dk.width + dk.wingW}' wide` : `${dk.width}' × ${dk.depth}' deck`;
}

export function design(kind: PlanKind, d: CleanDesign): DesignResult {
  const eng = requireEngines();
  try {
    if (kind === 'shed') {
      const s = d as CleanShedDesign;
      return eng.shed.Shed.design({ ...s, wind: +s.wind, pitch: +s.pitch, door: +s.door, windows: +s.windows });
    }
    return eng.deck.Deck.design(d as CleanDeckDesign);
  } catch {
    return { ok: false, reason: 'Could not size this design. Try other dimensions.' };
  }
}

export function sheets(kind: PlanKind, d: CleanDesign, meta: RenderMeta): SheetSvg[] {
  const eng = requireEngines();
  const r = design(kind, d);
  if (!r.ok) throw new Error(r.reason);
  if (kind === 'shed') return eng.shed.ShedSheets.sheets(r as ShedEngine.ShedDesign, meta);
  return eng.deck.Sheets.sheets(r as DeckEngine.Design, meta);
}

export function pdf(kind: PlanKind, d: CleanDesign, meta: RenderMeta): Promise<Buffer> {
  const eng = requireEngines();
  const list = sheets(kind, d, meta);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'TABLOID',
      layout: 'landscape',
      autoFirstPage: false,
      compress: true,
      info: {
        Title: `${kind === 'shed' ? 'Shed' : 'Deck'} plan set, ${meta.project}`,
        Author: 'Deckwright',
        Creator: 'Deckwright',
        Subject: meta.address || '',
      },
    });
    doc.registerFont('LS', eng.fonts.regular);
    doc.registerFont('LS-Bold', eng.fonts.bold);
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    for (const s of list) {
      doc.addPage();
      SVGtoPDF(doc, s.svg.replace(/font-family="[^"]*"/g, 'font-family="LS"'), 0, 0, {
        width: 1224,
        height: 792,
        preserveAspectRatio: 'xMidYMid meet',
        fontCallback: (_fam, bold) => (bold ? 'LS-Bold' : 'LS'),
        warningCallback: () => {},
      });
    }
    doc.end();
  });
}
