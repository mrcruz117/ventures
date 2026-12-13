# a11y: WCAG 2.2 audit agent

Operates a website with a keyboard and pointer, at different zoom levels, spacing and orientations, runs axe-core, then drafts the VPAT/ACR. It does not use a screen reader; rows that need one are marked “To confirm”.

```
npm install
node bin.mjs https://staging.example.com --pages 10 --name "Example App" --product-version 4.2 --contact a11y@example.com --out report
open report/index.html
```

Logged-in apps: `--login https://app.example.com/login --user qa@example.com --pass ...`
(or AUDIT_USER / AUDIT_PASS env vars), or `--storage state.json` from Playwright. Use a test
account: the agent never clicks buttons or submits forms other than the login, but it does
press single letter keys to test shortcuts.

Add `--judge` (with ANTHROPIC_API_KEY set) to have a vision model review alt text, link and
heading wording, colour-only meaning and other judgement criteria; those findings are marked
"AI-judged, confirm" in the report.

`npm test` serves fixture sites with planted bugs and checks each one is caught,
and that the fixed site has no failures.

Code: `src/checks.js` (keyboard, reflow, spacing, orientation, shortcuts, axe),
`src/more.js` (non-text contrast, hover content, label in name, gestures),
`src/audit.js` (crawl + verdicts), `src/report.js` (HTML report), `src/fixes.js` (fix advice).
See THESIS.md for the business case.

## Re-test every release

```
node bin.mjs https://staging.example.com --out report --baseline last/audit.json --fail-on-new
```

The report opens with "Since the last audit": new problems, fixed problems, and criteria whose
conformance level changed. With `--fail-on-new` the command exits 1 when anything new fails,
so a CI job can block a release that breaks accessibility, and the ACR stays current.

## Free scan server

`node server/scan.mjs` serves the landing page in `site/` and a one-page scan API behind its
"Scan free" box (`POST /api/scan {url}`, then poll `GET /api/scan/:id`). It refuses private,
loopback and link-local targets (checked before the scan and again for every request the
browser makes), runs 2 scans at a time, allows 3 per IP per hour, and deletes results after
24 hours. Settings: `PORT`, `SCAN_CONCURRENCY`, `SCAN_PER_IP`, `SCAN_DATA`. Needs a host with
Chromium; see NEEDS-YOU.md.

## Auto-fix

```
node fix.mjs --src ./my-static-site --out fixed --name "Example App" [--agent]
```

Serves the site, audits it, applies safe source fixes, re-audits and repeats, then writes
`fixed/site/` (the repaired copy), `fixed/fixes.patch`, `fixed/fixes.json`, and before/after
reports. The fix pass needs no AI: page language, pinch-zoom, visible focus styles,
clickable divs to real links/buttons, live regions, visible labels, autocomplete, and colours
nudged to the nearest passing contrast. `--agent` (with ANTHROPIC_API_KEY) hands what is left
(icon-button names, dialog focus, reflow, field borders) to a coding agent that edits the
source and re-audits until it is clean. It can only touch files inside the copy.

On the Ledgerly demo the fix pass alone takes 12 failing criteria to 1 with a 142-line patch. For zoom and small-screen failures it loads each page at 320px, finds the container behind each overflow (a row that never wraps, a fixed-column grid, a fixed width, text that cannot wrap) and adds a narrow-screen rule for that container only. Icon-only buttons are named when the icon is recognised: by its class (`lucide-x`, `fa-trash`), a `data-icon`-style attribute, a sprite id, a `<title>`, or its drawing matched against Lucide, Feather and Heroicons (shapes in `src/icon-shapes.json`, built by `scripts/build-icon-shapes.mjs` from those ISC/MIT packages). Each such name is marked for a person to confirm.

On two open-source Bootstrap dashboards it was not built around, it takes SB Admin 2 from 8 failing criteria to 3 and SB Admin 7 from 5 to 2 (`demo/sb-admin-before-after.jpg`, `demo/sb-admin-7-before-after.jpg`). Where a colour cannot be found in the source (semi-transparent text, CSS variables), it adds a rule for just the failing elements instead. Colour fixes change only the property that failed (text colour or background) and never the same colour twice; where white text fails on a bright brand colour, the text turns dark instead of the brand being repainted. Each round is re-audited, and a round that makes things worse is rolled back.
