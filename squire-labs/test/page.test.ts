import { test } from "node:test";
import assert from "node:assert/strict";
import { products } from "../src/products.ts";
import { renderPage } from "../src/page.ts";

const html = renderPage(products, 2026);

test("lists every product once, each with its line", () => {
  for (const p of products) {
    assert.equal(html.split(`<h3>${p.name}</h3>`).length, 2, p.name);
    assert.ok(html.includes(p.line.replace(/’/g, "’")), p.name);
  }
  assert.equal((html.match(/<li><svg class="em"/g) ?? []).length, products.length);
});

test("unlaunched products carry no links and are marked as in progress", () => {
  assert.ok(products.every((p) => !p.url));
  assert.equal((html.match(/In the workshop/g) ?? []).length, products.length);
  const external = html.match(/href="https?:\/\/[^"]+"/g) ?? [];
  assert.ok(external.every((h) => h.includes("fonts.g")), external.join(" "));
});

test("does not list internal tools", () => {
  assert.ok(!/scout/i.test(html));
});

test("legal line is marked as a placeholder", () => {
  assert.match(html, /Squire Labs LLC <em>\(placeholder: company not yet formed\)<\/em>/);
});

test("escapes product text", () => {
  const out = renderPage([{ name: "A<b>", line: "x & y", tincture: "or", icon: "tag", url: "https://e.x/?a=1&b=2" }], 2026);
  assert.ok(out.includes("A&#60;b&#62;"));
  assert.ok(out.includes("x &#38; y"));
  assert.ok(out.includes("Open"));
});
