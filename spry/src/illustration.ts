import { chairStandFigure, type Figure, type Vec } from './figure.ts';

const S = 60;
const px = (v: Vec): Vec => ({ x: v.x * S + 160, y: 250 - v.y * S });
type Map = (v: Vec) => Vec;

const segment = (map: Map, a: Vec, b: Vec): string => {
  const p = map(a);
  const q = map(b);
  return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
};
const seg = (a: Vec, b: Vec): string => segment(px, a, b);

export function figurePath(f: Figure, map: Map = px): string {
  const elbow = { x: f.shoulder.x + 0.3, y: f.shoulder.y - 0.32 };
  const hand = { x: f.shoulder.x + 0.02, y: f.shoulder.y - 0.08 };
  return segment(map, f.ankle, f.knee) + segment(map, f.knee, f.hip) + segment(map, f.hip, f.shoulder) + segment(map, f.shoulder, elbow) + segment(map, elbow, hand);
}

export const headCentre = (f: Figure, map: Map = px): Vec => map({ x: f.nose.x - 0.22, y: f.nose.y + 0.05 });
const body = (f: Figure): string => figurePath(f);
const head = (f: Figure): Vec => headCentre(f);

const CHAIR = [seg({ x: -1.55, y: 0 }, { x: -1.55, y: 2.3 }), seg({ x: -1.55, y: 0.98 }, { x: -0.45, y: 0.98 }), seg({ x: -0.55, y: 0.98 }, { x: -0.55, y: 0 })].join('');

export function sceneSvg(rise: number, cls = 'scene'): string {
  const f = chairStandFigure(rise);
  const h = head(f);
  return `<svg class="${cls}" viewBox="0 0 320 270" aria-hidden="true">
    <path class="floor" d="M24 252H296"/>
    <path class="chair" d="${CHAIR}"/>
    <path class="body" d="${body(f)}"/>
    <circle class="head" r="17" cx="${h.x.toFixed(1)}" cy="${h.y.toFixed(1)}"/>
  </svg>`;
}

const riseAt = (cycle: number): number => {
  if (cycle < 0.15) return 0;
  if (cycle < 0.45) return (cycle - 0.15) / 0.3;
  if (cycle < 0.6) return 1;
  if (cycle < 0.9) return 1 - (cycle - 0.6) / 0.3;
  return 0;
};

export function animateScene(svg: SVGSVGElement): () => void {
  const path = svg.querySelector<SVGPathElement>('.body');
  const circle = svg.querySelector<SVGCircleElement>('.head');
  if (!path || !circle || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => undefined;
  const start = performance.now();
  let raf = 0;
  const tick = (now: number): void => {
    const f = chairStandFigure(riseAt(((now - start) % 2600) / 2600));
    const h = head(f);
    path.setAttribute('d', body(f));
    circle.setAttribute('cx', h.x.toFixed(1));
    circle.setAttribute('cy', h.y.toFixed(1));
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
