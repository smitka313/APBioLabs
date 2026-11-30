/* The sticky course bar must not flip between its tall and compact sizes when the page rests near the shrink point.
   Before the fix, scroll anchoring and a single 40 px threshold made it flip almost every frame on lab and companion
   pages, so the page jittered and Playwright reported buttons as "not stable".
   Run: NODE_PATH=$(npm root -g) node tests/t124-course-bar-no-jitter.js */
const T = require('./_h');
const stub = pg => pg.route(/gc\.zgo\.at|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const page of ['lab04.html', 'openscied-b1-serengeti.html', 'openscied-b3-cell-cycle.html']) {
      const ctx = await T.ctxFor(browser, { width: 1366, height: 844 }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + page); await p.waitForTimeout(500);
      for (const start of [20, 40, 44, 60, 70]) {
        const flips = await p.evaluate(y => new Promise(res => {
          scrollTo(0, 0); requestAnimationFrame(() => { scrollTo(0, y); const v = []; let n = 0;
            const t = () => { v.push(document.documentElement.hasAttribute('data-scrolled')); if (++n < 45) requestAnimationFrame(t); else res(v.filter((x, i) => i > 2 && x !== v[i - 1]).length); };
            requestAnimationFrame(t); });
        }), start);
        T.ok(flips === 0, `${page}: resting at ${start} px, the course bar keeps one size (flips after settling: ${flips})`);
      }
      const top = await p.evaluate(() => new Promise(res => { scrollTo(0, 400); requestAnimationFrame(() => requestAnimationFrame(() => { const a = document.documentElement.hasAttribute('data-scrolled'); scrollTo(0, 0); requestAnimationFrame(() => requestAnimationFrame(() => res([a, document.documentElement.hasAttribute('data-scrolled')]))); })); }));
      T.ok(top[0] === true && top[1] === false, `${page}: the bar still shrinks when scrolled down and grows back at the top`);
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('t124-course-bar-no-jitter');
})().catch(e => { console.error(e); process.exit(1); });
