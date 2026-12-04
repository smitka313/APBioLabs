/* Peat Bog: "less text, more visuals". All seven sections show a one-line "Now:" goal with the numbered steps in a closed
   "Show all N steps" box (N matches the real list), and the box is remembered per student.
   Run: NODE_PATH=$(npm root -g) node tests/t173-openscied-peat-less-text.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b2-peat-bog-lab.html'); await p.waitForTimeout(900);
    const r = await p.evaluate(() => [...document.querySelectorAll('section.step details.ose-directions')].map(d => {
      const now = d.previousElementSibling, n = d.querySelectorAll('ol > li').length, t = now ? now.textContent : '';
      return { closed: !d.open, now: now && now.classList.contains('ose-now') && /^Now: \S/.test(t), words: (t.match(/\S+/g) || []).length, show: (d.querySelector('.ose-show') || {}).textContent, n };
    }));
    T.ok(r.length === 7, 'seven direction boxes (' + r.length + ')');
    T.ok(r.every(x => x.closed && x.now && x.words <= 18 && x.show === 'Show all ' + x.n + ' steps'), 'each has a short Now line and a closed "Show all N steps" box: ' + JSON.stringify(r));
    await p.locator('#overview details.ose-directions summary').click();
    await p.waitForFunction(() => /open/.test(localStorage.getItem('aplab:pref:directions') || '')); // the choice is saved just after the click
    await p.reload(); await p.waitForTimeout(700);
    T.ok(await p.evaluate(() => document.querySelector('#overview details.ose-directions').open), 'a box the student opened stays open after a reload');
  } finally { await b.close(); srv.close && srv.close(); }
  T.done('t173-openscied-peat-less-text');
})();
