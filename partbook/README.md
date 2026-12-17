# Partbook

Learn your choir part from any score, on your phone. Spec: VEN-17.

Today: one bundled public-domain SATB chorale (Bach, "Herzliebster Jesu", St John Passion BWV 245/3). Tap a voice part to hear it on a plain synth tone; Stop stops it.

- `src/score/model.ts`: Score → Parts model every feature reads (note events in beats and seconds, MIDI pitch, bar)
- `src/score/musicxml.ts`: MusicXML (partwise) parser
- `src/score/pieces/`: bundled scores
- `src/audio/player.ts`: Web Audio player (part list + focus part, reports current time)
- `src/app/`: Vite + React + TanStack Router UI

From `partbook/`: `npm ci`, then `npm run dev`, or `npm run check` (typecheck, tests, build to `dist/`).
