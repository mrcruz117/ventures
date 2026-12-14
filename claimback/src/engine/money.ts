export function parseAmount(raw: string): number {
  let s = raw.trim();
  if (!s) return 0;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(/[^\d.,\-]/g, '');
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1); }
  s = s.replace(/-/g, '');
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    s = /,\d{1,2}$/.test(s) && (s.match(/,/g) ?? []).length === 1 ? s.replace(',', '.') : s.replace(/,/g, '');
  } else if ((s.match(/\./g) ?? []).length > 1) {
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return 0;
  return neg ? -n : n;
}

export function parseQty(raw: string): number {
  const n = Math.round(parseAmount(raw));
  return Number.isFinite(n) ? n : 0;
}

const SYMBOLS: Record<string, string> = { USD: '$', CAD: 'CA$', AUD: 'A$', GBP: '£', EUR: '€', JPY: '¥', MXN: 'MX$', INR: '₹' };

export function money(n: number, currency = 'USD'): string {
  const sym = SYMBOLS[currency] ?? currency + ' ';
  const v = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? '-' : '') + sym + v;
}

export function money0(n: number, currency = 'USD'): string {
  const sym = SYMBOLS[currency] ?? currency + ' ';
  return sym + Math.round(n).toLocaleString('en-US');
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
