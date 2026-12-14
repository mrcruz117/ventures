const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENT[c] ?? c);
const okColor = (c: string | undefined, d: string): string => c && /^#[0-9a-f]{6}$/i.test(c) ? c : d;

export interface Brand { name: string; color?: string; ink?: string }
export interface Site {
  title?: string; productUrl?: string; footer?: string;
  brand: Brand;
  hero: { headline: string; sub: string; cta: string; note?: string };
  how: { title: string; steps: { title: string; text: string }[] };
  proof: { title: string; points: string[] };
  pricing?: { price: string; unit: string; includes: string[] };
  faq: { q: string; a: string }[];
  close: { headline: string };
}
type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };
export interface SiteOpts { img?: string; imgSquare?: string; cta?: string; head?: string }

export function siteCss(brand: Partial<Brand>): string {
  const c = okColor(brand.color, '#1d4ed8'), ink = okColor(brand.ink, '#0f172a');
  return `.lk{--c:${c};--ink:${ink};--mut:#5b6473;--ln:#e3e6ea;font:16px/1.55 Inter,system-ui,sans-serif;color:var(--ink);background:#fff}
.lk *{box-sizing:border-box;min-width:0}.lk h1,.lk h2,.lk h3{line-height:1.08;margin:0;font-weight:800;letter-spacing:-.015em}
.lk .w{max-width:1100px;margin:0 auto;padding:0 20px}
.lk nav{display:flex;align-items:center;gap:12px;padding:14px 20px;border-bottom:1px solid var(--ln)}
.lk nav b{font-size:19px;flex:1}.lk a.cta,.lk button.cta{display:inline-block;background:var(--c);color:#fff;text-decoration:none;border:0;border-radius:10px;padding:12px 18px;font-weight:700;font-size:16px;min-height:44px;cursor:pointer}
.lk nav .cta{padding:9px 14px;font-size:15px}
.lk .hero{padding-top:36px;padding-bottom:28px;display:grid;gap:24px}.lk .hero h1{font-size:clamp(34px,6vw,54px)}
.lk .hero p{font-size:18px;color:var(--mut);margin:12px 0 18px;max-width:34em}
.lk .hero img{width:100%;border-radius:14px;border:1px solid var(--ln);box-shadow:0 18px 40px -20px rgba(15,23,42,.35)}
.lk .small{font-size:14px;color:var(--mut);margin:10px 0 0}
.lk section{padding:34px 0;border-top:1px solid var(--ln)}.lk section h2{font-size:clamp(26px,4vw,34px);margin-bottom:18px}
.lk .steps{display:grid;gap:16px;counter-reset:s}.lk .steps div{padding-left:46px;position:relative}
.lk .steps div::before{counter-increment:s;content:counter(s);position:absolute;left:0;top:0;width:32px;height:32px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center;font-weight:800}
.lk .steps b{display:block;font-size:18px}.lk .steps p{margin:2px 0 0;color:var(--mut)}
.lk ul.ticks{list-style:none;padding:0;margin:0;display:grid;gap:10px}.lk ul.ticks li{padding-left:28px;position:relative}
.lk ul.ticks li::before{content:"";position:absolute;left:2px;top:7px;width:12px;height:7px;border-left:3px solid var(--c);border-bottom:3px solid var(--c);transform:rotate(-45deg)}
.lk .price{border:2px solid var(--c);border-radius:16px;padding:22px;max-width:420px}.lk .price .n{font-size:46px;font-weight:800;color:var(--c);line-height:1}
.lk .price .n small{font-size:16px;color:var(--mut);font-weight:600}.lk .price ul{margin:14px 0 18px}
.lk details{border-bottom:1px solid var(--ln);padding:12px 0}.lk summary{font-weight:700;cursor:pointer;min-height:28px}.lk details p{margin:8px 0 0;color:var(--mut)}
.lk .end{background:var(--ink);color:#fff;text-align:center;padding:40px 20px}.lk .end h2{font-size:30px;margin-bottom:16px}
.lk footer{padding:20px;font-size:14px;color:var(--mut)}
@media(min-width:820px){.lk .hero{grid-template-columns:1fr 1.1fr;align-items:center;padding-top:56px;padding-bottom:56px}.lk .steps{grid-template-columns:repeat(3,1fr)}}`;
}

export function siteBody(s: Site, { img = '', imgSquare = '', cta = 'start' }: SiteOpts = {}): string {
  const b: Partial<Brand> = s.brand || {};
  const btn = (t: string) => `<a class="cta" href="${esc(s.productUrl || '#')}" data-rw="${cta}">${esc(t)}</a>`;
  return `<div class="lk"><nav><b>${esc(b.name)}</b>${btn(s.hero.cta)}</nav>
<div class="w hero"><div><h1>${esc(s.hero.headline)}</h1><p>${esc(s.hero.sub)}</p>${btn(s.hero.cta)}${s.hero.note ? `<p class="small">${esc(s.hero.note)}</p>` : ''}</div>${img ? `<picture>${imgSquare ? `<source media="(max-width:600px)" srcset="${esc(imgSquare)}">` : ''}<img src="${esc(img)}" alt="${esc(b.name)} at work"></picture>` : ''}</div>
<section><div class="w"><h2>${esc(s.how.title)}</h2><div class="steps">${s.how.steps.map((x) => `<div><b>${esc(x.title)}</b><p>${esc(x.text)}</p></div>`).join('')}</div></div></section>
<section><div class="w"><h2>${esc(s.proof.title)}</h2><ul class="ticks">${s.proof.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div></section>
${s.pricing ? `<section><div class="w"><h2>Price</h2><div class="price"><div class="n">${esc(s.pricing.price)} <small>${esc(s.pricing.unit)}</small></div><ul class="ticks">${s.pricing.includes.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>${btn(s.hero.cta)}</div></div></section>` : ''}
<section><div class="w"><h2>Questions</h2>${s.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div></section>
<div class="end"><h2>${esc(s.close.headline)}</h2>${btn(s.hero.cta)}</div>
<footer class="w">${esc(s.footer || '')}</footer></div>`;
}

export function sitePage(s: Site, opts: SiteOpts = {}): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(s.title || s.brand.name)}</title><meta name="description" content="${esc(s.hero.sub)}"><style>body{margin:0}${siteCss(s.brand)}</style>${opts.head || ''}</head><body>${siteBody(s, opts)}</body></html>`;
}

export function validLaunch(x: unknown): string[] {
  const errs: string[] = [];
  const str = (v: unknown, n: number) => typeof v === 'string' && v.trim() && v.length <= n;
  if (!x || typeof x !== 'object') return ['not an object'];
  const l = x as { site?: DeepPartial<Site>; ads?: unknown };
  const s: DeepPartial<Site> = l.site || {};
  if (!str(s.brand?.name, 40)) errs.push('site.brand.name');
  if (!str(s.hero?.headline, 90)) errs.push('site.hero.headline');
  if (!str(s.hero?.sub, 240)) errs.push('site.hero.sub');
  if (!str(s.hero?.cta, 30)) errs.push('site.hero.cta');
  if (!Array.isArray(s.how?.steps) || s.how.steps.length !== 3) errs.push('site.how.steps (3)');
  if (!Array.isArray(s.proof?.points) || s.proof.points.length < 3) errs.push('site.proof.points');
  if (!Array.isArray(s.faq) || s.faq.length < 3) errs.push('site.faq');
  if (!str(s.close?.headline, 80)) errs.push('site.close.headline');
  if (!Array.isArray(l.ads) || l.ads.length !== 3) errs.push('ads (3)');
  else (l.ads as Record<string, unknown>[]).forEach((a, i) => {
    if (!/^[a-z0-9-]{3,30}$/.test(String(a.id || ''))) errs.push(`ads[${i}].id`);
    if (!str(a.primary, 400)) errs.push(`ads[${i}].primary`);
    if (!str(a.headline, 45)) errs.push(`ads[${i}].headline`);
  });
  return errs;
}
