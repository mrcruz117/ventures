import { crest, hatchDefs } from "./crest.ts";
import type { Icon, Product } from "./products.ts";

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const icons: Record<Icon, string> = {
  deck: `<path d="M4 7h16M4 11h16M4 15h16M7 7v12M17 7v12M4 4h16"/>`,
  plane: `<path d="M21 4 3 11l7 2 2 7 3-5 4 3z"/><path d="m10 13 11-9"/>`,
  box: `<path d="m4 8 8-4 8 4v8l-8 4-8-4z"/><path d="m4 8 8 4 8-4M12 12v8"/>`,
  letter: `<rect x="3" y="6" width="18" height="12" rx="1"/><path d="m3 8 9 6 9-6"/>`,
  glass: `<circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 6 6"/>`,
  bolt: `<path d="M13 2 5 13h6l-1 9 8-12h-6z"/>`,
  tag: `<path d="M3 4h8l10 10-7 7L4 11z"/><circle cx="8" cy="8.5" r="1.6"/>`,
};

const markShield = "M6 5H58V30C58 48 46 58 32 65C18 58 6 48 6 30Z";

const mark = (p: Product): string =>
  `<svg class="mk" viewBox="0 0 64 70" aria-hidden="true"><path d="${markShield}" transform="translate(2 2)" fill="var(--ink)"/><path d="${markShield}" fill="url(#m-${p.tincture})" stroke="var(--ink)" stroke-width="2"/><circle cx="32" cy="31" r="18.5" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.6"/><g transform="translate(18.8 17.8) scale(1.1)" fill="none" stroke="var(--ink)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[p.icon]}</g></svg>`;

const item = (p: Product): string => {
  const name = p.url ? `<a href="${esc(p.url)}">${esc(p.name)}</a>` : esc(p.name);
  return `<li>${mark(p)}<div><h3>${name}</h3><p>${esc(p.line)}</p><p class="bz">${esc(p.blazon)}</p></div></li>`;
};

const fonts = "family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400&family=Inter:wght@400;500";

const grain = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .4 0 0 0 0 .3 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")`;

export const renderPage = (list: readonly Product[], year: number): string => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Squire Labs</title>
<meta name="claude:search" content="The one-page website of Squire Labs, a small studio that builds useful software tools. An engraved heraldic crest with a crossed quill and wrench sits over the motto At your service, followed by the studio's tools, each with its own small hatched shield and a tongue-in-cheek heraldic blazon. Reads like a company homepage or studio portfolio page.">
<meta name="description" content="Squire Labs is a small studio that builds useful software tools. They do the paperwork and the chores, so you don’t have to.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?${fonts}&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--paper:light-dark(#faf8f3,#16140f);--ink:light-dark(#1f1c17,#ece5d6);--soft:light-dark(#5f584d,#ada493);--rule:light-dark(#ddd6c8,#38332a);--accent:light-dark(#23409a,#9fb1f0);--foot:light-dark(#1f1c17,#0d0c09);--foot-ink:#d9d1c1;--disp:"Fraunces",Georgia,serif;--body:"Inter",system-ui,sans-serif}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
html{scroll-padding-top:24px}
body{margin:0;background:var(--paper) ${grain};color:var(--ink);font:17px/1.6 var(--body);overflow-x:clip;-webkit-font-smoothing:antialiased}
h1,h2,h3{font-family:var(--disp);font-weight:400;line-height:1.05;margin:0}
a{color:inherit}
a:focus-visible{outline:2px solid var(--accent);outline-offset:4px;border-radius:2px}
.band{padding-left:max(6vw,22px,env(safe-area-inset-left,0px));padding-right:max(6vw,22px,env(safe-area-inset-right,0px))}
.wrap{max-width:1080px;margin:0 auto}
nav{display:flex;align-items:center;justify-content:space-between;padding-block:14px;border-bottom:1px solid var(--rule)}
.home{display:inline-flex;align-items:center;gap:10px;min-height:44px;text-decoration:none;font-family:var(--disp);font-size:19px;font-weight:600}
.home svg{width:22px;height:24px}
nav ul{display:flex;list-style:none;margin:0;padding:0}
nav ul a{display:inline-flex;align-items:center;min-height:44px;padding:0 0 0 22px;text-decoration:none;font-size:15px;color:var(--soft)}
nav ul a:hover{color:var(--ink)}
.hero{text-align:center;padding-block:clamp(28px,5vw,64px) clamp(48px,8vw,104px)}
.crest{display:block;width:min(100%,440px);height:auto;margin:0 auto}
.motto{font-family:var(--disp);font-style:italic;font-size:22px;fill:var(--ink)}
.hero h1{font-size:clamp(48px,9vw,96px);font-weight:600;letter-spacing:-.02em;margin-top:clamp(18px,3vw,32px)}
.hero p{font-size:clamp(18px,2vw,21px);line-height:1.5;max-width:31ch;margin:14px auto 0;color:var(--soft)}
.orn{display:flex;align-items:center;gap:16px;justify-content:center;color:var(--ink)}
.orn::before,.orn::after{content:"";height:1px;background:var(--rule);flex:1;max-width:220px}
.orn svg{width:26px;height:14px}
.tools{padding-block:clamp(40px,7vw,96px)}
.tools header{text-align:center;max-width:36ch;margin:0 auto}
h2{font-size:clamp(34px,5vw,52px);font-weight:600;letter-spacing:-.015em}
.tools header p{color:var(--soft);margin:12px 0 0}
.tools ul{list-style:none;padding:0;margin:clamp(32px,5vw,56px) 0 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:clamp(30px,4vw,48px) clamp(32px,6vw,80px)}
.tools li{display:grid;grid-template-columns:72px minmax(0,1fr);gap:20px;align-items:start}
.mk{width:72px;height:79px;display:block}
.tools h3{font-size:28px;font-weight:600;letter-spacing:-.01em;margin-top:2px}
.tools h3 a{text-decoration-color:var(--accent);text-underline-offset:5px}
.tools p{margin:6px 0 0;font-size:16px;line-height:1.5}
.tools .bz{font-family:var(--disp);font-style:italic;color:var(--accent);font-size:16px;margin-top:8px}
.why{padding-block:clamp(40px,7vw,96px);border-top:1px solid var(--rule)}
.why .wrap{max-width:640px;text-align:center}
.why p{font-family:var(--disp);font-size:clamp(20px,2.6vw,26px);line-height:1.45;margin:22px 0 0}
.why p+p{font-family:var(--body);font-size:17px;color:var(--soft);line-height:1.6}
footer{background:var(--foot);color:var(--foot-ink);font-size:14px;padding-block:28px}
footer .wrap{display:flex;flex-wrap:wrap;gap:6px 24px;justify-content:space-between}
@media(prefers-reduced-motion:no-preference){.crest{animation:rise .9s cubic-bezier(.2,.7,.2,1) both}.spray{animation:fade 1.4s .3s both}@keyframes rise{from{opacity:0;transform:translateY(12px)}}@keyframes fade{from{opacity:0}}}
@media(max-width:600px){.crest{width:min(100%,340px)}.tools li{grid-template-columns:60px minmax(0,1fr);gap:16px}.mk{width:60px;height:66px}.tools h3{font-size:25px}}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${hatchDefs("m", 4, 0.8)}</defs></svg>
<div class="band"><div class="wrap">
<nav aria-label="Main">
<a class="home" href="#top" id="top"><svg viewBox="0 0 64 70" aria-hidden="true"><path d="${markShield}" fill="none" stroke="var(--ink)" stroke-width="5"/></svg>Squire Labs</a>
<ul><li><a href="#tools">Tools</a></li><li><a href="#why">About</a></li></ul>
</nav>
<header class="hero">
${crest("The Squire Labs crest: an engraved shield with three stars and a quill crossed over a wrench, between laurel sprays, over a ribbon reading At your service")}
<h1>Squire Labs</h1>
<p>A small studio that builds useful software tools. They do the paperwork and the chores, so you don’t have to.</p>
</header>
<div class="orn" aria-hidden="true"><svg viewBox="0 0 26 14"><path d="M13 1 L19 7 L13 13 L7 7Z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="13" cy="7" r="1.6" fill="currentColor"/><circle cx="2" cy="7" r="1.3" fill="currentColor"/><circle cx="24" cy="7" r="1.3" fill="currentColor"/></svg></div>
<main>
<section class="tools" id="tools" aria-labelledby="tools-h">
<header><h2 id="tools-h">The tools</h2><p>Each takes one tedious job off your hands. None are open yet; each gets its link here when it’s ready.</p></header>
<ul>
${list.map(item).join("\n")}
</ul>
</section>
<section class="why" id="why" aria-labelledby="why-h">
<div class="wrap">
<h2 id="why-h">Why a squire</h2>
<p>The knight gets the songs. The squire carries the kit, polishes the armour, minds the horse and keeps track of what’s owed to whom.</p>
<p>That’s the work we build for: the unglamorous jobs behind the real ones, done properly and done for you.</p>
</div>
</section>
</main>
</div></div>
<footer class="band"><div class="wrap">
<span>© ${year} Squire Labs LLC <em>(placeholder: company not yet formed)</em></span>
<span>Engraved by hand, more or less.</span>
</div></footer>
</body>
</html>
`;
