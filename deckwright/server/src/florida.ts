export function zipIsFlorida(zip: unknown): boolean {
  const p = +String(zip).slice(0, 3);
  return (p >= 320 && p <= 339) || (p >= 341 && p <= 349);
}

export function mentionsFlorida(text: unknown): boolean {
  return /\bflorida\b|,\s*fl\b|\bfl\s+\d{5}\b/i.test(String(text || ''));
}

export const validZip = (z: unknown): boolean => /^\d{5}(-\d{4})?$/.test(String(z || '').trim());

export interface FloridaCheckInput {
  design?: { state?: unknown } | null;
  zip?: unknown;
  addr?: unknown;
}

export function blocked({ design, zip, addr }: FloridaCheckInput): boolean {
  return Boolean(design && design.state === 'FL') || zipIsFlorida(zip) || mentionsFlorida(addr);
}
