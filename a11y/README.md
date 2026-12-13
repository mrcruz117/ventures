# a11y: WCAG 2.2 audit agent

Tests a website the way a keyboard and screen-reader user would, then drafts the VPAT/ACR.

```
npm install
node bin.mjs https://staging.example.com --pages 10 --name "Example App" --out report
open report/index.html
```

`npm test` serves fixture sites with planted bugs and checks each one is caught,
and that the fixed site has no failures.

Code: `src/checks.js` (keyboard, reflow, spacing, orientation, shortcuts, axe),
`src/more.js` (non-text contrast, hover content, label in name, gestures),
`src/audit.js` (crawl + verdicts), `src/report.js` (HTML report), `src/fixes.js` (fix advice).
See THESIS.md for the business case.
