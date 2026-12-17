# Pregrade

Card condition from a phone photo. First slice: centering.

- `src/engine/` — pure TypeScript. `measureCentering(photo)` → left/right and top/bottom border ratios, confidence, outline, or a reason it can't measure (`no-card`, `cropped`, `blurred`, `no-frame`).
- `src/fixtures/` — renders real catalog scans (`fixtures/scans/`, from TCGdex) with known border offsets onto varied tables, with perspective, lighting, blur and noise. Truth comes with every photo.
- `debug/` — phone page: step through fixtures, see the detected edge and print frame, the flattened card, and measured vs true. Or measure your own photo.

```
npx tsc -p pregrade
node --test pregrade/test/*.test.ts   # 78 fixtures + 4x-throttled Chromium speed check
node pregrade/build.ts                # pregrade/dist/index.html
```
