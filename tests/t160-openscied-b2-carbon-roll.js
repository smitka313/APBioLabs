/* Carbon Journey (openscied-b2-carbon-journey.html): Roll works again after a quick turn.
   With animation on, a roll is "rolling" for 450 ms. A student who predicts, reveals and records within that time
   used to be left with a disabled Roll button for the rest of the journey (until a reload), because the timer
   cleared the rolling flag without redrawing the buttons.
   Run: NODE_PATH=$(npm root -g) node tests/t160-openscied-b2-carbon-roll.js */
const T = require('./_h');

(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion });
      const p = await ctx.newPage(), errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(srv.url + 'openscied-b2-carbon-journey.html'); await p.waitForTimeout(500);
      let stuck = 0, turns = 0;
      for (let i = 0; i < 4; i++) {
        if (await p.locator('#coverage-continue').isVisible()) await p.locator('#coverage-continue').click();
        if (!(await p.locator('#roll').isEnabled())) { stuck++; break; }
        await p.locator('#roll').click();
        // A quick student: pick a prediction and record straight away, inside the dice animation.
        await p.locator('#prediction-options button').first().click();
        await p.locator('#record').click();
        turns++;
        await p.waitForTimeout(700);   // longer than the 450 ms animation
        if (await p.locator('#coverage-continue').isVisible()) await p.locator('#coverage-continue').click();
        if (!(await p.locator('#roll').isVisible() && await p.locator('#roll').isEnabled())) stuck++;
      }
      T.ok(stuck === 0, `${reducedMotion}: Roll is ready again after each of ${turns} quick turns (stuck after ${stuck})`);
      T.ok(errs.length === 0, `${reducedMotion}: no page errors (${errs.join('; ')})`);
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  T.done('t160-openscied-b2-carbon-roll');
})().catch(e => { console.error(e); process.exit(1); });
