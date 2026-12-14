export type Tincture = "gules" | "azure" | "vert" | "purpure" | "sable" | "or" | "tenne";

const f = (n: number): string => (Math.round(n * 10) / 10).toString();

export const hatchDefs = (prefix: string, gap = 5, w = 1): string => {
  const s = gap;
  const line = (d: string): string =>
    `<path d="${d}" stroke="var(--ink)" stroke-width="${w}" fill="none"/>`;
  const pat = (id: string, body: string): string =>
    `<pattern id="${prefix}-${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse"><rect width="${s}" height="${s}" fill="var(--paper)"/>${body}</pattern>`;
  const shade = (id: string, g: number, sw: number): string =>
    `<pattern id="${prefix}-${id}" width="${g}" height="${g}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${g}" height="${g}" fill="var(--paper)"/><path d="M0 ${g / 2}H${g}" stroke="var(--ink)" stroke-width="${sw}"/></pattern>`;
  return [
    pat("azure", line(`M0 ${s / 2}H${s}`)),
    pat("gules", line(`M${s / 2} 0V${s}`)),
    pat("vert", line(`M0 0L${s} ${s}M${-s / 2} ${s / 2}L${s / 2} ${s * 1.5}M${s / 2} ${-s / 2}L${s * 1.5} ${s / 2}`)),
    pat("purpure", line(`M${s} 0L0 ${s}M${s * 1.5} ${s / 2}L${s / 2} ${s * 1.5}M${s / 2} ${-s / 2}L${-s / 2} ${s / 2}`)),
    pat("sable", line(`M0 ${s / 2}H${s}M${s / 2} 0V${s}`)),
    pat("or", `<circle cx="${s / 2}" cy="${s / 2}" r="${w * 0.7}" fill="var(--ink)"/>`),
    pat("tenne", line(`M0 ${s / 2}H${s}M${s} 0L0 ${s}M${s * 1.5} ${s / 2}L${s / 2} ${s * 1.5}M${s / 2} ${-s / 2}L${-s / 2} ${s / 2}`)),
    shade("shade", w * 2.4, w * 0.7),
  ].join("");
};

const rnd = (i: number): number => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

type Pt = [number, number];

const spray = (side: 1 | -1): string => {
  const p0: Pt = [200 - side * 18, 418];
  const c: Pt = [200 - side * 190, 392];
  const p1: Pt = [200 - side * 136, 132];
  const at = (t: number): Pt => {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
  };
  const ang = (t: number): number => {
    const dx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
    const dy = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  let out = "";
  const segs = 14;
  for (let i = 0; i < segs; i++) {
    const a = at(i / segs), b = at((i + 1) / segs);
    out += `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" stroke="var(--ink)" stroke-width="${f(3.4 - (2.4 * i) / segs)}" stroke-linecap="round"/>`;
  }
  const n = 15;
  for (let i = 0; i < n; i++) {
    const t = 0.08 + (i / n) * 0.9;
    const [x, y] = at(t);
    const k = i % 2 ? 1 : -1;
    const sz = (1.25 - 0.55 * t) * (0.9 + rnd(i + (side > 0 ? 0 : 40)) * 0.22);
    const rot = ang(t) + k * (34 + rnd(i * 3 + side) * 16);
    out += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(sz)} ${f(sz * k)})"><path d="M0 0C9-9 26-9 37 0C27 6 10 7 0 0Z" fill="var(--paper)"/><path d="M3 .6Q19 2 35 .2C26 5.5 10 6.6 3 .6Z" fill="url(#c-shade)"/><path d="M0 0C9-9 26-9 37 0C27 6 10 7 0 0Z" fill="none" stroke="var(--ink)" stroke-width="1.15"/><path d="M1 0Q19 .8 35 0" fill="none" stroke="var(--ink)" stroke-width=".8"/></g>`;
    if (i % 4 === 2) {
      const bx = x + Math.cos(((ang(t) - k * 90) * Math.PI) / 180) * 9;
      const by = y + Math.sin(((ang(t) - k * 90) * Math.PI) / 180) * 9;
      out += `<circle cx="${f(bx)}" cy="${f(by)}" r="4.2" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.1"/><path d="M${f(bx + 0.5)} ${f(by + 4)}a4 4 0 0 0 3.4-3.4" fill="none" stroke="var(--ink)" stroke-width="1.6"/>`;
    }
  }
  const [tx, ty] = at(1);
  out += `<g transform="translate(${f(tx)} ${f(ty)}) rotate(${f(ang(1))}) scale(.62)"><path d="M0 0C9-7 24-7 34 0C24 6 9 6 0 0Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6"/></g>`;
  return out;
};

const mullet = (x: number, y: number, r: number): string => {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.4 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push([x + rr * Math.cos(a), y + rr * Math.sin(a)]);
  }
  const p = (q: Pt): string => `${f(q[0])} ${f(q[1])}`;
  let facets = "";
  for (let i = 0; i < 10; i += 2) facets += `M${x} ${y}L${p(pts[i]!)}L${p(pts[(i + 1) % 10]!)}Z`;
  return `<path d="M${pts.map(p).join("L")}Z" fill="var(--paper)"/><path d="${facets}" fill="var(--ink)"/><path d="M${pts.map(p).join("L")}Z" fill="none" stroke="var(--ink)" stroke-width="1.3" stroke-linejoin="miter"/>`;
};

const engrave = (d: string, dx: number, dy: number, sw = 1): string =>
  `<path d="${d}" fill="var(--ink)" transform="translate(${f(dx)} ${f(dy)})"/><path d="${d}" fill="var(--paper)" stroke="var(--ink)" stroke-width="${sw}"/>`;

const local = (deg: number, s: number): Pt => {
  const r = (-deg * Math.PI) / 180;
  const g = 2.2 / s;
  return [g * Math.cos(r) - g * Math.sin(r), g * Math.sin(r) + g * Math.cos(r)];
};

const wrenchPath =
  "M9-65.3A32 32 0 0 0 11-126L11-102L-11-102L-11-126A32 32 0 0 0-9-65.3L-12 87.6A22 22 0 1 0 12 87.6Z";

const wrench = (): string => {
  const [dx, dy] = local(-38, 0.8);
  let hatch = "";
  for (let y = -62; y < 86; y += 2.6) hatch += `M3.5 ${f(y)}H14`;
  for (let r = 18; r <= 31; r += 2.6) hatch += `M${f(r * Math.cos(-0.35))} ${f(-96 + r * Math.sin(-0.35))}A${r} ${r} 0 0 1 ${f(r * Math.cos(1.25))} ${f(-96 + r * Math.sin(1.25))}`;
  for (let r = 12; r <= 21; r += 2.4) hatch += `M${f(r * Math.cos(-0.6))} ${f(106 + r * Math.sin(-0.6))}A${r} ${r} 0 0 1 ${f(r * Math.cos(1.4))} ${f(106 + r * Math.sin(1.4))}`;
  const hex = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${f(10 * Math.cos(a))} ${f(106 + 10 * Math.sin(a))}`;
  }).join("L");
  return `<g transform="translate(200 266) rotate(-38) scale(.8)">
<clipPath id="c-wr"><path d="${wrenchPath}"/></clipPath>
${engrave(wrenchPath, dx, dy, 1.3)}
<path d="${hatch}" clip-path="url(#c-wr)" stroke="var(--ink)" stroke-width=".9" fill="none"/>
<path d="M-3.5-56V72M3.5-56V72" stroke="var(--ink)" stroke-width=".9"/><path d="M-3.5-56Q0-62 3.5-56M-3.5 72Q0 78 3.5 72" fill="none" stroke="var(--ink)" stroke-width=".9"/>
<path d="M${hex}Z" fill="url(#c-shade)" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>
<path d="M-11-102H11" stroke="var(--ink)" stroke-width="2.4"/>
</g>`;
};

const quill = (): string => {
  const [dx, dy] = local(38, 0.8);
  const vane = "M-3 62C-22 34-30 0-29-34L-24-39L-30-46C-28-92-8-132 14-158C28-124 36-76 34-36L29-30L34-24C31 14 18 44 5 62Z";
  const sh = (t: number): Pt => {
    const u = 1 - t;
    return [2 * u * t * -10 + t * t * 14, u * u * 92 + 2 * u * t * -40 + t * t * -152];
  };
  let left = "", right = "";
  for (let i = 0; i < 34; i++) {
    const [x, y] = sh(0.13 + (i / 34) * 0.84);
    left += `M${f(x)} ${f(y)}q-18-8-44-30`;
  }
  for (let i = 0; i < 64; i++) {
    const [x, y] = sh(0.13 + (i / 64) * 0.84);
    right += `M${f(x)} ${f(y)}q18-6 44-30`;
  }
  const [mx, my] = sh(0.5);
  const [tx, ty] = sh(0.96);
  return `<g transform="translate(200 266) rotate(38) scale(.8)">
<clipPath id="c-vn"><path d="${vane}"/></clipPath>
${engrave(vane, dx, dy, 0.01)}
<g clip-path="url(#c-vn)" fill="none" stroke="var(--ink)"><path d="${left}" stroke-width=".45"/><path d="${right}" stroke-width=".6"/></g>
<path d="${vane}" fill="none" stroke="var(--ink)" stroke-width="1.3"/>
<path d="M0 92Q${f(mx - 4)} ${f(my)} ${f(tx)} ${f(ty)}" fill="none" stroke="var(--ink)" stroke-width="2"/>
<path d="M-3.2 96L-2.6 40Q0 36 2.6 40L3.2 96Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2"/>
<path d="M1 44V94" stroke="var(--ink)" stroke-width="1.2"/>
<path d="M-4 96H4L5 104Q2 112 0 124Q-2 112-5 104Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M0 104Q2 112 0 124Q4 112 5 104Z" fill="var(--ink)"/><path d="M0 106V116" stroke="var(--paper)" stroke-width=".8"/>
</g>`;
};

const outer = "M80 60H320V210C320 315 255 368 200 400C145 368 80 315 80 210Z";
const inner = "M92 72H308V210C308 306 250 354 200 384C150 354 92 306 92 210Z";

export const crest = (label: string): string => `<svg class="crest" viewBox="0 0 400 470" role="img" aria-label="${label}">
<defs>${hatchDefs("c", 4.6, 1)}
<clipPath id="c-in"><path d="${inner}"/></clipPath>
<path id="c-rb" d="M74 421Q200 459 326 421"/></defs>
<g class="spray">${spray(1)}${spray(-1)}</g>
<path d="${outer}" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.2"/>
<path d="M320 60V210C320 315 255 368 200 400" fill="none" stroke="var(--ink)" stroke-width="5.5"/>
<path d="${inner}" fill="url(#c-azure)"/>
<g clip-path="url(#c-in)">
<path d="M92 72H308V140H92Z" fill="url(#c-or)"/>
<path d="M92 140H308" stroke="var(--ink)" stroke-width="2"/><path d="M92 144H308" stroke="var(--ink)" stroke-width=".8"/>
${mullet(140, 106, 19)}${mullet(200, 106, 19)}${mullet(260, 106, 19)}
${wrench()}
${quill()}
</g>
<path d="${inner}" fill="none" stroke="var(--ink)" stroke-width="1.4"/>
<path d="M76 401L26 393L45 421L22 450L76 439Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M324 401L374 393L355 421L378 450L324 439Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M60 429L76 439L76 422Z M340 429L324 439L324 422Z" fill="url(#c-shade)" stroke="var(--ink)" stroke-width="1.2" stroke-linejoin="round"/>
<path d="M74 401Q200 439 326 401V439Q200 477 74 439Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6"/>
<path d="M74 405Q200 443 326 405M74 435Q200 473 326 435" fill="none" stroke="var(--ink)" stroke-width=".6"/>
<path d="M326 439Q200 477 74 439" fill="none" stroke="var(--ink)" stroke-width="3"/>
<text class="motto"><textPath href="#c-rb" startOffset="50%" text-anchor="middle">At your service</textPath></text>
</svg>`;
