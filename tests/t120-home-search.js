/* Homepage search across AP Biology and OpenSciEd (audit item 7).
   Checks fail on the old site, where the homepage has no search.
   Run: NODE_PATH=$(npm root -g) node tests/t120-home-search.js */
const T = require('./_h');
const stub = pg => pg.route(/gc\.zgo\.at|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    // 1. Lazy loading: the course pages are not requested until someone types.
    {
      const ctx = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await ctx.newPage();
      await stub(p);
      const courseRequests = [];
      p.on('request', r => { if (/ap-biology\.html|openscied-dashboard\.html/.test(r.url())) courseRequests.push(r.url()); });
      await p.goto(server.url + 'index.html'); await p.waitForTimeout(400);
      T.ok(await p.locator('#home-search-input').count() === 1, 'homepage has one search box, labeled "Find an activity"');
      T.ok(courseRequests.length === 0, 'course pages are not loaded until someone types');
      await p.fill('#home-search-input', 'osmosis'); await p.waitForTimeout(800);
      T.ok(courseRequests.length >= 2, 'typing loads the two course pages');
      await ctx.close();
    }
    // 2. Results: a lab by name, a lab by number, an OpenSciEd unit, and a clear no-match message.
    {
      const ctx = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + 'index.html'); await p.waitForTimeout(300);
      const run = async q => {
        await p.fill('#home-search-input', q);
        await p.waitForFunction(q => document.getElementById('home-search-status').textContent.includes(q) || /No activity matches/.test(document.getElementById('home-search-status').textContent) || document.querySelectorAll('#home-search-results li').length > 0, q, { timeout: 5000 }).catch(() => {});
        await p.waitForTimeout(300);
        return p.evaluate(() => ({
          status: document.getElementById('home-search-status').textContent,
          links: [...document.querySelectorAll('#home-search-results li a')].map(a => a.getAttribute('href'))
        }));
      };
      const osmosis = await run('osmosis');
      T.ok(osmosis.links.length === 1 && osmosis.links[0] === 'lab04.html', `"osmosis" finds Lab 4 (${JSON.stringify(osmosis.links)})`);
      const lab6 = await run('lab 6');
      T.ok(lab6.links.length === 1 && lab6.links[0] === 'lab06.html', `"lab 6" finds only Lab 6 (${JSON.stringify(lab6.links)})`);
      const unit2 = await run('unit 2');
      T.ok(unit2.links.length >= 3 && unit2.links.every(h => /^openscied-b2-/.test(h)), `"unit 2" finds only Unit B.2 OpenSciEd activities (${unit2.links.length})`);
      T.ok(/^\d+ activities match/.test(unit2.status), `the count is announced in the live status line: "${unit2.status}"`);
      const none = await run('zzqqxx');
      T.ok(none.links.length === 0 && /^No activity matches/.test(none.status), 'no match shows a helpful message and no results');
      await p.fill('#home-search-input', ''); await p.waitForTimeout(300);
      T.ok(await p.evaluate(() => document.querySelectorAll('#home-search-results li').length === 0 && document.getElementById('home-search-status').textContent === ''), 'clearing the box clears the results and message');
      await ctx.close();
    }
    // 3. A result is a real link that opens the activity.
    {
      const ctx = await T.ctxFor(browser, { width: 390, height: 844 }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + 'index.html'); await p.waitForTimeout(300);
      await p.fill('#home-search-input', 'osmosis'); await p.waitForTimeout(800);
      const link = p.locator('#home-search-results a', { hasText: 'Osmosis' }).first();
      const h = await link.evaluate(a => a.getBoundingClientRect().height);
      T.ok(h >= 44, `result links are at least 44 px tall on a phone (${Math.round(h)} px)`);
      await link.click(); await p.waitForURL('**/lab04.html');
      T.ok(/lab04\.html$/.test(p.url()), 'clicking a result opens the activity');
      await ctx.close();
    }
    // 4. No sideways scroll with results shown, at phone and wide widths.
    for (const [width, dark] of [[375, true], [1920, false]]) {
      const ctx = await T.ctxFor(browser, { width, height: 900, dark }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + 'index.html'); await p.waitForTimeout(300);
      await p.fill('#home-search-input', 'unit 2'); await p.waitForTimeout(800);
      const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      T.ok(!over, `search results do not scroll sideways at ${width} px ${dark ? 'dark' : 'light'}`);
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('t120-home-search');
})();
