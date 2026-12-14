import type { Icon } from "./products.ts";

const ink = `stroke="var(--ink)"`;
const solid = (d: string, w = 1.3): string =>
  `<path d="${d}" fill="var(--ink)" transform="translate(1.3 1.3)"/><path d="${d}" fill="var(--paper)" ${ink} stroke-width="${w}" stroke-linejoin="round"/>`;
const shade = (d: string): string =>
  `<path d="${d}" fill="url(#m-shade)" ${ink} stroke-width="1.1" stroke-linejoin="round"/>`;
const line = (d: string, w = 0.8): string =>
  `<path d="${d}" fill="none" ${ink} stroke-width="${w}" stroke-linecap="round"/>`;

const plank = (y: number): string =>
  solid(`M12 ${y}H52V${y + 8}H12Z`, 1.4) +
  line(`M17 ${y + 2.6}C24 ${y + 1.4} 30 ${y + 3.8} 38 ${y + 2.4}S46 ${y + 2.2} 48 ${y + 3}`, 0.6) +
  `<circle cx="16" cy="${y + 3.3}" r=".9" fill="var(--ink)"/><circle cx="48" cy="${y + 3.3}" r=".9" fill="var(--ink)"/>`;

export const charges: Record<Icon, string> = {
  deck: plank(13) + plank(25.5) + plank(38),
  plane:
    solid("M10 33L54 15L31 41Z") +
    shade("M31 41L54 15L35 49Z") +
    solid("M31 41L35 49L29 46Z", 1.1) +
    line("M31 41L54 15", 1),
  box:
    solid("M16 22L32 14L48 22V40L32 49L16 40Z") +
    line("M16 22L32 30L48 22M32 30V49", 1.2) +
    shade("M32 30L48 22V40L32 49Z") +
    solid("M23 18.5L39 26.5L39 31L23 23Z", 1) +
    line("M20 37q3.5-6 9-3.5M29 33.5l-.5 3.2M29 33.5l-3.2-.2", 1.1),
  letter:
    solid("M12 19H52V45H12Z") +
    shade("M52 19L37 32L52 45Z") +
    line("M12 45L27 32M12 19L32 35L52 19", 1.2) +
    `<circle cx="32" cy="35" r="5.4" fill="var(--ink)"/><circle cx="32" cy="35" r="3.2" fill="none" stroke="var(--paper)" stroke-width=".8"/>`,
  glass:
    `<circle cx="28" cy="27" r="14.5" fill="var(--ink)" transform="translate(1.3 1.3)"/><circle cx="28" cy="27" r="14.5" fill="var(--ink)"/><circle cx="28" cy="27" r="10.5" fill="var(--paper)" ${ink} stroke-width="1"/>` +
    shade("M28 37.5A10.5 10.5 0 0 0 38.5 27A12 12 0 0 1 28 37.5Z") +
    line("M21 23a8 8 0 0 1 5.5-4.6", 1.4) +
    solid("M37.5 38.5L40.5 35.5L52 47Q53 50 49 50.5Z") +
    shade("M40.5 35.5L52 47Q53 50 49 50.5L45 44Z"),
  bolt:
    solid("M38 10L20 33H31L23 54L46 27H35L44 10Z") +
    shade("M44 10L35 27H46L23 54L37 31H31Z"),
  tag:
    solid("M12 19H37L49 31L37 43H12Z") +
    shade("M12 39H39L37 43H12Z") +
    `<circle cx="40.5" cy="31" r="2.6" fill="var(--paper)" ${ink} stroke-width="1.1"/>` +
    line("M42.5 29.5C48 24 52 18 48 12", 1.1) +
    line("M16 25H31M16 29.5H33M16 34H27", 0.9),
};
