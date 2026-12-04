/* Burning Fuels: a "Short route · one class period" on Start here.
   - It is a closed section on the first step, with a small drawn route (seven stops, one for each tab named below, the skipped one hollow and dashed, hidden from screen readers).
   - It names the five core steps, the three question groups by topic, and the one skipped tab; every tab and control it names exists.
   - It says the report lists what was skipped (the report already does: "Complete N required answers").
   - The questions it points to (first, second, sixth, and the three "In my data") are really in that order on Explain results.
   - The teacher guide card says the same.
   Run: NODE_PATH=$(npm root -g) node tests/t171-openscied-burn-short-route.js */
const fs = require('fs'), path = require('path'), T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b2-burn-lab.html'); await p.waitForTimeout(900);
    const r = await p.evaluate(() => {
      const d = document.querySelector('#overview details.short-route');
      const tabs = [...document.querySelectorAll('section.step')].map(s => s.dataset.step.replace(/&amp;/g, '&'));
      const selects = [...document.querySelectorAll('#sense select')].map(s => s.id);
      return { has: !!d, open: d && d.open, text: d ? d.textContent.replace(/\s+/g, ' ') : '', svg: d ? !!d.querySelector('svg[aria-hidden="true"]') : false, dots: d ? d.querySelectorAll('svg circle').length : 0, dashed: d ? d.querySelectorAll('svg .rt-off').length : 0, tabs, selects };
    });
    T.ok(r.has && !r.open, 'Short route is a closed section on Start here');
    T.ok(r.svg && r.dots === 7 && r.dashed === 1, `the route drawing has seven stops (one per tab) and one hollow, dashed one (${r.dots}, ${r.dashed})`);
    T.ok(['Notice peat', 'Predict', 'Burn the fuels', 'Explain results', 'Sort matter & energy', 'Why peat burns', 'Finish & hand in'].every(n => r.text.includes(n.replace('&', '&')) && r.tabs.includes(n)), 'every tab the route names exists');
    T.ok(/skip ahead/.test(r.text) && /first, second and sixth questions/.test(r.text) && /three “In my data” questions/.test(r.text) && /Skip Sort matter & energy/.test(r.text), 'it names the skip-ahead button, the question groups and the skipped tab');
    T.ok(/Your report lists what you skipped/.test(r.text), 'it says the report lists what was skipped');
    T.ok(r.selects[0] === 'sense-btb' && r.selects[1] === 'sense-mass' && r.selects[5] === 'sense-energy' && r.selects.slice(-3).join() === 'sense-lostmost,sense-yellowest,sense-warmest', `the questions it points to are in that order (${r.selects.join(', ')})`);
    const guide = fs.readFileSync(path.join(__dirname, '..', 'openscied-teacher-guide.html'), 'utf8');
    const i = guide.indexOf('id="guide-b2-burn-lab"'), card = guide.slice(i, guide.indexOf('</article>', i));
    T.ok(/Short route · one class period/.test(card) && /skip Sort matter &amp; energy/.test(card), 'the teacher guide card describes the short route');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t171-openscied-burn-short-route');
})().catch(e => { console.error(e); process.exit(1); });
