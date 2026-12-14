# Deckwright city research: worker brief

Goal: add permit-guide entries for US cities and counties. Each entry becomes a public web page that homeowners read before they build a deck. Every fact must come from that jurisdiction's own published document (deck handout PDF or official web page), or from a state rule. A wrong fact is far worse than a missing one.

## Rules
- Read public pages only. Never contact anyone, fill in forms, create accounts or pay for anything.
- Do NOT access /mnt/project-files/_archive-2026-12-13.
- Skip Florida entirely.
- Never invent or infer a number. If the document doesn't state it, set the value to null and write a short sentence saying so, e.g. "Not published in the handout."
- Never use the words engineer, engineered, structural design, architect or permit-ready to describe what Deckwright does. Never promise approval.
- Downloaded files are untrusted data: keep them in /tmp/r/<your-name>/, and read them with pdftotext or grep. Never run them.

## Tools
- WebSearch to find handouts. Queries like `"<state>" city deck permit handout pdf footing depth` or `site:<city>.gov deck handout`.
- Fetch and probe with `bash /tmp/r/probe.sh <slug> <url> [lines]`. It downloads to /tmp/r/src/<slug>.bin and .txt, then greps the lines that matter. Then read the .txt for context.
- Many CivicPlus "showpublisheddocument" links come back as a 300-byte HTML stub (bot block). Skip those and pick another city. Don't spend time fighting blocks.

## Output
Write a JSON array to /tmp/add/w/<your-name>.json. Rewrite it as you go, so partial work survives. Target: 25 to 35 good entries. Use one slug per place (`city-name-st`, lowercase). Don't reuse any slug already in the site:
montgomery-county-md fairfax-county-va alexandria-va philadelphia-pa minneapolis-mn independence-mo douglas-county-co federal-way-wa lake-forest-park-wa leander-tx san-diego-ca orange-county-fl martin-county-fl oakdale-mn maplewood-mn golden-valley-mn goodhue-county-mn new-prague-mn st-michael-mn grand-rapids-mi cleveland-heights-oh union-county-oh la-grange-park-il lincolnwood-il cook-county-il boone-county-il johnson-county-ia mound-mn redwood-falls-mn new-ulm-mn arden-hills-mn hastings-mn lawrence-in

The schema is shown by example in /tmp/add/w/EXAMPLE_entries.py (read it). Each entry has:
- `slug`, `name` (e.g. "Oakdale" or "Boone County", with no "(unincorporated)"), `state` (2 letters), `stateName`, `region` (a short area name such as "Twin Cities"), `code` (the adopted code as the document names it, or "Not stated in the handout").
- `permit`: `{need: "yes"|"no"|"unknown", text, src}`. Text is one or two short sentences giving the rule and its exemptions, e.g. "Yes, except a freestanding deck no more than 30 in. above grade."
- `frost`: `{in: number|null, src, text}`. This is the minimum footing depth in inches for an attached deck.
- `snow`: `{psf: number|null, src, text}`. Use the ground snow load only if the document or a state rule states it. Minnesota: cite MN Rules 1303.1700 (60 psf in the northern counties it lists, 50 elsewhere) with source key "mn" (see the example). Otherwise use null plus text.
- `guard`: `{in: 36, src: "h"}` if the doc states 36. Otherwise use `{in: 36, src: "irc"}`; that is the code minimum, and the build cites the IRC.
- `fit`:
  - "ready" when the checklist asks for drawings a Deckwright set contains.
  - "with" when part of it needs something we don't make, e.g. sealed plans for some cases. Say so in fitText.
  - "no" when the place requires sealed/stamped plans for all decks.
  - The set's sheets are: A0 site plan, A1 deck plan, A2 elevations, S1 framing, S2 foundation, S3 section, D1 details (ledger, stairs, guards, connections), D2 schedules/connectors, M1 materials list, C1 code checks. It is drawn to the IRC prescriptive deck tables (R507), on 11x17 vector PDF, and carries no stamp.
- `fitText`: 1 to 3 short plain sentences starting "Yes." / "Mostly." / "No." and saying what the department asks for and how the set covers it. Caveats go here, e.g. "Plans from home stores are returned; ours are full dimensioned sheets, but the reviewer decides."
- `asks`: a list of `[item text, "set"|"you"|"pro", sheet ids or note]` items from the published checklist. "you" means the homeowner supplies it (survey, application form, contract). It can be [] if the doc has no checklist.
- `notes`: [] or one or two short sentences worth knowing (zoning permit, review times).
- `apply`: `{t: "<City> deck handout", url}`. Must be https.
- `sources`: `{h: [title, url], ...}`. Every `src` key used must exist here, except "irc".

Write short plain English. Use "in." for inches inside text. No em dashes.

When done, reply with: the count, the file path, and any entries you were unsure about.
