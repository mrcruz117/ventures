export type Tincture = "gules" | "azure" | "vert" | "purpure" | "sable" | "or" | "tenne";

const f = (n: number): string => n.toFixed(1);

export const hatchDefs = (prefix: string, gap = 5, w = 1): string => {
  const s = gap;
  const line = (d: string): string =>
    `<path d="${d}" stroke="var(--ink)" stroke-width="${w}" fill="none"/>`;
  const pat = (id: string, body: string, size = s): string =>
    `<pattern id="${prefix}-${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" fill="var(--paper)"/>${body}</pattern>`;
  return [
    pat("azure", line(`M0 ${s / 2}H${s}`)),
    pat("gules", line(`M${s / 2} 0V${s}`)),
    pat("vert", line(`M0 0L${s} ${s}M${-s / 2} ${s / 2}L${s / 2} ${s * 1.5}M${s / 2} ${-s / 2}L${s * 1.5} ${s / 2}`)),
    pat("purpure", line(`M${s} 0L0 ${s}M${s * 1.5} ${s / 2}L${s / 2} ${s * 1.5}M${s / 2} ${-s / 2}L${-s / 2} ${s / 2}`)),
    pat("sable", line(`M0 ${s / 2}H${s}M${s / 2} 0V${s}`)),
    pat("or", `<circle cx="${s / 2}" cy="${s / 2}" r="${w * 0.75}" fill="var(--ink)"/>`),
    pat("tenne", line(`M0 ${s / 2}H${s}M${s} 0L0 ${s}M${s * 1.5} ${s / 2}L${s / 2} ${s * 1.5}M${s / 2} ${-s / 2}L${-s / 2} ${s / 2}`)),
  ].join("");
};

const leafSpray = (side: 1 | -1): string => {
  const p0 = [200, 412], c = [200 - side * 175, 400], p1 = [200 - side * 150, 150];
  const pt = (t: number): [number, number] => {
    const u = 1 - t;
    return [u * u * p0[0]! + 2 * u * t * c[0]! + t * t * p1[0]!, u * u * p0[1]! + 2 * u * t * c[1]! + t * t * p1[1]!];
  };
  const tan = (t: number): number => {
    const dx = 2 * (1 - t) * (c[0]! - p0[0]!) + 2 * t * (p1[0]! - c[0]!);
    const dy = 2 * (1 - t) * (c[1]! - p0[1]!) + 2 * t * (p1[1]! - c[1]!);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  let stem = `M${p0[0]} ${p0[1]}Q${c[0]} ${c[1]} ${p1[0]} ${p1[1]}`;
  let leaves = "";
  const n = 9;
  for (let i = 1; i <= n; i++) {
    const t = 0.12 + (i / n) * 0.86;
    const [x, y] = pt(t);
    const a = tan(t);
    const sz = 1 - t * 0.35;
    for (const k of [1, -1]) {
      const rot = a + k * 38;
      leaves += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(sz)})"><path d="M0 0C8-7 26-7 34 0C26 7 8 7 0 0z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.4"/><path d="M3 0H29" stroke="var(--ink)" stroke-width=".8"/><path d="M10 2.5C15 4.5 21 4.5 26 2.5" stroke="var(--ink)" stroke-width=".7" fill="none"/></g>`;
    }
  }
  const [tx, ty] = pt(1);
  leaves += `<g transform="translate(${f(tx)} ${f(ty)}) rotate(${f(tan(1))})"><path d="M0 0C8-6 22-6 30 0C22 6 8 6 0 0z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.4"/></g>`;
  stem = `<path d="${stem}" fill="none" stroke="var(--ink)" stroke-width="2.2"/>`;
  return stem + leaves;
};

const outer = "M80 60H320V210C320 315 255 368 200 400C145 368 80 315 80 210Z";
const inner = "M92 72H308V210C308 306 250 354 200 384C150 354 92 306 92 210Z";

const mullet = (x: number, y: number, r: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.42 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${f(x + rr * Math.cos(a))} ${f(y + rr * Math.sin(a))}`);
  }
  return `<path d="M${pts.join("L")}Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>`;
};

const quillBarbs = (): string => {
  let d = "";
  for (let y = -150; y < 70; y += 7) d += `M0 ${y}L-40 ${y - 26}M0 ${y + 3}L40 ${y - 23}`;
  return `<path d="${d}" stroke="var(--ink)" stroke-width=".8"/>`;
};

export const crest = (label: string): string => `<svg class="crest" viewBox="0 0 400 470" role="img" aria-label="${label}">
<defs>${hatchDefs("c", 5, 1)}
<clipPath id="c-in"><path d="${inner}"/></clipPath>
<clipPath id="c-vane"><path d="M0-150C36-110 34-20 8 60H-8C-30-20-34-110 0-150Z"/></clipPath>
<path id="c-rb" d="M74 420Q200 458 326 420"/></defs>
<g class="spray">${leafSpray(1)}${leafSpray(-1)}</g>
<path d="${outer}" transform="translate(5 6)" fill="var(--ink)"/>
<path d="${outer}" fill="var(--paper)" stroke="var(--ink)" stroke-width="3"/>
<path d="${inner}" fill="url(#c-azure)" stroke="var(--ink)" stroke-width="1.6"/>
<g clip-path="url(#c-in)">
<path d="M92 72H308V138H92Z" fill="url(#c-or)" stroke="var(--ink)" stroke-width="1.6"/>
${mullet(140, 105, 17)}${mullet(200, 105, 17)}${mullet(260, 105, 17)}
<g transform="translate(200 262) rotate(-38) scale(.78)" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round">
<rect x="-12" y="-72" width="24" height="168" rx="12" fill="var(--paper)"/>
<path d="M5-62V84M9-56V78" stroke-width=".9"/>
<path d="M-12-131.8A34 34 0 1 0 12-131.8L12-104H-12Z" fill="var(--paper)"/>
<path d="M14-94A20 20 0 0 1 18-112M20-86A28 28 0 0 0 28-110" fill="none" stroke-width=".9"/>
<circle cy="112" r="22" fill="var(--paper)"/><circle cy="112" r="9" fill="var(--ink)"/>
</g>
<g transform="translate(200 262) rotate(38) scale(.78)" stroke="var(--ink)" stroke-linejoin="round">
<path d="M0-150C36-110 34-20 8 60H-8C-30-20-34-110 0-150Z" fill="var(--paper)" stroke-width="2.4"/>
<g clip-path="url(#c-vane)">${quillBarbs()}</g>
<path d="M0-150C36-110 34-20 8 60H-8C-30-20-34-110 0-150Z" fill="none" stroke-width="2.4"/>
<path d="M0-140V86" stroke-width="2.6"/>
<path d="M-7 86H7L0 122Z" fill="var(--ink)" stroke-width="1.2"/>
</g>
</g>
<path d="${inner}" fill="none" stroke="var(--ink)" stroke-width="1.6"/>
<path d="M76 400L28 392L46 420L24 448L76 438Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
<path d="M324 400L372 392L354 420L376 448L324 438Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
<path d="M58 430L76 438L74 421Z M342 430L324 438L326 421Z" fill="var(--ink)"/>
<path d="M74 400Q200 438 326 400V438Q200 476 74 438Z" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
<text class="motto"><textPath href="#c-rb" startOffset="50%" text-anchor="middle">At your service</textPath></text>
</svg>`;
