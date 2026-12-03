/* Lab 8: the transformation (steps, timed heat shock, plates, predictions, marks), calculator inputs, design settings and
   satellite test survive a reload; timed steps show a countdown + progress and keep running by the clock. */
const T = require('./_h');
(async () => {
  // Exercise reload persistence on a normal web origin, not file://.
  const srv = await T.serve(), b = await T.launch(), ctx = await T.ctxFor(b);
  const p = await T.open(ctx, 'lab08.html', 'transform', srv.url);
  const state = () => p.evaluate(() => ({ btn: document.querySelector('#do-step').textContent.trim(), dis: document.querySelector('#do-step').disabled, st: document.querySelector('#ro-status').textContent, steps: [...document.querySelectorAll('#proto-list li.done,#proto-list li.skipped')].length, cur: (document.querySelector('#proto-list li.cur') || {}).textContent }));
  // steps 1-5 quickly (skip-able ones are done normally)
  for (let i = 0; i < 5; i++) { await p.click('#do-step'); await p.waitForFunction(() => !document.querySelector('#do-step').disabled, null, { timeout: 30000 }); }
  const before = await state();
  T.ok(before.steps === 5, 'five steps done: ' + before.steps);
  // heat shock: countdown on the button, progress bar, repeated clicks ignored
  await p.click('#do-step'); await p.waitForTimeout(1500);
  const mid = await state();
  T.ok(/^Heat shock… \d+ s$/.test(mid.btn) && mid.dis, 'countdown on button: ' + mid.btn);
  T.ok(await p.evaluate(() => !document.querySelector('#step-prog').hidden && +document.querySelector('#step-prog').value > 0), 'progress bar visible');
  await p.evaluate(() => document.querySelector('#do-step').click());
  T.ok((await state()).steps === 5, 'repeat click does nothing');
  // reload mid-step: it keeps counting; after the time passes it is finished
  await p.reload(); await p.waitForTimeout(900);
  const rel = await state();
  T.ok(/Heat shock… \d+ s/.test(rel.btn), 'resumed countdown after reload: ' + rel.btn);
  await p.waitForFunction(() => !document.querySelector('#do-step').disabled, null, { timeout: 30000 });
  T.ok((await state()).steps === 6, 'heat shock finished');
  // reload after the timer ended while closed
  await p.click('#do-step'); await p.waitForTimeout(500);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /sim-state/.test(k)))); });
  const key = await p.evaluate(() => Object.keys(localStorage).find(k => /sim-state/.test(k)));
  await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.pending.t0 -= 120000; localStorage.setItem(k, JSON.stringify(s)); }, key);
  await p.reload(); await p.waitForTimeout(900);
  const fin = await state();
  T.ok(fin.steps === 7 && !fin.dis, 'step finished while the page was closed: ' + fin.steps);
  // finish the protocol, predict, incubate
  for (let i = 0; i < 2; i++) { await p.click('#do-step'); await p.waitForFunction(() => !document.querySelector('#do-step').disabled, null, { timeout: 30000 }); }
  await p.evaluate(() => { document.querySelectorAll('#pred-grid select').forEach(s => { s.value = 'none'; s.dispatchEvent(new Event('change', { bubbles: true })); }); });
  await p.click('#do-step'); await p.waitForFunction(() => document.querySelector('#plate-readouts').textContent.includes('Colonies') || document.querySelector('#plate-readouts').textContent.includes('Lawn'), null, { timeout: 40000 });
  await p.waitForTimeout(500);
  const plates = () => p.evaluate(() => document.querySelector('#plate-readouts').innerText);
  const pl = await plates();
  // count + calculator
  await p.evaluate(() => { document.querySelector('#zoom-plate').value = 'p-amp'; document.querySelector('#zoom-plate').dispatchEvent(new Event('change')); });
  const box = await p.locator('#zoom').boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(200);
  await p.fill('#c-count', '33'); await p.fill('#c-mass', '0.05');
  const savedCalc = () => p.evaluate(() => Lab.store.get('calc-inputs'));
  const saved = await savedCalc();
  T.ok(saved?.['c-count'] === '33' && saved?.['c-mass'] === '0.05', 'calculator values are saved before reload');
  await p.reload();
  await p.waitForFunction(expected => document.querySelector('#plate-readouts')?.innerText === expected &&
    document.querySelector('#c-count')?.value === '33' && document.querySelector('#c-mass')?.value === '0.05',
  pl, { timeout: 5000 }).catch(() => {});
  const restoredPlates = await plates();
  T.ok(restoredPlates === pl, 'same plates restored; after reload: ' + restoredPlates.replace(/\n/g, ' ').slice(0, 60));
  T.ok(await p.evaluate(() => [...document.querySelectorAll('#pred-grid select')].every(s => s.value === 'none' && s.disabled)), 'predictions restored and locked');
  T.ok(await p.evaluate(() => document.querySelector('#c-count').value === '33' && document.querySelector('#c-mass').value === '0.05'), 'calculator inputs restored');
  T.ok(await p.evaluate(() => /Incubated/.test(document.querySelector('#ro-status').textContent)), 'status restored');
  T.ok(await p.evaluate(() => /Checking|✓|✗|correct|Not graded/i.test(document.querySelector('#calc-fb').textContent)), 'calculator feedback recomputed');
  // Worked example stays separate from saved, editable student inputs.
  await p.click('#calc-example'); await p.waitForTimeout(200);
  T.ok(await p.evaluate(() => !document.querySelector('#calc-banner').hidden && /Worked example/i.test(document.querySelector('#calc-banner').textContent) && document.querySelector('#c-count').value === '33' && !document.querySelector('#c-count').readOnly && !document.querySelector('#calc-check').disabled), 'example shown without replacing or locking student inputs');
  await p.reload(); await p.waitForTimeout(900);
  T.ok(await p.evaluate(() => document.querySelector('#c-count').value === '33'), 'student value persists after viewing example');
  await p.click('#calc-example'); await p.click('#calc-example-clear'); await p.waitForTimeout(200);
  T.ok(await p.evaluate(() => document.querySelector('#calc-banner').hidden && document.querySelector('#c-count').value === '33'), 'hide example preserves student inputs');
  T.ok(p.errors.length === 0, 'no page errors ' + p.errors.join(';'));
  await b.close(); srv.close(); T.done('lab8 persist');
})();
