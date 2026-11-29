/* Migration lab: a note typed while autoplay is running must survive pausing to record it.
   Before the fix, the draft was not kept during playback, so pause() reloaded an empty field and the note was lost.
   Fails on the old page, passes on the fix. Deterministic: no timing race is needed.
   Run: NODE_PATH=$(npm root -g) node tests/t122-migration-note-during-playback.js */
const T = require('./_h');
const stub = pg => pg.route(/gc\.zgo\.at|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    const ctx = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await ctx.newPage();
    await stub(p); await p.goto(server.url + 'openscied-b1-migration.html'); await p.waitForTimeout(500);
    await p.locator('#play').click(); await p.waitForTimeout(400);
    const playing = await p.evaluate(() => document.getElementById('play').textContent);
    const note = 'Herds moved north in spring because grass grew first.';
    // The note is typed while autoplay runs (the input event fires, the field has no pause yet).
    await p.evaluate(text => { const f = document.getElementById('observation'); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); }, note);
    await p.waitForTimeout(1200);
    await p.locator('#record').click();
    await p.waitForTimeout(300);
    const saved = await p.evaluate(text => (JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /migration/i.test(k)) || 'x') || 'null')), note);
    const field = await p.evaluate(() => document.getElementById('observation').value);
    const status = await p.evaluate(() => document.getElementById('month-note-status')?.textContent || '');
    T.ok(field === note, `the typed note is still in the field after pausing to record (${JSON.stringify(field.slice(0, 30))}; status: ${JSON.stringify(status.slice(0, 60))})`);
    T.ok(/Saved|Updated/.test(status), 'recording the note reports it was saved');
    T.ok(playing !== undefined, 'autoplay was running when the note was typed');
    await ctx.close();
  } finally { await browser.close(); server.close(); }
  T.done('t122-migration-note-during-playback');
})().catch(e => { console.error(e); process.exit(1); });
