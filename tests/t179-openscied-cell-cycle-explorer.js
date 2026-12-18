/* Cell Cycle Explorer (Unit 3, Lesson 3 warm-up): the wheel and the drawn cell change with the phase, checkpoints hold and open by the
   rules, G0 cells behave, the quiz gives instant feedback, and work survives a reload. Opened over http.
   Run: NODE_PATH=$(npm root -g) node tests/t179-openscied-cell-cycle-explorer.js */
const T = require('./_h');
const KEY = 'aplab:openscied:b3-cell-cycle-explorer:v1', PAGE = 'openscied-b3-cell-cycle-explorer.html';
(async () => {
  const srv = await T.serve(), b = await T.launch();
  try {
    const ctx = await T.ctxFor(b, { width: 1366, height: 800 }), requests = [];
    ctx.on('request', r => { const u = r.url(); if (!u.startsWith(srv.url) && !/gc\.zgo\.at|goatcounter/.test(u) && !u.startsWith('data:')) requests.push(u); });
    const p = await T.open(ctx, PAGE, '', srv.url);
    await p.waitForTimeout(600);
    const sig = id => p.evaluate(id => { const c = document.getElementById(id), x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; }, id);
    T.ok(!p.errors.length, 'no page errors: ' + p.errors.join('; '));
    T.ok(await p.evaluate(k => localStorage.getItem(k) === null, KEY), 'opening the page writes no saved work');
    T.ok(await p.locator('.cce-arc').count() === 4 && await p.locator('.cce-cp').count() === 3 && await p.locator('.cce-pod').count() === 1, 'wheel has 4 phase arcs, 3 checkpoints and the G0 pod');
    T.ok(await p.locator('#cce-phase .cce-pill').innerText() === 'G1', 'starts in G1');

    // The cell picture changes with the phase.
    const seen = new Set([await sig('cce-canvas')]);
    for (let i = 0; i < 7; i++) { await p.click('#cce-next'); await p.waitForTimeout(120); seen.add(await sig('cce-canvas')); }
    T.ok(seen.size >= 7, 'the drawn cell is different at each of 8 stops: ' + seen.size);
    T.ok(await p.locator('#cce-canvas').getAttribute('aria-label').then(t => /two|pinch/i.test(t) || /G1|M/.test(t)), 'canvas has a text description');
    T.ok(await p.evaluate(k => !!JSON.parse(localStorage.getItem(k)).viewed.m, KEY), 'viewing M is saved');
    await p.click('#cce-next'); T.ok(await p.locator('#cce-phase .cce-pill').innerText() === 'G1', 'Next wraps from two new cells back to G1');
    T.ok(await p.locator('#cce-msteps').isHidden(), 'M steps are hidden outside M');
    await p.click('.cce-arc[data-phase=m]'); T.ok(await p.locator('.cce-mstep').count() === 4 && await p.locator('.cce-mstep', { hasText: 'Prophase' }).count() === 1, 'M shows 4 steps with their names');
    await p.locator('.cce-mstep').nth(2).click(); T.ok(await p.locator('.cce-mstep[aria-pressed=true]').innerText().then(t => /Anaphase/.test(t)), 'tapping a step shows it');
    await p.click('.cce-pod'); T.ok(await p.locator('#cce-phase .cce-pill').innerText() === 'G0' && await p.locator('#cce-scrub').isDisabled(), 'G0 pod selects G0');
    for (const id of ['s', 'g2']) await p.click('.cce-arc[data-phase=' + id + ']');
    T.ok(await p.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k)).viewed).length, KEY) === 5, 'all five stages are marked viewed');

    // Checkpoint Lab: held with a reason, then opened.
    await p.locator('#cce-h-lab').scrollIntoViewIfNeeded();
    T.ok(await p.locator('#cce-checklist li').count() === 4 && await p.locator('#cce-checklist li[data-ok=true]').count() >= 1 && await p.locator('#cce-checklist li[data-ok=true]').count() < 4, 'G1 checklist has 4 items and the cell is not already passing');
    await p.click('#cce-try'); T.ok((await p.locator('#cce-result').getAttribute('data-kind')) === 'hold' && /It needs to/.test(await p.locator('#cce-result').innerText()), 'trying too early holds the cell and says why');
    T.ok(await p.evaluate(k => JSON.parse(localStorage.getItem(k)).gates.g1.held, KEY) === 1, 'the hold is counted');
    for (const label of ['Add a nutrient', 'Make a protein', 'Make an organelle']) for (let i = 0; i < 6; i++) { const btn = p.locator('[aria-label="' + label + '"]'); if (await btn.isEnabled()) await btn.click(); }
    await p.click('.cce-row .btn:has-text("Damage the DNA")');
    T.ok(await p.locator('#cce-checklist li[data-ok=false]').count() === 1, 'only the DNA item is unmet after damage');
    await p.click('#cce-try'); T.ok((await p.locator('#cce-result').getAttribute('data-kind')) === 'hold' && /repair the DNA damage/.test(await p.locator('#cce-result').innerText()), 'damaged DNA holds a cell that has everything else');
    await p.click('.cce-row .btn:has-text("Repair the DNA")'); await p.click('#cce-try');
    T.ok((await p.locator('#cce-result').getAttribute('data-kind')) === 'pass', 'repaired and supplied, the G1 gate opens');
    await p.click('.cce-tab:has-text("G2")');
    const chroBefore = await sig('cce-lab-canvas');
    for (let i = 0; i < 4; i++) { const btn = p.locator('[aria-label="Copy another chromosome"]'); if (await btn.isEnabled()) await btn.click(); }
    T.ok(await sig('cce-lab-canvas') !== chroBefore, 'copying chromosomes changes the drawing');
    for (const label of ['Add a nutrient', 'Make a protein', 'Make an organelle']) { const btn = p.locator('[aria-label="' + label + '"]'); if ((await p.locator('#cce-checklist li[data-ok=false]').count()) && await btn.isEnabled()) await btn.click(); }
    for (let i = 0; i < 3; i++) if (await p.locator('#cce-checklist li[data-ok=false]').count()) for (const label of ['Add a nutrient', 'Make a protein', 'Make an organelle']) await p.locator('[aria-label="' + label + '"]').click().catch(() => {});
    await p.click('#cce-try'); T.ok((await p.locator('#cce-result').getAttribute('data-kind')) === 'pass', 'G2 opens with 4 chromosomes copied and materials');
    await p.click('.cce-tab:has-text("M")');
    T.ok(await p.locator('#cce-checklist li').count() === 1, 'M checkpoint has one requirement');
    for (let i = 0; i < 4; i++) { const btn = p.locator('[aria-label^="Attach a spindle fiber"]'); if (await btn.isEnabled()) await btn.click(); }
    await p.click('#cce-try'); T.ok((await p.locator('#cce-result').getAttribute('data-kind')) === 'pass', 'M opens once all 4 chromosomes are attached');
    T.ok(await p.evaluate(k => { const g = JSON.parse(localStorage.getItem(k)).gates; return g.g1.passed && g.g2.passed && g.m.passed; }, KEY), 'all three passes are saved');

    // G0
    await p.locator('#cce-g0-out').scrollIntoViewIfNeeded();
    T.ok(await p.locator('#cce-g0-out').isDisabled(), 'the divide signal is off until the cell is in G0');
    await p.click('#cce-g0-in'); await p.click('#cce-g0-out'); T.ok(/stays in G0/.test(await p.locator('#cce-g0result').innerText()) && /in G0/.test(await p.locator('#cce-g0state').innerText()), 'a nerve cell stays in G0');
    await p.click('.cce-cell:has-text("Liver")'); await p.click('#cce-g0-in'); await p.click('#cce-g0-out');
    T.ok(/G1 checkpoint/.test(await p.locator('#cce-g0result').innerText()) && /in G1/.test(await p.locator('#cce-g0state').innerText()), 'a liver cell comes back at G1');
    await p.click('.cce-cell:has-text("Skin")'); await p.click('#cce-g0-in'); await p.click('#cce-g0-out');
    T.ok(await p.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k)).g0.cells).length, KEY) === 3, 'all three G0 cell types are recorded');

    // Quiz with instant feedback
    const quiz = await p.evaluate(k => window.CellCycleExplorerLogic.makeQuiz(JSON.parse(localStorage.getItem(k)).seed), KEY);
    T.ok(quiz.length === 11, 'quiz has 11 questions');
    await p.locator('#cce-quiz').scrollIntoViewIfNeeded();
    // order question: a wrong tap shakes and hints, right taps add ✓
    const orderBtn = id => p.locator('.cce-opt', { hasText: { g1: 'G1:', s: 'S:', g2: 'G2:', m: 'M:' }[id] });
    await orderBtn('m').click(); T.ok(/Not quite/.test(await p.locator('.cce-fb').innerText()), 'a wrong order tap gets an instant hint');
    for (const id of ['g1', 's', 'g2', 'm']) await orderBtn(id).click();
    T.ok(/first try|Correct/.test(await p.locator('.cce-fb').innerText()) && !/first try/.test(await p.locator('.cce-fb').innerText()), 'order done, but not credited as first try after a mistake');
    for (let i = 1; i < 11; i++) {
      await p.click('#cce-quiz .btn--primary'); await p.waitForTimeout(80);
      const q = quiz[i], tries = i === 1 ? 'wrong-first' : 'right';
      const texts = q.options.map(o => o.text), rightText = q.options.find(o => o.id === q.answer).text, wrongText = q.options.find(o => o.id !== q.answer).text;
      if (q.type === 'picture') T.ok(await p.locator('.cce-q-canvas').count() === 1, 'picture question ' + q.id + ' shows the cell');
      if (tries === 'wrong-first') { await p.locator('.cce-opt', { hasText: wrongText }).first().click(); T.ok((await p.locator('.cce-fb').getAttribute('data-kind')) === 'wrong' && await p.locator('.cce-opt[data-state=wrong]').count() === 1, 'wrong answer: hint and the choice is crossed out'); }
      await p.locator('.cce-opt', { hasText: rightText }).first().click();
      T.ok((await p.locator('.cce-fb').getAttribute('data-kind')) === 'right', 'question ' + (i + 1) + ' right answer gets feedback');
    }
    await p.click('#cce-quiz .btn--primary');
    T.ok(/Round complete/.test(await p.locator('#cce-quiz').innerText()) && /9 of 11/.test(await p.locator('#cce-quiz').innerText()), 'round complete shows 9 of 11 first-try (two had a mistake)');

    // Explain, summary, reload
    await p.fill('#cce-explain', 'Checkpoints stop a cell with damaged DNA from dividing.');
    T.ok(/Everything is done/.test(await p.locator('#cce-summary').innerText()), 'summary says everything is done');
    T.ok(/5 of 5 parts done/.test(await p.locator('#cce-meter').innerText()), 'progress meter reads 5 of 5');
    await p.reload(); await p.waitForTimeout(500);
    T.ok(/5 of 5 parts done/.test(await p.locator('#cce-meter').innerText()), 'progress survives a reload');
    T.ok((await p.locator('#cce-explain').inputValue()).length > 10, 'the written answer survives a reload');
    T.ok(/Round complete/.test(await p.locator('#cce-quiz').innerText()), 'a finished quiz stays finished after a reload');
    T.ok(await p.locator('.cce-tab:has-text("G1") .cce-tick').count() === 1, 'passed checkpoints keep their tick after a reload');
    T.ok(await p.locator('#cce-report').innerText().then(t => /Preview report/.test(t)), 'report buttons are mounted');

    T.ok(requests.length === 0, 'no off-site requests: ' + requests.join(', '));
    // The dashboard card reads the saved work
    const dash = await T.open(ctx, 'openscied-dashboard.html', '', srv.url); await dash.waitForTimeout(500);
    T.ok(/Explorer complete|5 of 5/.test(await dash.locator('#cell-cycle-explorer-progress').innerText()), 'dashboard card shows the finished explorer: ' + await dash.locator('#cell-cycle-explorer-progress').innerText());
    await dash.close();

    // Teacher preview does not read or write
    const pv = await T.open(ctx, PAGE + '?preview=teacher', '', srv.url); await pv.waitForTimeout(400);
    T.ok(/0 of 5 parts done/.test(await pv.locator('#cce-meter').innerText()), 'teacher preview starts fresh');
    await pv.click('#cce-next'); T.ok(await pv.evaluate(k => JSON.parse(localStorage.getItem(k)).explain.length > 0, KEY), 'teacher preview left saved work alone');
    await pv.close();

    // Phone: fits, targets are big enough
    const m = await T.ctxFor(b, { width: 390, height: 844, dark: true, mobile: true, touch: true }), mp = await T.open(m, PAGE, '', srv.url); await mp.waitForTimeout(500);
    T.ok(await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways scroll at 390 px');
    const small = await mp.evaluate(() => [...document.querySelectorAll('.cce-shell button, .cce-shell input[type=checkbox], .cce-shell .cce-arc, .cce-shell .cce-pod, .cce-shell .cce-cp')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.width < 24 || r.height < 24); }).map(e => e.className.baseVal || e.className || e.tagName));
    T.ok(small.length === 0, 'every control is at least 24 px: ' + small.join(', '));
    T.ok(await mp.evaluate(() => { const c = document.getElementById('cce-canvas').getBoundingClientRect(); return c.width <= innerWidth && c.height > 150; }), 'cell canvas fits the phone');
    // Reduced motion: Play is off and the final state is complete
    const rm = await T.ctxFor(b, { reduced: true }), rp = await T.open(rm, PAGE, '', srv.url); await rp.waitForTimeout(300);
    T.ok(await rp.locator('#cce-play').isDisabled() && await rp.locator('#cce-motion-note').isVisible(), 'reduced motion turns Play off and says so');
    // Accessibility: axe is clean in light and dark, at a phone and a desktop size, after the page has been used
    const path = require('path'), fs = require('fs');
    const axeFile = [process.env.AXE, (() => { try { return require.resolve('axe-core/axe.min.js'); } catch (e) { return null; } })(), path.join(__dirname, '../node_modules/axe-core/axe.min.js')].filter(Boolean).find(f => fs.existsSync(f));
    if (!axeFile) T.ok(false, 'axe-core not found (set AXE=<path>/axe.min.js)');
    else for (const [w, h, dark] of [[390, 844, true], [1366, 800, false]]) {
      const ac = await T.ctxFor(b, { width: w, height: h, dark }), ap = await T.open(ac, PAGE, '', srv.url);
      await ap.click('#cce-next'); await ap.click('#cce-try'); await ap.click('.cce-opt >> nth=0');
      await ap.addScriptTag({ content: fs.readFileSync(axeFile, 'utf8') });
      const v = await ap.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map(x => x.id + ' ' + x.nodes.length + ' ' + x.nodes[0].target.join(' ')));
      T.ok(v.length === 0, 'axe clean at ' + w + ' px ' + (dark ? 'dark' : 'light') + (v.length ? ': ' + v.join('; ') : ''));
      await ac.close();
    }
  } finally { await b.close(); srv.close(); }
  T.done('t179 cell cycle explorer');
})();
