import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { products } from "./src/products.ts";
import { renderPage } from "./src/page.ts";

const out = join(import.meta.dirname, "dist");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "index.html"), renderPage(products, new Date().getFullYear()));
console.log(join(out, "index.html"));
