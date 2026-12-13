export const FIX = {
  'image-alt': 'Add an alt attribute that says what the image shows or does. Use alt="" for decoration.',
  'input-image-alt': 'Give the image button alt text that names its action.',
  'svg-img-alt': 'Give the SVG role="img" an aria-label or a <title>.',
  'role-img-alt': 'Give the role="img" element an aria-label.',
  'color-contrast': 'Darken the text or lighten the background until the ratio is at least 4.5:1 (3:1 for large text).',
  'link-name': 'Put text inside the link, or add an aria-label that says where it goes.',
  'button-name': 'Put text inside the button, or add an aria-label that names its action.',
  label: 'Connect a visible <label for> to the field, or wrap the field in its label.',
  'select-name': 'Connect a visible <label for> to the select.',
  'html-has-lang': 'Add lang="en" (or the page language) to the <html> element.',
  'html-lang-valid': 'Use a valid language code in <html lang>, such as "en" or "en-US".',
  'document-title': 'Give every page a <title> that says what the page is.',
  'aria-allowed-attr': 'Remove ARIA attributes the element’s role does not support.',
  'aria-required-attr': 'Add the ARIA attributes the role requires (for example aria-checked on role="checkbox").',
  'aria-valid-attr-value': 'Fix the ARIA attribute value; IDs it points to must exist.',
  'aria-hidden-focus': 'Remove focusable elements from inside aria-hidden regions, or drop aria-hidden.',
  'nested-interactive': 'Don’t put a button or link inside another button or link.',
  list: 'Only <li> elements may sit directly inside <ul> or <ol>.',
  listitem: 'Put <li> elements inside a <ul> or <ol>.',
  'duplicate-id-aria': 'Make IDs referenced by labels and ARIA unique.',
  'frame-title': 'Give each iframe a title that says what it contains.',
  'meta-viewport': 'Remove user-scalable=no and maximum-scale from the viewport meta tag.',
  'target-size': 'Make the tap target at least 24 by 24 CSS pixels, or space it out from its neighbours.',
  'autocomplete-valid': 'Use a valid autocomplete token such as "email", "name" or "tel".',
  'link-in-text-block': 'Underline links inside text, or give them 3:1 contrast with the surrounding text plus a non-colour cue on hover and focus.',
  'td-headers-attr': 'Point the headers attribute at header cells in the same table.',
  'th-has-data-cells': 'Remove empty header cells or give them data.',
  bypass: 'Add a "Skip to content" link as the first focusable element, pointing at <main id="main">.',
  'scrollable-region-focusable': 'Add tabindex="0" to the scrollable region so keyboard users can scroll it.',
  'heading-order': 'Don’t skip heading levels (an h2 should follow an h1, not an h4).',
  'empty-heading': 'Remove empty headings or give them text.',
  'definition-list': 'Only <dt>, <dd> and <div> groups may sit inside <dl>.',
  'video-caption': 'Add a <track kind="captions"> to the video.',
  'audio-caption': 'Provide a transcript or captions for the audio.',
  'blink': 'Remove blinking content.',
  'marquee': 'Replace the marquee with static content.',
  'server-side-image-map': 'Replace the server-side image map with ordinary links.',
  'area-alt': 'Give each image-map <area> alt text.',
  'object-alt': 'Give the <object> a text alternative.',
  'avoid-inline-spacing': 'Don’t set line-height, letter-spacing or word-spacing with !important in inline styles.',
  'aria-input-field-name': 'Give the ARIA input an accessible name with aria-label or aria-labelledby.',
  'aria-toggle-field-name': 'Give the toggle an accessible name.',
  'aria-command-name': 'Give the ARIA command (role="button", "link" or "menuitem") an accessible name.',
  'aria-progressbar-name': 'Give the progress bar an accessible name.',
  'aria-tooltip-name': 'Give the tooltip text content.',
  'aria-dialog-name': 'Give the dialog a name with aria-labelledby pointing at its heading.',
  'input-button-name': 'Give the input button a value or aria-label.',
};

export const CHECK_FIX = {
  '2.4.7': 'Add a visible :focus-visible style (for example outline: 3px solid on a colour with 3:1 contrast). Never set outline: none without a replacement.',
  '2.1.1': 'Use a real <button> or <a href>. If you must keep a div, add tabindex="0", a role, and handle Enter and Space.',
  '2.1.2': 'Let Tab and Shift+Tab leave the component. If it’s a modal, Escape must close it and return focus.',
  '2.4.1': 'Add a "Skip to content" link as the first focusable element, visible on focus, pointing at <main id="main">.',
  '2.4.3': 'Make the DOM order match the visual order, or remove positive tabindex values.',
  '2.4.11': 'Add scroll-padding-top equal to the sticky header’s height so focused elements scroll clear of it.',
  '3.2.1': 'Don’t navigate, submit or open windows when an element merely receives focus; wait for a click or Enter.',
  '1.4.10': 'Replace fixed widths with max-width: 100% and let the layout stack into one column below 640px.',
  '1.4.4': 'Use rem units and flexible containers so text can grow to 200% without being cut off.',
  '1.4.12': 'Don’t give text containers a fixed height; use min-height so the box grows with the text.',
  '1.3.4': 'Remove any CSS or script that locks the page to portrait or landscape.',
  '1.3.5': 'Add autocomplete tokens (name, email, tel, street-address…) to fields that ask for the user’s own details.',
  '3.1.1': 'Add lang="en" (or the page language) to the <html> element.',
  '3.2.3': 'Keep the navigation links in the same order on every page.',
  '3.2.4': 'Use the same link text for the same destination across pages.',
  '2.1.4': 'Let users turn off or remap single-key shortcuts, or make them work only when a control has focus.',
  '3.3.8': 'Allow pasting into password fields and support password managers; don’t require puzzles to log in.',
  '2.2.2': 'Give moving or auto-updating content a visible pause button, or stop it after 5 seconds.',
  '2.4.2': 'Give every page a <title> that says what the page is.',
  '2.4.6': 'Make headings describe the content under them.',
};

export function fixFor(finding) {
  if (finding.rule === 'color-contrast') { const c = contrastFix(finding.detail); if (c) return c; }
  return (finding.rule && FIX[finding.rule]) || CHECK_FIX[finding.c] || '';
}

const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function shift(color, other, need) {
  const base = hex(color);
  const darker = lum(hex(color)) <= lum(hex(other));
  for (let t = 0; t <= 1.0001; t += 0.01) {
    const c = toHex(base.map((v) => (darker ? v * (1 - t) : v + (255 - v) * t)));
    if (ratio(c, other) >= need) return c;
  }
  return null;
}

export function contrastFix(detail = '') {
  const m = detail.match(/contrast of ([\d.]+) \(foreground color: (#[0-9a-f]{3,6}), background color: (#[0-9a-f]{3,6}).*?Expected contrast ratio of ([\d.]+):1/i);
  if (!m) return '';
  const [, have, fg, bg, need] = m;
  const n = Number(need) + 0.05;
  const newBg = shift(bg, fg, n), newFg = shift(fg, bg, n);
  const opts = [];
  if (newFg) opts.push(`text ${fg} → ${newFg} (${ratio(newFg, bg).toFixed(2)}:1)`);
  if (newBg) opts.push(`background ${bg} → ${newBg} (${ratio(fg, newBg).toFixed(2)}:1)`);
  return `Currently ${have}:1, needs ${need}:1. Nearest passing colours: ${opts.join(', or ')}.`;
}
