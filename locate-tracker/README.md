# Locate Tracker

811 ("call before you dig") ticket tracker for small crews. Paste a ticket; see when you can dig,
which utilities haven't responded, and when to renew. Per-state rules with sources.

```
npm test                 # unit + server tests
npm run check:browser    # Playwright: desktop + 390px phone
npm run build            # regenerate landing, state pages, sitemap (BASE_URL=...)
npm start                # http://localhost:8787
```

- `web/js/states.js`: the rules. Every rule has sources, a check date and a status.
- `web/js/engine.js`: deadline math (pure, shared by app, pages, tests).
- `web/js/parse.js`: pasted-ticket parser. `web/js/ics.js`: calendar export.
- `web/js/app.js`: the tracker (tickets stored in the browser).
- `server/server.js`: static files + Stripe Checkout (off until keys are set). Zero dependencies.

See PLAN.md, LOG.md, NEEDS-YOU.md.
