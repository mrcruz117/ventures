import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { reflowFixes, reflowCss } from '../src/reflowfix.js';

const PAGE = `<!doctype html><html><head><style>
.bar{display:flex;gap:16px}.bar div{flex:0 0 140px;height:20px}
.cards{display:grid;grid-template-columns:repeat(4,200px);gap:8px}.cards div{height:20px}
.wide{width:900px;height:10px}
.scroll{overflow-x:auto}.scroll table{width:900px}
</style></head><body>
<div class="bar"><div>a</div><div>b</div><div>c</div></div>
<div class="cards"><div>1</div><div>2</div><div>3</div><div>4</div></div>
<div class="wide"></div>
<div class="scroll"><table><tr><td>fine to scroll</td></tr></table></div>
</body></html>`;

test('finds the container behind each overflow and leaves scroll areas alone', async () => {
  const s = createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(PAGE));
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  try {
    const rules = await reflowFixes([`http://127.0.0.1:${s.address().port}/`]);
    const by = Object.fromEntries(rules.map((r) => [r.selector, r.decls.join(';')]));
    assert.match(by['div.bar'] || '', /flex-wrap:wrap/);
    assert.match(by['div.cards'] || '', /grid-template-columns/);
    assert.match(by['div.wide'] || '', /max-width:100%/);
    assert.ok(!Object.keys(by).some((k) => /scroll|table/.test(k)), Object.keys(by).join(','));
    assert.match(reflowCss(rules), /@media \(max-width:640px\)\{/);
  } finally { s.closeAllConnections(); s.close(); }
});
