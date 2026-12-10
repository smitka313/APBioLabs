/* Tissue Slides (Unit 3, Lesson 2 companion): both microscopes draw real photos, the student can switch tissue and slides,
   drag and zoom around a slide, tick observations, and everything survives a reload. Opened over http, since file:// can
   drop saved work in Chromium. Run: NODE_PATH=$(npm root -g) node tests/t177-openscied-tissue-slides.js */
const T = require('./_h');
(async () => {
  const srv = await T.serve(), b = await T.launch();
  try {
    const ctx = await T.ctxFor(b, { width: 1366, height: 800 });
    const requests = [];
    ctx.on('request', r => { const u = r.url(); if (!u.startsWith(srv.url) && !/gc\.zgo\.at|goatcounter/.test(u) && !u.startsWith('data:')) requests.push(u); });
    const p = await T.open(ctx, 'openscied-b3-tissue-slides.html', '', srv.url);
    const lit = side => p.evaluate(id => { const c = document.getElementById(id), x = c.getContext('2d'), d = x.getImageData(c.width * .35, c.height * .35, c.width * .3, c.height * .3).data; let sum = 0, sq = 0, n = 0; for (let i = 0; i < d.length; i += 16) { const v = d[i] + d[i + 1] + d[i + 2]; sum += v; sq += v * v; n++; } return Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)); }, 'ts-canvas-' + side);
    await p.locator('#ts-canvas-cancer').scrollIntoViewIfNeeded(); await p.waitForTimeout(2500);
    T.ok(!p.errors.length, 'no page errors: ' + p.errors.join('; '));
    T.ok(await p.evaluate(() => localStorage.getItem('aplab:openscied:b3-tissue-slides:v1') === null), 'opening the page writes no saved work');
    T.ok(await p.locator('.ts-tab').count() === 4, 'four tissue buttons');
    T.ok((await p.locator('#ts-vh-cancer').innerText()) === 'Lung cancer', 'cancer viewer is titled for the tissue');
    T.ok(await p.locator('#ts-chips-healthy .ts-chip').count() === 1 && await p.locator('#ts-chips-cancer .ts-chip').count() === 4, 'lung has 1 healthy and 4 cancer slides');
    T.ok(await lit('healthy') > 12 && await lit('cancer') > 12, 'both microscopes show a photo (not an empty lamp)');
    T.ok(await p.locator('.ts-cap a[href*="creativecommons.org"]').count() === 2 && await p.locator('.ts-cap a', { hasText: 'Wikimedia Commons' }).count() === 2, 'each visible slide shows a license and Commons credit');

    const before = await p.locator('#ts-cap-cancer strong').innerText();
    await p.locator('#ts-chips-cancer .ts-chip').nth(2).click(); await p.waitForTimeout(1500);
    const after = await p.locator('#ts-cap-cancer strong').innerText();
    T.ok(before !== after && /Small cell/.test(after), 'tapping a small picture switches the cancer slide: ' + after);
    T.ok(await p.locator('#ts-chips-cancer .ts-chip[aria-pressed=true]').count() === 1, 'one slide button is pressed');

    // Navigate around the slide: drag moves the view, zoom works.
    const pan0 = await p.evaluate(() => { const v = document.getElementById('ts-canvas-cancer').scopeView; return { x: v.pan.x, y: v.pan.y }; });
    const box = await p.locator('#ts-canvas-cancer').boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 - 120, box.y + box.height / 2 - 80, { steps: 8 }); await p.mouse.up();
    const pan1 = await p.evaluate(() => { const v = document.getElementById('ts-canvas-cancer').scopeView; return { x: v.pan.x, y: v.pan.y }; });
    T.ok(pan1.x !== pan0.x || pan1.y !== pan0.y, 'dragging moves around the slide');
    await p.locator('#ts-canvas-cancer').focus(); await p.keyboard.press('+'); await p.waitForTimeout(300);
    T.ok(await p.evaluate(() => document.getElementById('ts-canvas-cancer').scopeView.zoom) > 1, 'the + key zooms in');
    // Every slide in every tissue can be zoomed in far enough to see the cells.
    let tooFlat = [];
    for (const tab of ['Lung', 'Breast', 'Blood', 'Skin']) {
      await p.locator('.ts-tab', { hasText: tab }).click(); await p.waitForTimeout(400);
      for (const side of ['healthy', 'cancer']) {
        const n = await p.locator('#ts-chips-' + side + ' .ts-chip').count();
        for (let k = 0; k < n; k++) {
          await p.locator('#ts-chips-' + side + ' .ts-chip').nth(k).click(); await p.waitForTimeout(250);
          const z = await p.evaluate(s => document.getElementById('ts-canvas-' + s).scopeView.maxZoom, side);
          if (z < 2) tooFlat.push(tab + ' ' + side + ' ' + k);
        }
      }
    }
    T.ok(tooFlat.length === 0, 'every slide zooms in at least 2x' + (tooFlat.length ? ' (not: ' + tooFlat.join(', ') + ')' : ''));
    await p.locator('.ts-tab', { hasText: 'Lung' }).click(); await p.waitForTimeout(300);
    await p.locator('#ts-chips-cancer .ts-chip').filter({ hasText: /small/i }).first().click().catch(() => {}); await p.waitForTimeout(300);
    T.ok(await p.locator('#ts-canvas-cancer').getAttribute('aria-label').then(a => /Cancer lung slide: Small cell/.test(a)), 'canvas label names the slide');

    // Help for students: words to know, a zoom tip, and sentence starters that fill the answer and save.
    T.ok(/nucleus/i.test(await p.locator('#ts-words').innerText().catch(() => '')) || (await p.locator('#ts-words').count()) === 1, 'a Words to know box is on the page');
    await p.locator('#ts-words summary').click();
    T.ok(await p.locator('#ts-words .inner').isVisible() && /Malignant/.test(await p.locator('#ts-words').innerText()), 'Words to know opens and defines malignant');
    T.ok(/zoom in/i.test(await p.locator('#ts-tip').innerText()), 'a tip tells students to zoom in to see cells');
    T.ok(/zoom in to see cells/i.test(await p.locator('.ose-now').innerText()), 'the Now line tells students to zoom in');
    T.ok((await p.locator('#ts-starters .ts-starter').count()) === 3, 'three sentence starters');
    await p.locator('#ts-starters .ts-starter').first().click(); await p.waitForTimeout(200);
    T.ok(/the cancer cells were/.test(await p.locator('#ts-explain').inputValue()), 'a starter fills the answer box');
    await p.locator('#ts-starters .ts-starter').nth(1).click();
    T.ok((await p.locator('#ts-explain').inputValue()).split('alike because').length === 2 && /healthy cells were ___\. The cancer and healthy/.test(await p.locator('#ts-explain').inputValue()), 'a second starter is added after the first, not over it');
    await p.locator('#ts-explain').fill(''); await p.waitForTimeout(150);
    // Compare: nothing counts until a healthy slide, a cancer slide and a tick are all there.
    T.ok(/0 of 4 tissues compared/.test(await p.locator('#ts-progress').innerText()), 'starts at 0 of 4 compared');
    T.ok(await p.locator('#ts-reveal').isHidden(), 'the "what pathologists look for" note stays hidden before a tick');
    await p.locator('label[for=ts-ob-nuclei]').click();
    T.ok(/1 of 4 tissues compared/.test(await p.locator('#ts-progress').innerText()), 'one tick on lung counts it as compared');
    T.ok(await p.locator('#ts-reveal').isVisible(), 'the note appears after a tick');
    await p.locator('label[for=ts-ob-nuclei]').click();
    T.ok(/0 of 4 tissues compared/.test(await p.locator('#ts-progress').innerText()), 'unticking removes the credit');
    await p.locator('label[for=ts-ob-nuclei]').click();

    // Other tissues: switching changes the slides and titles, and a tick must not leak between tissues.
    await p.locator('.ts-tab', { hasText: 'Skin' }).click(); await p.waitForTimeout(1800);
    T.ok((await p.locator('#ts-vh-healthy').innerText()) === 'Healthy skin', 'skin tab retitles the healthy viewer');
    T.ok(await p.locator('#ts-chips-cancer .ts-chip').count() === 4, 'skin has 4 cancer slides');
    T.ok(await p.locator('#ts-ob-nuclei').isChecked() === false, 'a tick on lung does not show up on skin');
    T.ok(await lit('healthy') > 12 && await lit('cancer') > 12, 'skin photos draw');
    await p.locator('.ts-tab', { hasText: 'Blood' }).click(); await p.waitForTimeout(1800);
    T.ok(await p.locator('#ts-chips-cancer .ts-chip').count() === 2, 'blood has 2 cancer slides');

    // Writing and saving.
    await p.fill('#ts-explain', 'Cancer cells were more crowded.'); await p.waitForTimeout(400);
    await p.locator('.ts-tab', { hasText: 'Lung' }).click(); await p.waitForTimeout(800);
    await p.waitForFunction(() => /nuclei/.test(localStorage.getItem('aplab:openscied:b3-tissue-slides:v1') || '') && /Cancer cells were more/.test(localStorage.getItem('aplab:openscied:b3-tissue-slides:v1') || ''));
    await p.reload(); await p.waitForTimeout(2200);
    T.ok(await p.locator('#ts-explain').inputValue() === 'Cancer cells were more crowded.', 'the written answer survives a reload');
    T.ok(await p.locator('#ts-ob-nuclei').isChecked(), 'the lung tick survives a reload');
    T.ok((await p.locator('#ts-cap-cancer strong').innerText()) === 'Small cell lung carcinoma (needle sample)', 'the slide you were on comes back');
    const saved = JSON.parse(await p.evaluate(() => localStorage.getItem('aplab:openscied:b3-tissue-slides:v1')));
    T.ok(Array.isArray(saved.compared) && saved.compared.includes('lung'), 'the dashboard can read which tissues are compared');
    T.ok(await p.locator('#ts-report button').count() >= 1, 'report buttons are mounted');
    T.ok(!p.errors.length, 'no page errors after reload: ' + p.errors.join('; '));
    T.ok(!requests.length, 'nothing outside this site is requested (no student data or third-party photos): ' + requests.join(', '));

    // Unfinished starters are saved as drafts, even with all other work complete.
    const storageKey = 'aplab:openscied:b3-tissue-slides:v1';
    for (const name of ['Skin', 'Blood', 'Breast']) {
      await p.locator('.ts-tab', { hasText: name }).click();
      await p.locator('label[for=ts-ob-nuclei]').click();
    }
    const explanation = p.locator('#ts-explain');
    await p.locator('#ts-limit').fill('One photo cannot show how cells change over time.');
    await explanation.fill('');
    await p.locator('#ts-starters .ts-starter').first().click();
    const starter = await explanation.inputValue();
    await p.waitForFunction(key => {
      const raw = JSON.parse(localStorage.getItem(key) || '{}');
      return raw.compared?.length === 4 && raw.explain?.includes('___') && Boolean(raw.limit);
    }, storageKey);
    await p.reload();
    await explanation.waitFor();
    T.ok(await explanation.inputValue() === starter, 'unfinished starter survives reload');
    await p.getByRole('button', { name: 'Preview report', exact: true }).click();
    const report = p.locator('dialog.osr-dialog');
    T.ok(await report.isVisible() && /Fill in or remove the blanks in your explanation/.test(await report.innerText()),
      'report remains a draft and says how to finish the starter');
    await report.getByRole('button', { name: 'Close report' }).click();
    await explanation.fill('In lung, the cancer cells were crowded, but the healthy cells had more open space.');
    await p.getByRole('button', { name: 'Preview report', exact: true }).click();
    T.ok(await report.isVisible() && /The required work is recorded/.test(await report.innerText()),
      'filled starter produces a final report');
    await report.getByRole('button', { name: 'Close report' }).click();

    // Phone: no sideways scroll, microscopes fit.
    const m = await T.ctxFor(b, { width: 390, height: 844, dark: true }), q = await T.open(m, 'openscied-b3-tissue-slides.html', '', srv.url);
    await q.locator('#ts-canvas-cancer').scrollIntoViewIfNeeded(); await q.waitForTimeout(2200);
    T.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll at 390 px');
    const w = await q.locator('#ts-canvas-cancer').boundingBox();
    T.ok(w.width <= 390 && w.width > 250, 'microscope fits the phone: ' + Math.round(w.width) + ' px');
    T.ok((await q.locator('.ts-chip').first().boundingBox()).height >= 44, 'slide buttons are big enough to tap');
    await m.close(); await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t177 tissue slides');
})();
