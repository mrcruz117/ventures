import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STATE_LIST } from '../web/js/states.js';

// Checks the generated pages (run `npm run build` first; the output is committed).
test('every state page has valid FAQPage JSON-LD and a visible FAQ', () => {
  for (const st of STATE_LIST) {
    const html = readFileSync(new URL(`../web/states/${st.slug}.html`, import.meta.url), 'utf8');
    const m = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html);
    assert.ok(m, `${st.code} JSON-LD missing`);
    const ld = JSON.parse(m[1]);
    assert.equal(ld['@type'], 'FAQPage');
    assert.ok(ld.mainEntity.length >= 2, st.code);
    assert.match(ld.mainEntity[0].name, new RegExp(`in ${st.name}\\?$`));
    assert.ok(html.includes('<h2>Common questions</h2>'), st.code);
  }
});
