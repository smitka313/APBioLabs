/* OpenSciEd companion pages with their own top navigation (carrying capacity, migration, Serengeti):
   the page's nav must not slide under the sticky course bar while the page scrolls (audit follow-up to #324).
   Scrolls the whole page: the nav must stay clear of the bar all the way down, not only at the top.
   Checks fail on the old code, where the nav scrolls under the bar.
   Run: NODE_PATH=$(npm root -g) node tests/t121-companion-top-nav.js */
const T = require('./_h');
const stub = pg => pg.route(/gc\.zgo\.at|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
const PAGES = [
  ['openscied-b1-carrying-capacity.html', '.cc-top'],
  ['openscied-b1-migration.html', '.mx-top'],
  ['openscied-b1-serengeti.html', '.sg-top']
];
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const [file, sel] of PAGES) {
      for (const [width, height, dark] of [[390, 844, true], [1366, 768, false]]) {
        const ctx = await T.ctxFor(browser, { width, height, dark }), p = await ctx.newPage();
        await stub(p); await p.goto(server.url + file); await p.waitForTimeout(500);
        const samples = [];
        for (const y of [0, 20, 40, 60, 120, 300, 600, 1000, 1500, 2500]) {
          await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(250);
          samples.push(await p.evaluate(s => {
            const bar = document.querySelector('.bench-activity-bar'), nav = document.querySelector(s);
            if (!bar || !nav) return null;
            const b = bar.getBoundingClientRect(), n = nav.getBoundingClientRect();
            const inView = n.top < innerHeight && n.bottom > 0;
            return { scrollY: Math.round(scrollY), inView, overlap: inView && n.top < b.bottom - 1 && n.bottom > b.top + 1, navTop: Math.round(n.top), barBottom: Math.round(b.bottom) };
          }, sel));
        }
        const bad = samples.filter(x => !x || x.overlap);
        T.ok(samples.every(Boolean) && bad.length === 0, `${file} ${width} px ${dark ? 'dark' : 'light'}: the page's top nav never overlaps the course bar while scrolling (${JSON.stringify(samples.map(x => x && [x.scrollY, x.navTop, x.barBottom]))})`);
        await ctx.close();
      }
    }
  } finally { await browser.close(); server.close(); }
  T.done('t121-companion-top-nav');
})().catch(e => { console.error(e); process.exit(1); });
