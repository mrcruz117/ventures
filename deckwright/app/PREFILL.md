# Pre-filling Deckwright from a link

Three ways, same keys. Unknown keys and bad values are ignored.

1. Query string (when the tool is served from our own site, e.g. `/tool?frost=36&snow=50&state=other`).
   Note: on the claude.ai artifact URL only `#name` survives, so use 2 or 3 there.
2. postMessage into an iframe of the tool:
   `iframe.contentWindow.postMessage({ type: 'deckwright:prefill', values: { frost: 42, snow: 60 } }, '*')`
3. Script on the same page: `Deckwright.prefill({ frost: 42 })`

Keys
- Numbers: `width`, `depth` (ft), `height` (in, deck surface to grade), `soil` (1500|2000|3000 psf), `frost` (in), `snow` (ground snow psf: 40|50|60|70; >70 = engineer), `stairPos` (0–1)
- Choices: `attach` (ledger|free), `decking` (wood54|wood2x|composite), `stairs` (none|front|left|right),
  `species` (southernPine|douglasFirLarch_hemFir_sprucePineFir|redwood_westernCedars_ponderosaPine_redPine),
  `state` ('' = IRC default | FL = sealed plans required, warns | CA | WA | other)
- Lot (site plan): `lot.lotW`, `lot.lotD`, `lot.houseW`, `lot.houseD`, `lot.houseL`, `lot.front`, `lot.deckX`, `lot.rearReq`, `lot.sideReq` (ft), `lot.street` (text)

Files in this folder: index.html (page), main.ts (UI), engine.ts (sizing), sheets.ts + draw.ts (drawings), irc.json (2021 IRC R507 tables incl. snow loads), pdffont.js (PDF font, generated data). `node deckwright/app/build.ts` bundles them into `dist/`.
