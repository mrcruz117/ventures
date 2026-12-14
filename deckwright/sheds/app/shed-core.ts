import { SPECIES } from './shed-engine.ts';
import type { ShedDesign } from './shed-engine.ts';
import { SW, SH, TB, T, L, R, fitLines } from '../../app/draw.ts';

export interface ShedSheetOpts { date: string; project: string; owner?: string; address?: string; preview?: boolean }
export interface ShedMeta extends ShedSheetOpts { idx: number; total: number }

export * from '../../app/draw.ts';

export function frame(d: ShedDesign, num: string, title: string, scale: string | null, body: string, meta: ShedMeta): string {
  const date = meta.date;
  const rows = [
    ['PROJECT', meta.project], ['SITE ADDRESS', '________________________'], ['OWNER', '________________________'],
    ['DESIGN BASIS', '2021 IRC, prescriptive'], ['ROOF LOAD', d.load === 'LL20' ? '20 psf roof live load' : `${d.load.slice(1)} psf ground snow`], ['WIND / SEISMIC', `${d.V} mph, Exp ${d.exp}, SDC ${d.sdc}`], ['LUMBER', `No. 2 ${SPECIES[d.species]}`],
    ['DATE', date], ['SCALE', scale || 'As noted']
  ];
  if (meta.owner) rows[2][1] = meta.owner;
  if (meta.address) rows[1][1] = meta.address;
  let tb = R(TB, 20, SW - TB - 20, SH - 40, { w: 2.4 });
  tb += `<rect x="${TB}" y="20" width="${SW - TB - 20}" height="96" fill="#111"/>`;
  tb += T(TB + 20, 64, 'DECKWRIGHT', { s: 30, w: 800, f: '#fff' }) + T(TB + 20, 94, 'Shed plan set', { s: 15, f: '#fff' });
  rows.forEach(([k, v], i) => { const y = 146 + i * 60; tb += T(TB + 20, y, k, { s: 12, f: '#666', w: 700 }) + fitLines(v).map(([t, sz, dy]) => T(TB + 20, y + dy, t, { s: sz })).join('') + L(TB, y + 40, SW - 20, y + 40, { w: 0.6 }); });
  ['Prescriptive design per 2021 IRC', 'from owner-supplied inputs.', 'Not engineered. Not sealed.'].forEach((t, i) => { tb += T(TB + 20, 792 + i * 17, t, { s: 13, f: '#111', w: i === 2 ? 700 : 400 }); });
  tb += T(TB + 20, 720, 'SHEET', { s: 12, f: '#666', w: 700 }) + T(TB + 20, 750, title, { s: 20, w: 700 });
  tb += `<rect x="${TB}" y="${SH - 250}" width="${SW - TB - 20}" height="230" fill="#e4002b"/>`;
  tb += T(TB + 20, SH - 120, num, { s: 120, w: 800, f: '#fff' }) + T(TB + 24, SH - 60, `${meta.idx} of ${meta.total}`, { s: 18, f: '#fff' });
  const wm = meta.preview ? `<g opacity="0.06" font-family="Archivo, sans-serif" font-weight="800">${T(700, 620, 'PREVIEW', { s: 200, a: 'middle', r: -24, f: '#e4002b' })}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SW} ${SH}" font-family="'Archivo Narrow', 'Archivo', Arial, sans-serif" class="sheet"><rect width="${SW}" height="${SH}" fill="#fff"/>${R(20, 20, SW - 40, SH - 40, { w: 2.4 })}${body}${tb}${wm}</svg>`;
}
