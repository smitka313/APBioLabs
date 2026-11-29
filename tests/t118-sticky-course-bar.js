/* Lab and companion pages keep the course bar at the top while scrolling, with the step bar directly under it.
   Fails before (the course bar scrolls away) and passes after. Run: NODE_PATH=$(npm root -g) node tests/t118-sticky-course-bar.js */
const T = require('./_h');
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const file of ['lab01.html', 'openscied-b3-cell-cycle.html']) for (const width of [390, 1366]) {
      const ctx = await T.ctxFor(browser, { width, height: 844 }), p = await ctx.newPage();
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(server.url + file); await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, 1500)); await p.waitForTimeout(500);
      const m = await p.evaluate(() => {
        const bar = document.querySelector('body > .bench-activity-bar'), nav = document.querySelector('.step-nav');
        const b = bar && bar.getBoundingClientRect(), n = nav && nav.getBoundingClientRect();
        return { barTop: b ? Math.round(b.top) : null, barBottom: b ? Math.round(b.bottom) : null, navTop: n ? Math.round(n.top) : null };
      });
      T.ok(m.barTop === 0 && m.navTop !== null && Math.abs(m.navTop - m.barBottom) <= 2,
        `${file} ${width} px: course bar stays at the top and the step bar sits under it (${JSON.stringify(m)})`);
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('t118-sticky-course-bar');
})();
