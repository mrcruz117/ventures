# Build log

Newest first. Each loop iteration: what shipped, what's next.

## 2026-12-11 — iteration 1
Shipped
- Engine: TA-3 (shoulder), TA-10 (two-lane flagger), TA-33 (multilane lane closure); taper, buffer,
  sign spacing, device spacing and counts from MUTCD tables. 8 tests.
- Web app: six questions → drawing, distances, sign order, equipment, notes; one-page landscape PDF
  via print; works at phone width; shareable plan links.
- Go server: Stripe Checkout $29/plan, HMAC unlock bound to the plan; free mode without keys. 3 tests
  against a fake Stripe; browser end-to-end of buy → return → unlock.
- SEO: taper length calculator page.

Next (in order)
0. Check every table value and sign code in engine.js against the MUTCD text itself (mutcd.fhwa.dot.gov),
   including what changed in the 11th edition; the v0 numbers were written from memory.
1. Sidewalk closure + pedestrian detour (TA-28/29): the most common small-contractor job.
2. Lane closure on a minor/low-speed street (TA-18) and shoulder work with minor encroachment (TA-6).
3. sitemap.xml, robots.txt, social preview image, buffer/cone-spacing calculator pages.
4. City pages: what each big city's ROW permit asks for in a TCP, with sources.
5. Map mode: place the layout on the real street.
