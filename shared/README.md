# shared

Code used by more than one product.

- `build.ts`: esbuild bundling for product pages (`bundle`, `bundleText`, `inlineScript`, `emptyDir`).
- `dom.ts`: typed DOM helpers (`byId`, `esc`, `closestEl`, `loadScript`).
- `claude.ts`: types and helpers for the artifact runtime (`window.claude` downloads).
- `jspdf-cdn.ts`: loads jsPDF 2.5.1 from cdnjs on first use, typed from the npm package.
