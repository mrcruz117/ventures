# Keelhaven: what the engine needed (all generic, Marea + Linden still pass)

Engine
- testkit: `stepRunner` + `runSetup`. A spec can now carry `setup`: steps (same language as tests, plus `find` and `quiet`) that run once after seed + imports, so a demo opens on live in-flight work, not just history. Used by ui/app.ts and tools/load.ts.
- importer: column `patterns: [[regex, '$1']]` (first match wins) for messy cells ("2x CAT C18" -> 2 engines, job text -> system); `merge: 'fill'` so a duplicate row only fills blanks instead of overwriting good data; dates like "Jan 2026" and "1/2027".
- runtime: collections can be `hidden` (used in formulas, not shown) and carry `layout`/`first` to the UI; a transition the user's role can never do is hidden even when a guard also fails (captain no longer sees a locked "Mark work done"); notification ids no longer collide after a trim/restore.
- runtime: formula memo also keyed on today() (the Linden thread landed the same fix; theirs kept).
- spec: validates `update_related` (path and fields).

UI (ui/app.ts, build.ts, style.css)
- `user.subtitle` in the header and person switcher; workflow state `short` label and `minor` states kept off the progress bar; entity `hide_blank`; collection `layout: 'line'` (line items with price right, status pill) and `first: true`; a notification on a hidden child row opens its parent; `t-warn` pill; boat / wrench / repeat icons; `brand_dark`; "1 thing to look at".
- Converged with the Linden thread on `app.tabs`, `app.admin_roles`, input `suggest`, `app.description`.

Intake
- The intake tool hardcodes Marea as its sample. `node intake/app/build.ts <client> <blurb> <kind> <out>` builds it with any client as the sample (string swaps at build time). Proper fix: a list of samples in src.html.

Not done / honest gaps
- No photos on work-order lines (captains would love "here's the seal"). Needs a photo field type + upload.
- Line form shows every field (part, service, qty) whatever the type; no conditional fields yet.
- R12 comeback is auto-detected; the intake said the service manager confirms it. No confirm step yet.
- Partial payments: one "Record payment" for the full balance, like Marea.
