# Locate Tracker

811 ("call before you dig") ticket tracker for small excavation, fence, irrigation, landscape, pool and
plumbing crews. Paste a ticket; see when you can dig, which utilities haven't responded, and when to
renew. Rules for all 50 states + DC, each with its source.

```
npm run check            # build pages + unit tests + Playwright (desktop and 390px phone)
npm test                 # unit, server and generated-page tests
npm run check:browser    # Playwright only
npm run build            # regenerate landing, state pages, sitemap, service worker (BASE_URL=...)
npm start                # http://localhost:8787
```

Hosting: `npm start` on any Node 22 host, or the Dockerfile (written but not built here: no Docker
daemon in the build environment). The `web/` folder alone also works as a static site (free plan,
no payments).

## What's in it
- **Tracker** (`web/app.html`, `web/js/app.js`): tickets stored on the phone; paste parser; urgency-
  sorted list with a Today card; job-site view (STOP/OK, utility responses, tolerance zone, Call 811);
  renew in one tap; job done / archive; photos of marks (IndexedDB); backup/restore file; calendar
  (.ics) reminders; crew share links (ticket in the URL fragment, no server); print sheet; works
  offline (service worker); English/Spanish on the crew screens.
- **Rules** (`web/js/states.js`): 51 rule sets. Every rule has sources, a check date and a status
  (`excerpt` = from search excerpts, pending official text; `conflict` = sources disagree, cautious
  value used; `unverified` = nothing computed, use the ticket's date). Recent law changes in
  `RECENT_CHANGES`.
- **Engine** (`web/js/engine.js`): waiting periods (working days, business hours, start times), ticket
  life (calendar/working days, from notice or legal start), start windows, renew-by. Printed ticket
  dates always override estimates.
- **SEO pages** (`scripts/build-pages.js` → `web/states/`): a page per state with calculator, rules
  table and FAQ (FAQPage JSON-LD); comparison pages for tolerance zones, positive response and recent
  law changes; sitemap.
- **Server** (`server/server.js`): static files + Stripe Checkout and a signed license token. Payments
  stay off until `STRIPE_SECRET_KEY`, `STRIPE_PRICE_CREW` and `TOKEN_SECRET` are set.

See PLAN.md, LAUNCH.md (for MC), LOG.md and NEEDS-YOU.md.
