# Spry

Find your movement age with your phone camera. This slice: the 30-second chair-stand test, end to end (VEN-102).

Pick age and sex with taps, watch a looping how-to, prop the phone side-on, and the camera counts every full stand. Spoken cues and beeps, because you're 2–3 m away. The result is the count plus the published below-average / average / above-average label for your age band. If tracking drops out for too long, the answer is "Couldn't see you clearly" and a one-tap redo, never a number.

Pose tracking is MediaPipe Pose Landmarker (lite, one pose, VIDEO mode), run on the phone. No video leaves the device. It needs a secure origin (https or localhost) for the camera.

## How a stand is counted

`src/chair/counter.ts` is a pure fold over landmark frames. Per frame it takes the clearer leg, measures hip height above the ankle in shin lengths (about 1.1 seated, 2.0+ standing), smooths it and runs a two-threshold state machine: a stand counts on reaching 1.85, and the next one needs a return below 1.35, so half-stands never count. Any gap in tracking over 1 s, or more than 20% of the test unseen, makes the verdict `unclear`.

## Layout

- `src/pose/`: landmark frame types, MediaPipe adapter, camera source
- `src/chair/`: rep counter, framing check, norm tables (each with its citation)
- `src/figure.ts`, `src/illustration.ts`: side-on figure model, used for the how-to animation, the camera guide and the synthetic fixtures
- `src/main.ts`: the phone UI
- `test/fixtures/`: recorded landmark sequences with expected counts. `real-*` (5) are MediaPipe output on free stock clips of real people, stands counted by eye; `synthetic-*` (7) come from `scripts/synth.ts`. Each records the counted stands and the expected verdict
- `scripts/extract.ts`: run real MediaPipe on a video in headless Chromium and save a fixture

## Commands

```
npx tsc -p spry                  # typecheck
node --test spry/test/*.test.ts  # counter, framing, norms, and three phone flows in Chromium
node spry/build.ts               # build to spry/dist/index.html
node spry/scripts/synth.ts       # regenerate synthetic fixtures
node spry/scripts/extract.ts <video> <name> <reps|unclear> <source> <about>
```
