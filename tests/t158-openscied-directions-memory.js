/* OpenSciEd Directions boxes stay closed once a student closes one (openscied-directions.js).
   - Every page with a Directions box loads the script.
   - A fresh visit shows the box open. Closing it with a click is remembered after a reload; reopening it is
     remembered too. Other boxes on the page are unaffected.
   - A page script that closes a box is not remembered as the student's choice.
   - Boxes without an id (Unit 2) and the Data Dive's cr-directions boxes work the same way.
   - Cell Cycle's automatic collapse of its game box does not reopen a box the student closed.
   Run: NODE_PATH=$(npm root -g) node tests/t158-openscied-directions-memory.js */
const fs = require('fs');
const path = require('path');
const T = require('./_h');
const SEL = 'details.ose-directions, details.cr-directions';

// Static: every page with a Directions box loads the shared script.
const root = path.join(__dirname, '..');
const pages = fs.readdirSync(root).filter(f => /^openscied-b[1-5]-.*\.html$/.test(f));
const withBoxes = pages.filter(f => /<details class="(ose|cr)-directions/.test(fs.readFileSync(path.join(root, f), 'utf8')));
const missing = withBoxes.filter(f => !/<script src="openscied-directions\.js(\?v=[\w.-]+)?"><\/script>/.test(fs.readFileSync(path.join(root, f), 'utf8')));
T.ok(withBoxes.length >= 24 && !missing.length, `all ${withBoxes.length} pages with Directions boxes load openscied-directions.js (${missing.join(', ')})`);

(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const file of ['openscied-b1-migration.html', 'openscied-b2-fires.html', 'openscied-b3-cancer-rates.html', 'openscied-b5-wapusk.html']) {
      const c = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await c.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(server.url + file); await p.waitForTimeout(400);
      // The first box a student sees on arrival.
      const first = async () => p.locator(SEL).filter({ visible: true }).first();
      const state = async () => (await first()).evaluate(d => ({ open: d.open, key: window.OSEDirections.keyOf(d) }));
      const others = async () => p.evaluate(sel => [...document.querySelectorAll(sel)].slice(1).every(d => d.open), SEL);
      let s = await state();
      T.ok(s.open, `${file}: a fresh visit shows the Directions box open (${s.key})`);
      await (await first()).locator('summary').first().click(); await p.waitForTimeout(100);
      await p.reload(); await p.waitForTimeout(400);
      s = await state();
      T.ok(!s.open && await others(), `${file}: a box the student closed stays closed after a reload; other boxes stay open`);
      await (await first()).locator('summary').first().click(); await p.waitForTimeout(100);
      await p.reload(); await p.waitForTimeout(400);
      T.ok((await state()).open, `${file}: reopening the box is remembered too`);
      // A script closing the box is not a student choice.
      await (await first()).evaluate(d => { d.open = false; });
      await p.reload(); await p.waitForTimeout(400);
      T.ok((await state()).open, `${file}: a box closed by a page script opens again after a reload`);
      T.ok(errs.length === 0, `${file}: no page errors (${errs.join('; ')})`);
      await c.close();
    }

    // Cell Cycle: the game box is collapsed automatically during play on wide screens; a student's own choice wins.
    {
      const c = await T.ctxFor(browser, { width: 1440, height: 900 }), p = await c.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(server.url + 'openscied-b3-cell-cycle.html'); await p.waitForTimeout(500);
      const box = p.locator('#cc-dir-cell-game');
      T.ok(await box.count() === 1, 'cell cycle: the game step has its Directions box');
      await box.locator('summary').evaluate(s => s.click()); await p.waitForTimeout(100);   // the student closes it
      const closedNow = !(await box.evaluate(d => d.open));
      await p.reload(); await p.waitForTimeout(600);
      const after = await box.evaluate(d => ({ open: d.open, pref: d.dataset.studentPref }));
      T.ok(closedNow && !after.open && after.pref === 'closed', `cell cycle: the game box the student closed stays closed after a reload (${JSON.stringify(after)})`);
      T.ok(errs.length === 0, `cell cycle: no page errors (${errs.join('; ')})`);
      await c.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('t158-openscied-directions-memory');
})().catch(e => { console.error(e); process.exit(1); });
