/* Cell Tour (OpenSciEd B.3 warm-up): a student completes all seven steps (phenomenon and question board, initial
   model, microscope investigation, explore and find, what-if, protein path, revised model). Work survives a reload,
   drawings match the data, the model works by drag and by tap, axe is clean in light and dark, and nothing scrolls
   sideways from 375 to 1920 px. Run: NODE_PATH=$(npm root -g) AXE=<path>/axe.min.js node tests/t123-openscied-b3-cell-tour.js */
const T = require('./_h');
const L = require('../openscied-b3-cell-tour-logic.js');
const fs = require('fs');
const PAGE = 'openscied-b3-cell-tour.html';
const stub = pg => pg.route(/gc\.zgo\.at|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
const AXE = process.env.AXE;
// A finished save, so the layout checks can open every (otherwise locked) step.
const RIGHT = Object.fromEntries(L.TOKENS.map(t => [t.id, t.accept[0]]));
const COMPLETE = Object.assign(L.fresh(), { daysSeen: [0, 1, 2, 3, 4], notices: ['n1', 'n2'], wonders: ['w1'], initialModel: RIGHT, initialDone: true, confidence: 2,
  seen: Object.fromEntries(L.CELLS.map(c => [c.id, ['dna', 'er', 'mito', 'tubule']])), evidence: Object.fromEntries(L.EVIDENCE.map(e => [e.id, e.answer])),
  claims: Object.fromEntries(L.CLAIMS.map(c => [c.id, c.answer])), explored: L.UNIT3.slice(), find: Object.fromEntries(L.FIND.map(f => [f.id, { tries: 1, found: true }])),
  whatif: Object.fromEntries(L.WHATIF.filter(w => w.id !== 'ribosome').map(w => [w.id, { prediction: w.answer, ran: true }])), order: L.CORRECT_ORDER.slice(), orderChecked: true, // ribosome left to run in the layout check
  revisedModel: RIGHT, revisedDone: true, answered: { w1: 'now' }, ready: Object.fromEntries(L.READY.map(r => [r.id, r.answer])), reflection: 'The nucleus, because it holds the DNA.', reached: 6 });
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    const ctx = await T.ctxFor(browser, { width: 1366, height: 900, reduced: true }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await stub(p); await p.goto(server.url + PAGE + '#whatif'); await p.waitForTimeout(500);
    // Steps are locked in order.
    T.ok(!(await p.locator('#phenomenon').isHidden()) && await p.locator('#whatif').isHidden(), 'a link to a locked step lands on the first unfinished step');
    await p.locator('#ct-next').click();
    const needs = await p.locator('#ct-pager-hint .ct-needs li').allTextContents();
    T.ok(await p.locator('#model').isHidden() && /To open Step 2, finish these first:/.test(await p.locator('#ct-pager-hint').textContent()) && needs.length === 3 && /^View all 5 days \(1 of 5\)/.test(needs[0]),
      `Next does not open Step 2 until Step 1 is done, and lists what is left (${needs.length} items)`);
    T.ok(await p.locator('#ct-pager-hint').evaluate(h => h.classList.contains('is-alert') && h === document.activeElement && h.getBoundingClientRect().top >= 0 && h.getBoundingClientRect().bottom <= innerHeight),
      'pressing Next early brings the highlighted checklist into view');
    await p.locator('#ct-pager-hint .ct-needs-go').nth(1).click(); await p.waitForTimeout(150);
    T.ok(await p.evaluate(() => { const t = document.getElementById('ct-notices'), r = t.getBoundingClientRect(); return t.contains(document.activeElement) && r.bottom > 0 && r.top < innerHeight && !!document.querySelector('.is-flash'); }),
      '“Show me” jumps to the missing part (the notice cards) and highlights it');
    await p.locator('.ct-step-btn[data-step=revise]').click({ force: true }); await p.waitForTimeout(100); // aria-disabled: still clickable, so it can explain why it is locked
    T.ok(await p.locator('#revise').isHidden() && (await p.locator('.ct-step-btn[data-step=revise]').getAttribute('aria-disabled')) === 'true' && /Step 7 opens after you finish Step 1/.test(await p.locator('#ct-status').textContent()) &&
      /Step 7 is locked\. First finish Step 1, A healing scrape/.test(await p.locator('#ct-pager-hint').textContent()), 'a locked step tab explains what to finish instead of opening');

    // 1. Phenomenon: every day; the drawing shows exactly the data's number of dividing cells.
    const drawn = () => p.locator('#ct-scrape').getAttribute('data-dividing').then(Number);
    const counts = [await drawn()];
    for (let d = 1; d < L.SCRAPE_DAYS.length; d++) { await p.locator('#ct-day-next').click(); counts.push(await drawn()); }
    T.ok(JSON.stringify(counts) === JSON.stringify(L.SCRAPE_DAYS.map(d => d.dividing)), 'each day draws exactly the data’s number of dividing cells (' + counts.join(',') + ')');
    await p.locator('#ct-notices .ct-chip').nth(0).click(); await p.locator('#ct-notices .ct-chip').nth(1).click();
    await p.locator('#ct-wonders .ct-chip').nth(0).click();
    await p.fill('#ct-own', 'Why does a scab form first?');
    T.ok(await p.locator('#ct-board .ct-note').count() === 2, 'the question board shows the chosen wonder and the student’s own question');
    T.ok(await p.locator('.ct-step-btn[data-step=phenomenon].is-done').count() === 1, 'step 1 is done');
    await p.evaluate(() => { document.getElementById('ct-own').value = 'Why does a scab itch?'; });
    await p.locator('#ct-own').press('Enter');
    T.ok((await p.locator('#ct-board .ct-note').allTextContents()).includes('Why does a scab itch?'), 'pressing Enter adds the typed question to the board even if no typing events fired');

    T.ok(await p.evaluate(() => { const c = document.getElementById('ct-scrape'); return c.width >= c.clientWidth * devicePixelRatio - 1 && c.clientWidth > 300; }), 'the scrape canvas is sized for the screen and pixel ratio');
    const order = await p.locator('#model .ct-token').evaluateAll(b => b.map(x => x.dataset.token));
    const plant = ['cell-wall', 'chloroplast', 'central-vacuole'], idx = plant.map(id => order.indexOf(id)).sort((a, b) => a - b);
    T.ok(idx.every((v, i) => !i || v - idx[i - 1] >= 3) && JSON.stringify(order) !== JSON.stringify(L.TOKENS.map(t => t.id)), 'the parts tray is shuffled and the plant-only parts are not grouped (' + order.join(',') + ')');
    // 2. Initial model: one part by dragging, the rest by tap-then-place; the nucleus goes in the wrong place.
    await p.locator('.ct-step-btn[data-step=model]').click();
    const zoneBox = async z => { const bx = await p.locator(`#model [data-zone=${z}] > :first-child`).boundingBox(); return z === 'edge' ? { x: bx.x + bx.width / 2, y: bx.y + 6 } : { x: bx.x + bx.width / 2, y: bx.y + bx.height * (z === 'cyto' ? .85 : .5) }; };
    await p.locator('#model .ct-model-art').evaluate(e => e.scrollIntoView({ block: 'end' }));
    const tb = await p.locator('#model .ct-token[data-token=chloroplast]').boundingBox(), target = await zoneBox('none');
    await p.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2); await p.mouse.down();
    await p.mouse.move(target.x, target.y, { steps: 8 }); await p.mouse.up();
    T.ok(/Not in an animal cell: Chloroplast/.test(await p.locator('#model .ct-builder .ct-cell-desc').textContent()), 'dragging a part onto the drawing places it');
    await p.locator('#ct-initial-save').click();
    T.ok(/✗ Place all 11 parts first \(1 so far\)/.test(await p.locator('#ct-initial-result').textContent()), 'saving an unfinished model says why on the page, not only to screen readers');
    await p.locator('#model [data-zone=center]').focus(); await p.keyboard.press('Enter');
    T.ok(/Choose a part from the row above first/.test(await p.locator('#model .ct-builder-msg').textContent()), 'tapping the cell with no part chosen explains what to do');
    T.ok(/Required: pick one/.test(await p.locator('#ct-confidence-need').textContent()), 'the confidence question says it is required');
    const plan = { ...Object.fromEntries(L.TOKENS.map(t => [t.id, t.accept[0]])), nucleus: 'cyto' }; delete plan.chloroplast;
    for (const [id, z] of Object.entries(plan)) { await p.locator(`#model .ct-token[data-token="${id}"]`).click(); await p.locator(`#model [data-zone=${z}]`).focus(); await p.keyboard.press('Enter'); }
    await p.locator('#ct-initial-save').click();
    await p.locator('#ct-confidence [role=radio]', { hasText: 'A little' }).click();
    await p.locator('#model .ct-token[data-token="ribosome"]').click(); await p.locator(`#model [data-zone=${plan.ribosome}]`).focus(); await p.keyboard.press('Enter');
    T.ok(/You changed your model\. Select Save my first model again/.test(await p.locator('#ct-initial-result').textContent()) && await p.locator('.ct-step-btn[data-step=model].is-done').count() === 0,
      'changing a saved model says it must be saved again');
    await p.locator('#ct-initial-save').click();
    T.ok(/✓ Saved/.test(await p.locator('#ct-confidence-need').textContent()) && await p.locator('.ct-step-btn[data-step=model].is-done').count() === 1, 'step 2 is done after placing all 11 parts (keyboard and drag)');

    // 3. Microscope: try the stains, then evidence and claims.
    await p.locator('.ct-step-btn[data-step=investigate]').click();
    const look = async (cell, stain) => { await p.locator('#ct-cell-pick button', { hasText: cell }).click(); await p.locator('#ct-stain-pick button', { hasText: stain }).click(); };
    for (const [cell, stain] of [['Pancreas cell', 'ER stain'], ['Muscle cell', 'Mitochondria stain'], ['Dividing skin cell', 'Microtubule stain'], ['Dividing skin cell', 'DNA stain']]) await look(cell, stain);
    T.ok(/spindle/.test(await p.locator('#ct-obs').textContent()) && /Rows of mitochondria/.test(await p.locator('#ct-obs').textContent()), 'observations fill in from what the student looked at');
    T.ok(await p.locator('#ct-evidence fieldset[disabled]').count() === 3 && /with the ER stain \(2 of 3 so far\)/.test(await p.locator('#ct-evidence').textContent()) && /DNA stain and the Microtubule stain \(DNA: 1 of 3, Microtubule: 1 of 3\)/.test(await p.locator('#ct-evidence').textContent()),
      'evidence questions stay locked until the same stain has been seen on all three cells');
    await look('Pancreas cell', 'Microtubule stain');
    T.ok(!/spindle/.test(await p.locator('#ct-micro-text').textContent()), 'a non-dividing cell under the microtubule stain is not described as having a spindle');
    T.ok(/Cells looked at with each stain: DNA 2 of 3 · ER 2 of 3 · Mitochondria 2 of 3 · Microtubule 2 of 3\./.test(await p.locator('#ct-seen-count').textContent()), 'the progress line counts cells per stain');
    T.ok(await p.locator('#ct-claims fieldset[disabled]').count() === 3, 'the evidence-based claims stay locked until their evidence question is answered correctly');
    for (const cell of ['Pancreas cell', 'Muscle cell', 'Dividing skin cell']) for (const stain of ['DNA stain', 'ER stain', 'Mitochondria stain', 'Microtubule stain']) await look(cell, stain);
    T.ok(await p.locator('#ct-evidence fieldset[disabled]').count() === 0, 'each question opens once its stain is compared on all three cells');
    await p.locator('#ct-e1-muscle').check();
    T.ok(/^✗/.test(await p.locator('#ct-evidence .ct-feedback').first().textContent()), 'a wrong evidence answer sends the student back to look');
    for (const e of L.EVIDENCE) await p.locator(`#ct-${e.id}-${e.answer}`).check();
    for (const c of L.CLAIMS) await p.locator(`#ct-${c.id}-${c.answer}`).check();
    T.ok(await p.locator('.ct-step-btn[data-step=investigate].is-done').count() === 1, 'step 3 is done');

    const shownOrder = () => p.evaluate(() => ['e1', 'c1'].map(id => [...document.querySelectorAll(`input[name="ct-${id}"]`)].map(x => x.value)));
    const seed = await p.evaluate(() => window.Lab?.identity?.seed?.seed ?? 0), order1 = await shownOrder();
    T.ok(JSON.stringify(order1[0]) === JSON.stringify(L.choiceOrder(seed, 'e1', 3).map(i => L.CELLS[i].id)) && JSON.stringify(order1[1]) === JSON.stringify(L.choiceOrder(seed, 'c1', 3).map(String))
      && JSON.stringify(order1[0]) !== JSON.stringify(L.CELLS.map(c => c.id)) && JSON.stringify(order1[1]) !== '["0","1","2"]', 'answer choices are shuffled for this student (' + order1.map(o => o.join(',')).join(' | ') + ')');
    // 4. Explore and find.
    await p.locator('.ct-step-btn[data-step=explore]').click();
    for (const id of L.UNIT3) await p.locator(`#ct-part-list [data-id="${id}"]`).click();
    T.ok(await p.locator('#ct-layer-label .ct-anchor').count() === 1, 'the selected part has a label with an anchor dot');
    await p.locator('#ct-g-centrosome').focus(); await p.keyboard.press('Enter');
    T.ok((await p.locator('#ct-info-name').textContent()) === L.byId.centrosome.name, 'Enter on a focused part of the drawing opens it');
    await p.locator('#ct-part-list [data-id="cytoskeleton"]').click();
    T.ok(await p.evaluate(() => { const [x, y, w, h] = document.getElementById('ct-zoom').getAttribute('viewBox').split(' ').map(Number); return x < 470 && 470 < x + w && y < 384 && 384 < y + h; }),
      'the cytoskeleton close-up shows the fibers around the centrosome, not the cell edge');
    for (const id of L.UNIT3) await p.locator(`#ct-part-list [data-id="${id}"]`).click();
    T.ok(/required/.test(await p.locator('#ct-tab-find-p').textContent()) && /✓ 8 of 8/.test(await p.locator('#ct-tab-explore-p').textContent()),
      'both parts show progress, and Part 2 is marked required');
    T.ok(await p.locator('#ct-go-find').isVisible(), 'finishing Part 1 shows a large button to Part 2');
    T.ok(/two required parts/.test(await p.locator('#ct-parts-lead').textContent()) &&
      await p.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet][href*="cell-tour"], script[src*="cell-tour"]')].every(e => /\?v=/.test(e.getAttribute('href') || e.getAttribute('src')))),
      'the step says both parts are required, and the page’s own CSS and JS carry a version so browsers load the update');
    await p.locator('#ct-go-find-btn').click();
    T.ok(await p.locator('#ct-find-box').isVisible() && await p.locator('#ct-go-find').isHidden(), 'the Part 2 button opens the find questions');
    const tap = id => p.evaluate(id => document.getElementById('ct-g-' + id).dispatchEvent(new MouseEvent('click', { bubbles: true })), id);
    await tap('golgi');
    T.ok(/✗ That is the Golgi/.test(await p.locator('#ct-find-result').textContent()), 'a wrong tap names the part that was tapped');
    await tap(L.FIND[0].answer);
    const nb = await p.locator('#ct-find-next').boundingBox();
    T.ok(nb && nb.height >= 44 && await p.locator('#ct-find-next').evaluate(b => b === document.activeElement && b.classList.contains('btn--primary')),
      `after a correct answer, a full-size Next question button gets focus (${nb && Math.round(nb.height)} px tall)`);
    await p.locator('#ct-find-next').click();
    for (let i = 1; i < L.FIND.length; i++) { await tap(L.FIND[i].answer); if (i < L.FIND.length - 1) await p.locator('#ct-find-next').click(); }
    T.ok(/✓ 6 of 6 answered/.test(await p.locator('#ct-tab-find-p').textContent()) && /All 6 questions answered/.test(await p.locator('#ct-find-count').textContent()), 'Part 2 shows it is done');
    T.ok(await p.locator('.ct-step-btn[data-step=explore].is-done').count() === 1, 'step 4 is done after exploring and finding');

    // 5. What if: the result is hidden until the run; then all four are tested.
    await p.locator('.ct-step-btn[data-step=whatif]').click();
    T.ok(/receptor stays off/.test(await p.locator('#ct-signal-text').textContent()), 'the growth-signal background starts with the signal off');
    await p.locator('#ct-signal-toggle').click(); await p.reload(); await p.waitForTimeout(400);
    T.ok((await p.locator('#ct-signal-toggle').getAttribute('aria-pressed')) === 'true', 'the growth-signal switch is remembered after a reload');
    await p.locator('#ct-signal-toggle').click();
    await p.locator('#ct-signal-toggle').click();
    T.ok((await p.locator('#ct-signal-toggle').getAttribute('aria-pressed')) === 'true' && /sends a “divide” message/.test(await p.locator('#ct-signal-text').textContent()) && await p.locator('#ct-signal-svg path[stroke-dasharray]').count() === 1,
      'turning the growth signal on switches the receptor on and draws the message to the nucleus');
    T.ok(!/0%|Cells: /.test(await p.locator('#ct-sim-text').textContent()), 'before a run, the scene does not give away the result');
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.locator('#ct-whatif-run').click();
    T.ok(/✗ Choose a prediction above first/.test(await p.locator('#ct-whatif-result').textContent()), 'Run it without a prediction says why on the page');
    await p.locator('#ct-wi-ribosome-0').check();
    await p.locator('#ct-whatif-run').click();
    T.ok(/Running/.test(await p.locator('#ct-whatif-result').textContent()) && /0 of 4/.test(await p.locator('#ct-whatif-count').textContent()), 'a running result is not counted early');
    await p.locator('#ct-whatif-pick button', { hasText: 'A centrosome' }).click();
    T.ok(/1 of 4/.test(await p.locator('#ct-whatif-count').textContent()) &&
      await p.evaluate(() => JSON.parse(localStorage.getItem('aplab:openscied:b3-cell-tour:v1')).whatif.ribosome.ran),
      'switching scenarios saves the interrupted run');
    await p.locator('#ct-whatif-pick button', { hasText: 'Ribosomes' }).click();
    const ribosomeResult = await p.locator('#ct-sim-text').textContent();
    T.ok(/New protein production: 0%/.test(ribosomeResult) && !/p53|damage|Cells: 2/.test(ribosomeResult), 'the ribosome animation does not imply immediate loss of p53 or division');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    for (const w of L.WHATIF.slice(1)) {
      await p.locator('#ct-whatif-pick button', { hasText: w.label }).click();
      await p.locator(`#ct-wi-${w.id}-${w.answer}`).check(); await p.locator('#ct-whatif-run').click(); await p.waitForTimeout(100);
    }
    T.ok(/^✓ Your prediction matched/.test(await p.locator('#ct-whatif-result').textContent()), 'a matching prediction is confirmed with the result');
    T.ok(/Cells: 8/.test(await p.locator('#ct-sim-text').textContent()), 'the stuck receptor ends with 8 cells');
    T.ok(await p.locator('.ct-step-btn[data-step=whatif].is-done').count() === 1, 'step 5 is done');

    // 6. Protein path.
    await p.locator('.ct-step-btn[data-step=protein]').click();
    T.ok(/1 of 4 · What is a protein/.test(await p.locator('#ct-make-count').textContent()) && await p.locator('#ct-make-prev').isDisabled(), 'the protein background starts at frame 1');
    for (let i = 0; i < 3; i++) await p.locator('#ct-make-next').click();
    T.ok(/4 of 4 · A ribosome builds the chain/.test(await p.locator('#ct-make-count').textContent()) && await p.locator('#ct-make-next').isDisabled(), 'the protein background steps through all four frames');
    const rowText = () => p.locator('#ct-order .ct-order-text').allTextContents();
    const stepText = id => L.PROTEIN_STEPS.find(x => x.id === id).text;
    await p.locator('#ct-order').evaluate(e => e.scrollIntoView({ block: 'center' }));
    // Mouse: drag the "DNA" row (4th) to the top.
    const from = await p.locator('#ct-order .ct-order-row').nth(3).boundingBox(), to = await p.locator('#ct-order .ct-order-row').nth(0).boundingBox();
    await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await p.mouse.down();
    await p.mouse.move(from.x + from.width / 2, to.y + 4, { steps: 10 }); await p.mouse.up();
    T.ok((await rowText())[0] === stepText('p1'), 'dragging a step with the mouse moves it to where it is dropped');
    // Touch: a swipe on the row body scrolls (no move); a drag on the dotted handle moves the step.
    const touchDrag = (sel, dy) => p.evaluate(([sel, dy]) => {
      const t = document.querySelector(sel), r = t.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      const ev = (type, yy, el) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: yy, button: 0 }));
      ev('pointerdown', y, t); for (let k = 1; k <= 8; k++) ev('pointermove', y + dy * k / 8, window); ev('pointerup', y + dy, window);
    }, [sel, dy]);
    const before = await rowText();
    await touchDrag('#ct-order .ct-order-row:nth-child(2) .ct-order-text', 200);
    T.ok(JSON.stringify(await rowText()) === JSON.stringify(before), 'on a touch screen, swiping a row body does not move it, so the page can scroll');
    const h = (await p.locator('#ct-order .ct-order-row').nth(0).boundingBox()).height;
    await touchDrag('#ct-order .ct-order-row:nth-child(2) .ct-grip', (h + 7) * 1.1);
    T.ok((await rowText())[2] === before[1], 'on a touch screen, dragging the dotted handle moves the step');
    for (let i = 0; i < L.CORRECT_ORDER.length; i++) {
      const text = L.PROTEIN_STEPS.find(s => s.id === L.CORRECT_ORDER[i]).text;
      for (let guard = 0; guard < 6; guard++) {
        const pos = await p.evaluate(t => [...document.querySelectorAll('#ct-order .ct-order-text')].findIndex(e => e.textContent === t), text);
        if (pos <= i) break;
        await p.getByRole('button', { name: 'Move up: ' + text }).click();
      }
    }
    await p.locator('#ct-order-check').click();
    T.ok(await p.locator('#ct-layer-route .ct-route-stop').count() === 6, 'the route is drawn with six numbered stops');

    // 7. Revise: the first model is loaded; fix the nucleus, check, revisit questions, look ahead.
    await p.locator('.ct-step-btn[data-step=revise]').click();
    T.ok(/11 of 11 parts placed/.test(await p.locator('#revise .ct-builder .ct-cell-desc').textContent()), 'the revised model starts from the first model');
    await p.locator('#revise .ct-token[data-token=nucleus]').click(); await p.locator('#revise [data-zone=center]').focus(); await p.keyboard.press('Enter');
    await p.locator('#ct-revised-check').click();
    await p.locator('#revise .ct-token[data-token=nucleus]').click(); await p.locator('#revise [data-zone=center]').focus(); await p.keyboard.press('Enter');
    T.ok(/You moved a part\. Select Check my revised model again/.test(await p.locator('#revise .ct-builder-msg').textContent()) && await p.locator('#ct-compare').isHidden(), 'moving a part after checking says to check again');
    await p.locator('#ct-revised-check').click();
    T.ok(await p.locator('#revise .ct-builder-msg').textContent() === '' && await p.locator('[id="ct-tray"]').count() === 1, 'checking again clears the message, and the two trays have different ids');
    T.ok(/First model: 10 of 11 · Revised model: 11 of 11/.test(await p.locator('#ct-compare').textContent()), 'the comparison shows the model improving (10 → 11)');
    await p.locator('#ct-revision-reason').fill('I moved the nucleus after comparing the DNA stain and the model.');
    T.ok(await p.locator('#revise .ct-mark').count() === 11, 'each part shows ✓ or ✗ after checking');
    const nNotes = await p.locator('#ct-revisit .ct-note').count();
    T.ok(new RegExp(`Required: tap one choice on each note \\(0 of ${nNotes} marked\\)`).test(await p.locator('#ct-revisit-need').textContent()) &&
      await p.locator('#ct-revisit .ct-note-status', { hasText: 'Not marked yet' }).count() === nNotes, 'the question board says marking is required and which notes are not marked');
    const firstNow = p.locator('#ct-revisit .ct-note').first().locator('button', { hasText: 'I can start' });
    await firstNow.click();
    T.ok(new RegExp(`\\(1 of ${nNotes} marked\\)`).test(await p.locator('#ct-revisit-need').textContent()) && /✓ Marked/.test(await p.locator('#ct-revisit .ct-note-status').first().textContent()), 'marking a note updates its status and the count');
    T.ok(await firstNow.evaluate(b => b === document.activeElement && b.getAttribute('aria-pressed') === 'true'), 'marking a question keeps focus on the same button');
    for (const li of await p.locator('#ct-revisit .ct-note').all()) await li.locator('button', { hasText: 'I can start' }).click();
    T.ok(/✓ All \d+ questions marked/.test(await p.locator('#ct-revisit-need').textContent()), 'the board says when every question is marked');
    for (const r of L.READY) await p.locator(`#ct-${r.id}-${r.answer}`).check();
    await p.fill('#ct-reflection', 'The nucleus, because mutations in DNA can make cells divide too much.');
    T.ok(/All 7 steps are complete/.test(await p.locator('#ct-summary').textContent()), 'the summary says all seven steps are complete');

    await p.reload(); await p.waitForTimeout(500);
    T.ok(JSON.stringify(await p.locator('#model .ct-token').evaluateAll(b => b.map(x => x.dataset.token))) === JSON.stringify(order), 'the tray order is the same after a reload');
    T.ok((await p.locator('#ct-progress').textContent()) === '7 of 7 steps complete', 'progress survives a reload');
    await p.evaluate(() => { location.hash = 'investigate'; }); await p.waitForTimeout(200);
    T.ok(JSON.stringify(await shownOrder()) === JSON.stringify(order1), 'the shuffled choice order is the same after a reload');
    await p.evaluate(() => { location.hash = 'revise'; }); await p.waitForTimeout(200);
    T.ok((await p.locator('#bench-save-receipt').textContent()) === 'Saved to this browser', 'the header confirms the save');
    await p.getByRole('button', { name: 'Preview report' }).click(); await p.waitForTimeout(300);
    T.ok(await p.locator('#ct-revision-reason').inputValue() === 'I moved the nucleus after comparing the DNA stain and the model.', 'revision evidence survives reload');
    const rep = await p.locator('dialog[open]').textContent();
    T.ok(rep.includes('I moved the nucleus after comparing the DNA stain and the model.'), 'the report includes the student’s revision evidence');
    T.ok(/My order for the receptor protein/.test(rep) && /My observations/.test(rep) && /Rows of mitochondria packed between the fibers/.test(rep), 'the report includes the protein order and the microscope observations');
    await p.keyboard.press('Escape');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('aplab:openscied:b3-cell-tour:v1')));
    T.ok(saved.doneSteps?.length === 7, 'the save lists the seven done steps for the dashboard');
    T.ok(errs.length === 0, 'no page errors (' + errs.join('; ') + ')');
    await ctx.close();

    // Teacher preview: every step open, nothing saved, report off.
    {
      const tc = await T.ctxFor(browser, { width: 1366, height: 900, reduced: true }), tp = await tc.newPage();
      await stub(tp); await tp.goto(server.url + PAGE + '?preview=teacher#whatif'); await tp.waitForTimeout(400);
      T.ok(!(await tp.locator('#whatif').isHidden()) && /Teacher preview: all steps open, nothing saved/.test(await tp.locator('.ct-preview-banner').textContent()), 'teacher preview opens a later step directly and says it is a preview');
      await tp.locator('.ct-step-btn[data-step=revise]').click(); await tp.locator('#ct-signal-toggle').count();
      T.ok(!(await tp.locator('#revise').isHidden()) && await tp.locator('.ct-step-btn.is-locked').count() === 0, 'every step tab is open in teacher preview');
      await tp.locator('.ct-step-btn[data-step=phenomenon]').click(); await tp.locator('#ct-notices .ct-chip').first().click();
      T.ok(await tp.evaluate(() => Object.keys(localStorage).filter(k => k.includes('b3-cell-tour') && !k.startsWith('aplab:pref:')).length === 0), 'teacher preview saves nothing to this browser');
      T.ok(/Reports are off in teacher preview/.test(await tp.locator('#ct-report').textContent()) && await tp.getByRole('button', { name: 'Preview report' }).count() === 0, 'the report is off in teacher preview');
      const guide = fs.readFileSync(require('path').join(__dirname, '..', 'openscied-teacher-guide.html'), 'utf8');
      T.ok(guide.includes('href="openscied-b3-cell-tour.html?preview=teacher"'), 'the teacher guide links to the teacher preview');
      await tc.close();
    }

    // Layout and accessibility.
    for (const [width, dark] of [[375, true], [768, false], [1366, false], [1920, true]]) {
      const c = await T.ctxFor(browser, { width, height: 900, dark }), pg = await c.newPage();
      await stub(pg); await pg.goto(server.url + 'nonexistent-seed.html'); await pg.addScriptTag({ url: server.url + 'openscied-save-session.js' });
      await pg.evaluate(v => { const K = 'aplab:openscied:b3-cell-tour:v1'; OpenSciEdSaveSession.open(localStorage, 'b3-cell-tour', [K]).write(K, v); }, JSON.stringify(COMPLETE));
      await pg.goto(server.url + PAGE); await pg.waitForTimeout(400);
      let over = false, small = 0, squeezed = 0;
      for (const step of L.STEPS) {
        await pg.evaluate(s => { location.hash = s; }, step); await pg.waitForTimeout(250);
        over = over || await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        small += await pg.evaluate(() => [...document.querySelectorAll('#ct-main button, #ct-main select, #ct-main input')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 24 && e.type !== 'radio').length);
        squeezed += await pg.evaluate(() => [...document.querySelectorAll('.ct-q-opt input')].filter(e => e.offsetParent && Math.round(e.getBoundingClientRect().width) !== 20).length);
      }
      T.ok(!over, `no sideways scroll on any step at ${width} px ${dark ? 'dark' : 'light'}`);
      if (width >= 1366) T.ok(await pg.evaluate(() => { const ol = document.querySelector('.ct-steps ol'); return ol.scrollWidth <= ol.clientWidth + 1; }), `all seven step buttons fit at ${width} px`);
      if (width === 1366) {
        await pg.evaluate(() => { location.hash = 'whatif'; }); await pg.waitForTimeout(200);
        await pg.locator('#ct-wi-ribosome-0').check(); await pg.locator('#ct-whatif-run').click();
        await pg.waitForFunction(() => /Changes tested: 4 of 4/.test(document.getElementById('ct-whatif-count').textContent));
        T.ok(/Changes tested: 4 of 4/.test(await pg.locator('#ct-whatif-count').textContent()), 'the changes-tested count updates when the animated run finishes');
      }
      T.ok(small === 0, `all controls are at least 24 px tall at ${width} px`);
      T.ok(squeezed === 0, `every answer radio is full size at ${width} px, even beside a long answer`);
      if (AXE && (width === 375 || width === 1366)) {
        await pg.addScriptTag({ content: fs.readFileSync(AXE, 'utf8') });
        for (const step of ['phenomenon', 'model', 'investigate', 'explore', 'whatif', 'protein', 'revise']) {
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

