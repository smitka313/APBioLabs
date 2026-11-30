/* Cell Tour (OpenSciEd B.3 warm-up): a student completes all six steps, work survives a reload, the drawing
   works by keyboard, axe is clean in light and dark, and nothing scrolls sideways from 375 to 1920 px.
   Run: NODE_PATH=$(npm root -g) AXE=<path>/axe.min.js node tests/t123-openscied-b3-cell-tour.js */
const T = require('./_h');
const L = require('../openscied-b3-cell-tour-logic.js');
const fs = require('fs');
const PAGE = 'openscied-b3-cell-tour.html';
const stub = pg => pg.route(/gc\.zgo\.at|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
const AXE = process.env.AXE;
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    // 1. Complete the activity.
    const ctx = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await stub(p); await p.goto(server.url + PAGE); await p.waitForTimeout(500);
    T.ok(await p.locator('#ct-cell .ct-part').count() === L.ORGANELLES.length, 'every part is drawn as its own group (' + L.ORGANELLES.length + ')');

    // Remember: choose the seven animal-cell parts, check, label with two mistakes, rate confidence.
    for (const m of L.MEMORY.filter(x => x.animal)) await p.locator('#ct-memory .ct-chip', { hasText: m.label }).click();
    await p.locator('#ct-memory-check').click();
    T.ok(/10 of 10/.test(await p.locator('#ct-memory-result').textContent()), 'memory check reports 10 of 10 for a correct sort');
    T.ok(await p.locator('#ct-memory .ct-chip-mark').count() === 10, 'every chip shows a ✓ or ✗ after checking (not color alone)');
    const first = { nucleus: 'nucleus', mitochondrion: 'golgi', 'rough-er': 'rough-er', golgi: 'chloroplast', membrane: 'membrane' };
    for (const [m, v] of Object.entries(first)) await p.selectOption('#ct-firstLabels-' + m, v);
    await p.locator('#ct-first-save').click();
    await p.locator('#ct-confidence [role=radio]', { hasText: 'Mostly' }).click();
    T.ok(await p.locator('.ct-step-btn[data-step=remember].is-done').count() === 1, 'step 1 is marked done');

    // Explore: open the eight Unit 3 parts from the list; open one more with the keyboard on the drawing.
    await p.locator('.ct-step-btn[data-step=explore]').click();
    for (const id of L.UNIT3) await p.locator(`#ct-part-list [data-id="${id}"]`).click();
    T.ok((await p.locator('#ct-info-name').textContent()) === L.byId[L.UNIT3.at(-1)].name, 'the info panel shows the last part opened');
    T.ok(await p.locator('#ct-layer-label .ct-anchor').count() === 1 && await p.locator('#ct-layer-label .ct-leader').count() === 1, 'the selected part has one label with a leader line and an anchor dot');
    await p.locator('#ct-g-centrosome').focus(); await p.keyboard.press('Enter');
    T.ok((await p.locator('#ct-info-name').textContent()) === L.byId.centrosome.name, 'Enter on a focused part of the drawing opens it');
    T.ok(await p.locator('.ct-step-btn[data-step=explore].is-done').count() === 1, 'step 2 is done after the eight Unit 3 parts are opened');

    // Match: one wrong answer, then all correct.
    await p.locator('.ct-step-btn[data-step=match]').click();
    await p.selectOption('#ct-match-m1', 'golgi');
    T.ok(/^✗/.test(await p.locator('#ct-match-m1-fb').textContent()), 'a wrong match shows ✗ feedback');
    for (const m of L.MATCH) await p.selectOption('#ct-match-' + m.id, m.answer);
    T.ok(/^✓/.test(await p.locator('#ct-match-m1-fb').textContent()), 'correcting the answer replaces the stale ✗ with ✓');

    // Find: a wrong tap teaches the part's name; then find all six.
    await p.locator('.ct-step-btn[data-step=find]').click();
    const tap = id => p.evaluate(id => document.getElementById('ct-g-' + id).dispatchEvent(new MouseEvent('click', { bubbles: true })), id);
    await tap('golgi');
    T.ok(/✗ That is the Golgi/.test(await p.locator('#ct-find-result').textContent()), 'a wrong tap names the part that was tapped');
    for (let i = 0; i < L.FIND.length; i++) {
      await tap(L.FIND[i].answer);
      if (i < L.FIND.length - 1) await p.locator('#ct-find-next').click();
    }
    T.ok(/6 found/.test(await p.locator('#ct-find-count').textContent()), 'all six prompts found');

    // Protein: sort with the move buttons, check, and see the route.
    await p.locator('.ct-step-btn[data-step=protein]').click();
    await p.locator('#ct-order-check').click();
    T.ok(/^✗ 0 of 6/.test(await p.locator('#ct-order-result').textContent()), 'checking the scrambled order reports 0 of 6 in place');
    for (let i = 0; i < L.CORRECT_ORDER.length; i++) {
      const text = L.PROTEIN_STEPS.find(s => s.id === L.CORRECT_ORDER[i]).text;
      for (let guard = 0; guard < 6; guard++) {
        const pos = await p.evaluate(t => [...document.querySelectorAll('#ct-order .ct-order-text')].findIndex(e => e.textContent === t), text);
        if (pos <= i) break;
        await p.getByRole('button', { name: 'Move up: ' + text }).click();
      }
    }
    await p.locator('#ct-order-check').click();
    T.ok(/^✓/.test(await p.locator('#ct-order-result').textContent()), 'the correct order is accepted');
    T.ok(await p.locator('#ct-layer-route .ct-route').count() === 1 && await p.locator('#ct-layer-route .ct-route-stop').count() === 6, 'the route is drawn with six numbered stops');

    // Ready: relabel correctly, compare, answer, reflect.
    await p.locator('.ct-step-btn[data-step=ready]').click();
    for (const m of L.LABEL_MARKERS) await p.selectOption('#ct-finalLabels-' + m, m);
    await p.locator('#ct-final-check').click();
    T.ok(/First try: 3 of 5 · Now: 5 of 5/.test(await p.locator('#ct-compare').textContent()), 'the comparison shows growth from the first try (3 → 5)');
    for (const r of L.READY) await p.locator(`#ct-${r.id}-${r.answer}`).check();
    await p.fill('#ct-reflection', 'The nucleus, because mutations in DNA can make cells divide too much.');
    T.ok(/All six steps are complete/.test(await p.locator('#ct-summary').textContent()), 'the summary says all six steps are complete');

    // Saved work survives a reload, including the step and the dashboard summary field.
    await p.reload(); await p.waitForTimeout(500);
    T.ok((await p.locator('#ct-progress').textContent()) === '6 of 6 steps complete', 'progress survives a reload');
    T.ok(await p.locator('#ready').isVisible(), 'the student returns to the step they were on');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('aplab:openscied:b3-cell-tour:v1')));
    T.ok(Array.isArray(saved.doneSteps) && saved.doneSteps.length === 6, 'the save lists the six done steps for the dashboard');
    T.ok(errs.length === 0, 'no page errors (' + errs.join('; ') + ')');
    await ctx.close();

    // 2. Layout: no sideways scroll; 3. axe in light and dark on two steps.
    for (const [width, dark] of [[375, true], [768, false], [1366, false], [1920, true]]) {
      const c = await T.ctxFor(browser, { width, height: 900, dark }), pg = await c.newPage();
      await stub(pg); await pg.goto(server.url + PAGE + '#explore'); await pg.waitForTimeout(400);
      await pg.locator('#ct-part-list [data-id="golgi"]').click();
      const over = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      const small = await pg.evaluate(() => [...document.querySelectorAll('#ct-main button, #ct-main select')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 24).length);
      T.ok(!over, `no sideways scroll at ${width} px ${dark ? 'dark' : 'light'}`);
      T.ok(small === 0, `all buttons and selects are at least 24 px tall at ${width} px`);
      if (AXE && (width === 375 || width === 1366)) {
        await pg.addScriptTag({ content: fs.readFileSync(AXE, 'utf8') });
        for (const step of ['explore', 'ready']) {
          await pg.evaluate(s => { location.hash = s; }, step); await pg.waitForTimeout(300);
          const v = await pg.evaluate(async () => (await axe.run(document.querySelector('#ct-main'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } })).violations.map(x => x.id + ':' + x.nodes.length));
          T.ok(v.length === 0, `axe clean on ${step} at ${width} px ${dark ? 'dark' : 'light'} (${v.join(', ') || 'none'})`);
        }
      }
      await c.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('t123-openscied-b3-cell-tour');
})().catch(e => { console.error(e); process.exit(1); });
