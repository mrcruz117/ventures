# Locate Tracker: needs you

Things only MC can do. Ordered by unblock value. The step-by-step launch kit is in LAUNCH.md.

1. **Let the build environment read official statute sites** (biggest blocker for rule accuracy).
   Every rule today is from search excerpts and is labeled "pending official text". To verify against
   the full official text, allow these hosts in the cloud environment's network settings
   (Settings → environment → Network access → Allowed domains), or tell me to re-check from your machine:
   - Texas: `statutes.capitol.texas.gov`, `www.texas811.org`, `texas811.org`, `www.rrc.texas.gov`
   - Florida: `www.flsenate.gov`, `m.flsenate.gov`, `www.sunshine811.com`, `sunshine811.com`
   - California: `leginfo.legislature.ca.gov`, `usanorth811.org`, `digalert.org`
   - Georgia: `georgia811.com`, `rules.sos.ga.gov`
   - North Carolina: `www.ncleg.gov`, `nc811.org`
   - Ohio, Arizona, Pennsylvania: `codes.ohio.gov`, `oups.org`, `azleg.gov`, `www.arizona811.com`, `www.pa1call.org`
   - Illinois, New York, Michigan, Virginia, Washington: `ilga.gov`, `www.illinois1call.com`, `udigny.org`,
     `dps.ny.gov`, `www.legislature.mi.gov`, `www.missdig811.org`, `law.lis.virginia.gov`, `va811.com`,
     `app.leg.wa.gov`, plus CO/NJ/IN/TN/MO/MN/WI/MA/MD/SC statute and 811 sites (see each state page's sources), (Washington 811 web address unconfirmed: digsafewashington.com vs callbeforeyoudig.com)
2. **Ten minutes with one crew.** Show the job-site view to a fence/irrigation/landscape foreman.
   Ask: "how do you track tickets now, and would you pay $19/mo for this?" Also ask them to forward
   you one real ticket email (any state) so the paste parser can be tuned to a real format.
3. **Domain** (~$12/yr), e.g. locatetracker.com / digticket.app. Then build with
   `BASE_URL=https://yourdomain npm run build` so canonical URLs and the sitemap are right.
4. **Hosting**: `npm start` runs anywhere with Node 22 (Render, Fly, a $5 VPS), or use the Dockerfile
   (not yet built and run anywhere; first deploy will show if it needs a tweak). The `web/` folder
   alone also works as a static site (free plan only, no payments).
5. **Stripe**: create a $19/mo recurring Price, then set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_CREW`,
   `TOKEN_SECRET` (any long random string) and `BASE_URL`.
6. **Google Search Console** once live; submit `/sitemap.xml`.
7. **Spanish check.** The job-site view has a Spanish mode (my translation). Ask a Spanish-speaking
   foreman to read it once (`?lang=es` on any ticket) and fix any wording that sounds off.
