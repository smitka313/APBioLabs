/* Burning Fuels (openscied-b2-burn-lab.html): the compact directions read correctly even with an old cached style.css.
   A browser that cached style.css before the compact styles existed showed both labels ("Show all 4 stepsHide the steps").
   - The page asks for a versioned style.css, so browsers fetch the copy with the compact styles.
   - With a stale style.css (no compact rules), the summary still reads only "Show all N steps".
   - With the current style.css, closed shows "Show all N steps", open shows "Hide the steps".
   Run: NODE_PATH=$(npm root -g) node tests/t161-openscied-burn-stale-css.js */
const fs = require('fs'), path = require('path');
const T = require('./_h');
const html = fs.readFileSync(path.join(__dirname, '..', 'openscied-b2-burn-lab.html'), 'utf8');
T.ok(/<link rel="stylesheet" href="style\.css\?v=[\w.-]+">/.test(html), 'the page loads a versioned style.css, so cached copies are replaced');

(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    for (const stale of [true, false]) {
      const label = stale ? 'stale style.css' : 'current style.css';
      const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }), p = await ctx.newPage();
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      if (stale) await p.route(/\/style\.css/, async r => {
        const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8').replace(/[^}]*(ose-directions--compact|ose-now|ose-show|ose-hide)[^{]*\{[^}]*\}/g, '');
        await r.fulfill({ status: 200, contentType: 'text/css', body: css });
      });
      await p.goto(srv.url + 'openscied-b2-burn-lab.html'); await p.waitForTimeout(500);
      const sum = p.locator('#overview details.ose-directions--compact > summary');
      const closed = (await sum.innerText()).replace(/\s+/g, ' ').trim();
      T.ok(/^(▸ ?)?Show all \d+ steps$/.test(closed), `${label}: the closed summary reads only "Show all N steps" (found "${closed}")`);
      if (!stale) {
        await sum.click(); await p.waitForTimeout(100);
        const open = (await sum.innerText()).replace(/\s+/g, ' ').trim();
        T.ok(/^(▾ ?)?Hide the steps$/.test(open), `${label}: the open summary reads only "Hide the steps" (found "${open}")`);
      }
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  T.done('t161-openscied-burn-stale-css');
})().catch(e => { console.error(e); process.exit(1); });
