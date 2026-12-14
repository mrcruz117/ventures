import { mkdirSync, writeFileSync } from "node:fs";
import { products } from "./src/products.ts";
import { renderPage } from "./src/page.ts";

mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", renderPage(products, new Date().getFullYear()));
console.log("dist/index.html");
