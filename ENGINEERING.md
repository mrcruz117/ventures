# Engineering conventions

Read this before you change anything in the repo.

## Languages
- **TypeScript, strict, everywhere.** No `.js` or `.mjs` source where TypeScript works. That covers product code, tests, build and tooling scripts. Use real types: no `any`, and keep `as` casts to data boundaries (parsed JSON, DOM lookups). `npm run typecheck` must pass.
- **Go for backend services** (servers, workers, anything long-running), and for independent check programs such as `loadsheet/oracle/`.
- **Python only where a library has no good Go or TypeScript equivalent.** Today that means the narrated-video TTS scripts (kokoro-onnx).
- Node 22 runs `.ts` directly (type stripping). Write erasable syntax only: no `enum` and no `namespace`. Import local files with their `.ts` extension.

## Front ends
- **App UIs use React with TanStack** (Router, Query, Form and Table as needed; Start where server rendering is wanted).
- **Search-facing pages** (marketing sites, city and permit pages) ship as prerendered static HTML.
- **Small self-contained demos** published as artifacts can stay framework-light, as long as they are TypeScript.
- Working product UIs are not being rewritten onto TanStack now. A UI moves to TanStack when it is new, or when its product goes from demo to real deployment. The first candidates are Scout's board and Deckwright's checkout app.

## Layout and builds
- One folder per product, each with its source, tests and `build.ts`. Code that two products use goes in `shared/`.
- Pages bundle with esbuild through `shared/build.ts`. Built output (`dist/`, `demo/out/`) is never committed.
- `npm test` runs every product's typecheck, tests and builds. Keep it green.
- `scripts/compare-ui.ts <old> <new>` taps through two builds of a page identically and reports the first difference. Use it to prove a refactor changed nothing visible.

## Repo hygiene
- No secrets, videos, review screenshots or large generated binaries in git.
- Workflows run only on self-hosted runners. Never add a job that uses GitHub-hosted minutes.
- Comments: default to none.
