'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const PDFDocument = require('pdfkit');
const SVGtoPDF = require('svg-to-pdfkit');

const DECK_NUM = ['wingW', 'wingD', 'width', 'depth', 'height', 'soil', 'frost', 'snow', 'stairPos'];
const DECK_ENUM = { shape: ['rect', 'L'], wingSide: ['left', 'right'], attach: ['ledger', 'free'], decking: ['wood54', 'wood2x', 'composite'], stairs: ['none', 'front', 'left', 'right'], species: ['southernPine', 'douglasFirLarch_hemFir_sprucePineFir', 'redwood_westernCedars_ponderosaPine_redPine'], state: ['', 'FL', 'CA', 'WA', 'other'] };
const DECK_LOT = ['lotW', 'lotD', 'houseW', 'houseD', 'houseL', 'front', 'deckX', 'street', 'rearReq', 'sideReq'];
const SHED_NUM = ['width', 'length'];
const SHED_ENUM = { pitch: ['4', '6', '8', '12'], door: ['36', '48', '60', '72'], doorWall: ['front', 'side'], windows: ['0', '1', '2'], load: ['LL20', 'S30', 'S50', 'S70', 'over'], wind: ['110', '115', '120', '130', '135', '140'], exposure: ['B', 'C', 'D'], sdc: ['B', 'D0', 'D1', 'D2', 'E'], species: ['SPF', 'DFL', 'HF', 'SP'], state: ['', 'FL', 'other'] };
const SHED_LOT = ['lotW', 'lotD', 'houseW', 'houseD', 'houseL', 'front', 'shedRear', 'shedLeft', 'street'];
const DECK_DEFAULT = { shape: 'rect', wingSide: 'right', wingW: 10, wingD: 18, width: 15, depth: 12, height: 48, attach: 'ledger', decking: 'composite', stairs: 'front', species: 'southernPine', soil: 2000, frost: 24, snow: 40, stairPos: 0.72, state: '', lot: { lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, deckX: 12, street: '', rearReq: null, sideReq: null } };
const SHED_DEFAULT = { width: 10, length: 12, pitch: '6', door: '48', doorWall: 'front', windows: '1', load: 'S30', wind: '115', exposure: 'B', sdc: 'B', species: 'SPF', state: '', hill: false, lot: { lotW: 60, lotD: 120, houseW: 40, houseD: 36, houseL: 10, front: 25, shedRear: 10, shedLeft: 8, street: '' } };

function clean(raw, def, num, en, lotk) {
  const o = JSON.parse(JSON.stringify(def));
  if (!raw || typeof raw !== 'object') return o;
  for (const k of num) if (raw[k] != null && isFinite(+raw[k])) o[k] = +raw[k];
  for (const [k, vals] of Object.entries(en)) if (raw[k] != null && vals.includes(String(raw[k]))) o[k] = String(raw[k]);
  if ('hill' in def) o.hill = !!raw.hill;
  const lot = raw.lot && typeof raw.lot === 'object' ? raw.lot : {};
  for (const k of lotk) {
    if (!(k in lot)) continue;
    const v = lot[k];
    if (k === 'street') o.lot.street = String(v ?? '').slice(0, 60);
    else o.lot[k] = v === null || v === '' ? null : isFinite(+v) ? +v : o.lot[k];
  }
  return o;
}
const cleanDesign = (kind, raw) => kind === 'shed' ? clean(raw, SHED_DEFAULT, SHED_NUM, SHED_ENUM, SHED_LOT) : clean(raw, DECK_DEFAULT, DECK_NUM, DECK_ENUM, DECK_LOT);

let engines = null;
function load(srcDir) {
  const app = path.join(srcDir, 'app');
  const read = (f) => fs.readFileSync(path.join(app, f), 'utf8');
  const deck = vm.createContext({ console });
  deck.globalThis = deck;
  deck.IRC = JSON.parse(read('irc.json'));
  for (const f of ['engine.js', 'sheets.js']) vm.runInContext(read(f), deck, { filename: f });
  const shed = vm.createContext({ console });
  shed.globalThis = shed;
  shed.SHED_IRC = JSON.parse(read('shed-irc.json'));
  for (const f of ['shed-engine.js', 'shed-core.js', 'shed-sheets-b.js', 'shed-sheets-a.js']) vm.runInContext(read(f), shed, { filename: f });
  const fctx = { window: {} };
  vm.runInNewContext(read('pdffont.js'), fctx);
  engines = { deck, shed, fonts: { regular: Buffer.from(fctx.window.PDF_FONTS.regular, 'base64'), bold: Buffer.from(fctx.window.PDF_FONTS.bold, 'base64') } };
  return engines;
}

const ftName = (kind, d) => kind === 'shed' ? `${d.width}' × ${d.length}' shed` : d.shape === 'L' ? `L-shaped deck, ${d.width + d.wingW}' wide` : `${d.width}' × ${d.depth}' deck`;

function design(kind, d) {
  try {
    if (kind === 'shed') return engines.shed.Shed.design({ ...d, wind: +d.wind, pitch: +d.pitch, door: +d.door, windows: +d.windows });
    return engines.deck.Deck.design(d);
  } catch (e) {
    return { ok: false, reason: 'Could not size this design. Try other dimensions.' };
  }
}

function sheets(kind, d, meta) {
  const r = design(kind, d);
  if (!r.ok) throw new Error(r.reason);
  return kind === 'shed' ? engines.shed.ShedSheets.sheets(r, meta) : engines.deck.Sheets.sheets(r, meta);
}

function pdf(kind, d, meta) {
  const list = sheets(kind, d, meta);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'TABLOID', layout: 'landscape', autoFirstPage: false, compress: true, info: { Title: `${kind === 'shed' ? 'Shed' : 'Deck'} plan set, ${meta.project}`, Author: 'Deckwright', Creator: 'Deckwright', Subject: meta.address || '' } });
    doc.registerFont('LS', engines.fonts.regular);
    doc.registerFont('LS-Bold', engines.fonts.bold);
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    for (const s of list) {
      doc.addPage();
      SVGtoPDF(doc, s.svg.replace(/font-family="[^"]*"/g, 'font-family="LS"'), 0, 0, { width: 1224, height: 792, preserveAspectRatio: 'xMidYMid meet', fontCallback: (fam, bold) => (bold ? 'LS-Bold' : 'LS'), warningCallback: () => {} });
    }
    doc.end();
  });
}

module.exports = { load, cleanDesign, design, sheets, pdf, ftName };
