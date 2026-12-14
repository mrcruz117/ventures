export const HOSTED = 'https://claude.ai/artifact/LNuo9tcgefPSiYqBE49pwF';

export interface Where {
  href: string;
  framed: boolean;
  parent: string;
}

export function linkBase(w: Where): string {
  if (w.framed && /^https:\/\/claude\.ai$/.test(w.parent)) return HOSTED;
  const u = new URL(w.href);
  u.hash = '';
  return u.toString();
}

export function here(): Where {
  let framed = false;
  try { framed = window.self !== window.top; } catch { framed = true; }
  const anc = location.ancestorOrigins;
  const top = anc && anc.length ? anc[anc.length - 1] : undefined;
  let parent = top ?? '';
  if (!parent && document.referrer) {
    try { parent = new URL(document.referrer).origin; } catch { parent = ''; }
  }
  return { href: location.href, framed, parent };
}
