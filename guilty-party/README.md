# Guilty Party

A murder mystery party starring your own guests. Two games:

- **Mystery dinner**: characters, alibis and three rounds of clues. A logic engine proves exactly one guest can be the killer.
- **Poisoned punch**: a 15-minute hidden-role game. Innocents get true rumors, poisoners get fake ones, the room votes.

Each guest opens a private link. Their phone follows the host live (artifact `db` for the shared round, `room` presence for votes and who is connected), and falls back to a single-phone card when those are unavailable.

## Layout

- `src/engine.ts`: mystery generator, solver, quick-game rules
- `src/themes.ts`: settings, rooms, weapons, cast writing
- `src/portrait.ts`: illustrated character portraits (SVG)
- `src/art.ts`: scene art
- `src/live.ts`: shared state and presence
- `src/sound.ts`: Web Audio stings
- `src/app.ts`, `src/main.ts`: UI
- `test/`: engine tests

## Commands

```
npx tsc -p guilty-party                        # typecheck
node --test guilty-party/test/*.test.ts         # tests
node guilty-party/build.ts                      # build to guilty-party/dist/index.html
```
