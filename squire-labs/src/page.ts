import type { Icon, Product, Tincture } from "./products.ts";

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const tinctures: Record<Tincture, { field: string; ink: string }> = {
  gules: { field: "#c8321f", ink: "#fff" },
  azure: { field: "#2457b8", ink: "#fff" },
  vert: { field: "#2f7a4c", ink: "#fff" },
  purpure: { field: "#6a3d9a", ink: "#fff" },
  sable: { field: "#1d1916", ink: "#fff" },
  or: { field: "#f0b92e", ink: "#1d1916" },
  tenne: { field: "#b4621f", ink: "#fff" },
};

const icons: Record<Icon, string> = {
  deck: `<path d="M4 6h16M4 10h16M4 14h16M7 6v13M17 6v13"/>`,
  plane: `<path d="M21 4 3 11l7 2 2 7 3-5 4 3z"/><path d="m10 13 11-9"/>`,
  box: `<path d="m4 8 8-4 8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>`,
  letter: `<rect x="3" y="5" width="18" height="14" rx="1"/><path d="m3 7 9 6 9-6"/>`,
  glass: `<circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 6 6"/>`,
  bolt: `<path d="M13 2 5 13h6l-1 9 8-12h-6z"/>`,
  tag: `<path d="M3 4h8l10 10-7 7L4 11z"/><circle cx="8" cy="8.5" r="1.6"/>`,
};

const shieldPath = "M8 6h48v26c0 16-11 25-24 30C19 57 8 48 8 32z";

const emblem = (p: Product): string => {
  const t = tinctures[p.tincture];
  return `<svg class="em" viewBox="0 0 64 68" aria-hidden="true"><path d="${shieldPath}" fill="${t.field}"/><path d="M32 6h24v26c0 16-11 25-24 30z" fill="#000" opacity=".14"/><path d="${shieldPath}" fill="none" stroke="var(--rim)" stroke-width="2.5"/><g transform="translate(15 13) scale(1.42)" fill="none" stroke="${t.ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[p.icon]}</g></svg>`;
};

const row = (p: Product): string => {
  const name = p.url
    ? `<a href="${esc(p.url)}">${esc(p.name)}</a>`
    : esc(p.name);
  const status = p.url ? "Open" : "In the workshop";
  return `<li>${emblem(p)}<div><h3>${name}</h3><p>${esc(p.line)}</p></div><span class="st${p.url ? " live" : ""}">${status}</span></li>`;
};

const crest = `<svg class="crest" viewBox="0 0 300 330" role="img" aria-label="The Squire Labs crest: a gold shield with a quill and a wrench crossed, over a ribbon reading At your service">
<defs><clipPath id="sh"><path id="shp" d="M50 30h200v120c0 70-45 112-100 140C95 262 50 220 50 150z"/></clipPath>
<path id="rb" d="M40 286 Q150 312 260 286"/></defs>
<path d="M50 30h200v120c0 70-45 112-100 140C95 262 50 220 50 150z" transform="translate(14 14)" fill="var(--hero-deep)"/>
<g clip-path="url(#sh)"><rect x="40" y="20" width="220" height="280" fill="#f2bd34"/>
<rect x="150" y="20" width="110" height="280" fill="#d99c1c"/>
<path d="M58 38h184v6H58z" fill="#fbe08a"/>
<g transform="translate(150 150) rotate(-40)" fill="#1d1916">
<rect x="-8" y="-46" width="16" height="104" rx="8"/>
<path d="M0-96a28 28 0 1 1 0 56a28 28 0 1 1 0-56zM-9-100h18v34h-18z" fill-rule="evenodd"/>
<circle cx="0" cy="58" r="15"/><circle cx="0" cy="58" r="6" fill="#f2bd34"/></g>
<g transform="translate(150 150) rotate(40)">
<path d="M0-104C30-78 30-10 6 46h-12C-30-10-30-78 0-104z" fill="#fff"/>
<path d="M0-104C30-78 30-10 6 46H0z" fill="#e6ddd0"/>
<path d="M0-92V46" stroke="#1d1916" stroke-width="3"/>
<path d="M-6 46h12L0 74z" fill="#1d1916"/></g></g>
<path d="M50 30h200v120c0 70-45 112-100 140C95 262 50 220 50 150z" fill="none" stroke="#1d1916" stroke-width="7"/>
<path d="M18 270l34 4-8 14 8 14-38-6zM282 270l-34 4 8 14-8 14 38-6z" fill="#cfc6b8"/>
<path d="M40 270 Q150 296 260 270 v30 Q150 326 40 300z" fill="#fff"/>
<text font-family="Young Serif, Georgia, serif" font-size="19" fill="#1d1916" text-anchor="middle"><textPath href="#rb" startOffset="50%">At your service</textPath></text>
</svg>`;

export const renderPage = (list: readonly Product[], year: number): string => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Squire Labs</title>
<meta name="claude:search" content="The one-page website of Squire Labs, a small studio that builds useful software tools. It shows a gold heraldic crest on a red field, a short note on the name, and a list of the studio's products, each with its own little shield and a one-line description. Reads like a company homepage or studio portfolio page.">
<meta name="description" content="Squire Labs is a small studio that builds useful software tools: the paperwork and chores, done for you.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Young+Serif&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#15110e);--ink:light-dark(#1d1916,#f2ece3);--soft:light-dark(#5d544c,#b9ae9f);--rule:light-dark(#e6dfd5,#2e2620);--hero:light-dark(#c8321f,#9c2516);--hero-deep:light-dark(#9c2516,#6e180d);--gold:#f2bd34;--band:light-dark(#f2bd34,#231c15);--band-ink:light-dark(#1d1916,#f2ece3);--band-head:light-dark(#1d1916,#f2bd34);--rim:light-dark(#1d1916,#cfc6b8)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
html{scroll-padding-top:24px}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 "Instrument Sans",system-ui,sans-serif;overflow-x:clip}
h1,h2,h3{font-family:"Young Serif",Georgia,serif;font-weight:400;line-height:1.05;margin:0}
a{color:inherit}
a:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:4px}
.band{padding-block:clamp(36px,6vw,88px);padding-left:max(5vw,20px,env(safe-area-inset-left,0px));padding-right:max(5vw,20px,env(safe-area-inset-right,0px))}
.wrap{max-width:1140px;margin:0 auto}
header.band{background:var(--hero);color:#fff;padding-block:18px 0}
nav{display:flex;align-items:center;justify-content:space-between;gap:16px}
.mark{display:flex;align-items:center;gap:10px;text-decoration:none;font-family:"Young Serif",Georgia,serif;font-size:21px;white-space:nowrap}
.mark svg{width:26px;height:28px}
nav ul{display:flex;gap:4px;list-style:none;margin:0;padding:0}
nav ul a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;text-decoration:none;font-weight:500}
nav ul a:hover{text-decoration:underline;text-underline-offset:4px}
.hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);align-items:center;gap:clamp(16px,4vw,56px);padding-block:clamp(24px,5vw,64px) clamp(40px,6vw,80px)}
.hero h1{font-size:clamp(46px,8vw,92px);letter-spacing:-.01em}
.hero p{font-size:clamp(18px,2.1vw,22px);max-width:30ch;margin:18px 0 0;color:#fff}
.crest{width:100%;max-width:400px;height:auto;justify-self:center;display:block}
.tools h2,.why h2{font-size:clamp(32px,4.4vw,48px)}
.tools .lede{color:var(--soft);margin:12px 0 0;max-width:52ch}
.tools ul{list-style:none;padding:0;margin:clamp(24px,4vw,44px) 0 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,460px),1fr));column-gap:48px}
.tools li{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:16px;align-items:center;padding:20px 0;border-top:1px solid var(--rule)}
.em{width:56px;height:60px;display:block}
.tools h3{font-size:25px}
.tools h3 a{text-decoration:none}
.tools p{margin:4px 0 0;color:var(--soft);font-size:16px;line-height:1.45}
.st{font-size:13px;font-weight:600;color:var(--soft);border:1px solid var(--rule);border-radius:99px;padding:4px 10px;white-space:nowrap}
.st.live{color:var(--hero);border-color:currentColor}
.why{background:var(--band);color:var(--band-ink)}
.why .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:clamp(16px,5vw,72px);align-items:start}
.why h2{color:var(--band-head)}
.why p{margin:0 0 14px;font-size:clamp(17px,1.8vw,20px);max-width:50ch}
.why p:last-child{margin:0}
footer{background:#1d1916;color:#cfc6b8;font-size:14px}
footer .wrap{display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between}
footer.band{padding-block:28px}
@media(max-width:720px){
.hero{grid-template-columns:minmax(0,1fr);text-align:center;padding-top:8px}
.hero p{margin-inline:auto}
.crest{max-width:min(250px,62vw);grid-row:1}
.why .wrap{grid-template-columns:minmax(0,1fr)}
.tools li{grid-template-columns:48px minmax(0,1fr);row-gap:6px}
.em{width:48px;height:52px;grid-row:span 2;align-self:start}
.st{justify-self:start;grid-column:2}
nav ul a{padding:0 8px}
}
</style>
</head>
<body>
<header class="band">
<div class="wrap">
<nav aria-label="Main">
<a class="mark" href="#top" id="top"><svg viewBox="0 0 64 68" aria-hidden="true"><path d="${shieldPath}" fill="#f2bd34" stroke="#1d1916" stroke-width="3"/></svg>Squire Labs</a>
<ul><li><a href="#tools">Tools</a></li><li><a href="#why">About</a></li></ul>
</nav>
<div class="hero">
<div>
<h1>Squire Labs</h1>
<p>A small studio that builds useful software tools. They do the paperwork and the chores, so you don’t have to.</p>
</div>
${crest}
</div>
</div>
</header>
<main>
<section class="band tools" id="tools" aria-labelledby="tools-h">
<div class="wrap">
<h2 id="tools-h">The tools</h2>
<p class="lede">Each one takes a single tedious job off your hands. None are open yet; they’re still being forged.</p>
<ul>
${list.map(row).join("\n")}
</ul>
</div>
</section>
<section class="band why" id="why" aria-labelledby="why-h">
<div class="wrap">
<h2 id="why-h">Why “squire”</h2>
<div>
<p>The knight gets the songs. The squire carries the kit, polishes the armour, minds the horse and keeps track of what’s owed to whom.</p>
<p>That’s the job we build for: the unglamorous work behind the work, done properly and done for you.</p>
</div>
</div>
</section>
</main>
<footer class="band">
<div class="wrap">
<span>© ${year} Squire Labs LLC <em>(placeholder: company not yet formed)</em></span>
<span>Made with care, and a lot of polishing.</span>
</div>
</footer>
</body>
</html>
`;
