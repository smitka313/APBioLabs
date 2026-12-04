/* Burning Fuels: a "Short route · one class period" on Start here.
   - It is a closed section on the first step, with a small drawn route (seven stops, one for each tab named below, the skipped one hollow and dashed, hidden from screen readers).
   - It names the five core steps, the three question groups by topic, and the one skipped tab; every tab and control it names exists.
   - A tick box "I am doing the short route" marks the six questions on Explain results (✓ Short route), marks the other four and the Sort section optional,
     changes the Now line, and the report then counts only the short-route answers and says the student chose the route. It survives a reload and unticking restores everything.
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
    T.ok(/I am doing the short route/.test(r.text) && /Your report says you chose this route/.test(r.text), 'the card has the tick box and says the report records the choice');
    T.ok(r.selects[0] === 'sense-btb' && r.selects[1] === 'sense-mass' && r.selects[5] === 'sense-energy' && r.selects.slice(-3).join() === 'sense-lostmost,sense-yellowest,sense-warmest', `the questions it points to are in that order (${r.selects.join(', ')})`);
    const guide = fs.readFileSync(path.join(__dirname, '..', 'openscied-teacher-guide.html'), 'utf8');
    const i = guide.indexOf('id="guide-b2-burn-lab"'), card = guide.slice(i, guide.indexOf('</article>', i));
    T.ok(/Short route · one class period/.test(card) && /I am doing the short route/.test(card) && /Sort matter &amp; energy and four questions become optional/.test(card), 'the teacher guide card describes the short route');
    const total = () => p.evaluate(() => +document.getElementById('investigation-report').dataset.total);
    const baseTotal = await total();
    T.ok(await p.evaluate(() => [...document.querySelectorAll('.route-tag')].every(x => x.hidden)), 'before ticking, no route marks are shown');
    await p.locator('details.short-route summary').click(); await p.locator('#route-short').check(); await p.waitForTimeout(300);
    const on = await p.evaluate(() => ({ core: [...document.querySelectorAll('.route-tag--core')].filter(x => !x.hidden).length, skip: [...document.querySelectorAll('.route-tag--skip')].filter(x => !x.hidden).length,
      now: document.querySelector('#sense .ose-now').textContent, sortNow: document.querySelector('#sort .ose-now').textContent, total: +document.getElementById('investigation-report').dataset.total,
      glance: document.querySelector('#investigation-report .report-checks').textContent, coreOk: ['sense-btb','sense-mass','sense-energy','sense-lostmost','sense-yellowest','sense-warmest'].every(id => document.getElementById(id).closest('.pick-row').querySelector('.route-tag--core')) }));
    T.ok(on.core === 6 && on.skip === 4 && on.coreOk, `six questions are marked ✓ Short route and four are marked optional (${on.core}, ${on.skip})`);
    T.ok(/answer the 6 questions marked/.test(on.now) && /this section is optional/.test(on.sortNow), 'the Now lines on Explain results and Sort say what the route needs');
    T.ok(on.total === baseTotal - 11 && /Short route chosen/.test(on.glance), `the report counts ${on.total} answers instead of ${baseTotal} (11 optional) and says the route was chosen`);
    // Hand-in: the report a student previews says they chose the short route and does not count the optional work as missing.
    await p.goto(srv.url + 'openscied-b2-burn-lab.html#wrapup'); await p.waitForTimeout(700);
    await p.getByRole('button', { name: /Preview report/i }).first().click(); await p.waitForTimeout(800);
    const prev = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? d.innerText : ''; });
    T.ok(new RegExp('Complete ' + (baseTotal - 11) + ' required answers').test(prev) && /Short route \(one class period\)/.test(prev) && /not counted as missing/.test(prev), `the previewed report asks for ${baseTotal - 11} answers (not ${baseTotal}) and says the short route was chosen`);
    T.ok(/Short route: Sort matter & energy and 4 Explain questions are optional/.test(await p.locator('#investigation-report').innerText()), 'the Finish step summary says the optional work is not counted');
    await p.keyboard.press('Escape');
    await p.reload(); await p.waitForTimeout(800);
    T.ok(await p.locator('#route-short').isChecked() && await total() === baseTotal - 11 && await p.evaluate(() => document.body.classList.contains('on-short-route')), 'the choice survives a reload');
    await p.goto(srv.url + 'openscied-b2-burn-lab.html#overview'); await p.waitForTimeout(600);
    await p.locator('details.short-route summary').click(); await p.locator('#route-short').uncheck(); await p.waitForTimeout(300);
    T.ok(await total() === baseTotal && await p.evaluate(() => [...document.querySelectorAll('.route-tag')].every(x => x.hidden) && /Answer 10 questions/.test(document.querySelector('#sense .ose-now').textContent)), 'unticking restores the full list, the marks and the ten-question line');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t171-openscied-burn-short-route');
})().catch(e => { console.error(e); process.exit(1); });
