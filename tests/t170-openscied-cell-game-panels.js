/* Cell Cycle game: the panels under the board say each thing once.
   - After a plain four-dice roll, the roll is told once (event panel); the same sentence above it is kept for screen readers but not shown.
   - The checkpoint panel gives the pass requirement; the long go-back list lives on the phase card and the turn-over card.
   - The scorecard note is one short line; the "Think about a checkpoint" question is shorter.
   - Visible words in the scorecard, checkpoint, roll and question panels after one roll: at most 190 (241 before; the scorecard numbers count too).
   Run: NODE_PATH=$(npm root -g) node tests/t170-openscied-cell-game-panels.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b3-cell-cycle.html#cell-game'); await p.waitForTimeout(900);
    await p.locator('#start-round1').click(); await p.waitForTimeout(500);
    await p.locator('#roll-dice').click(); await p.waitForTimeout(2800);
    const r = await p.evaluate(() => {
      const visible = e => { const cs = getComputedStyle(e), b = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 2 && b.height > 2; };
      const leafWords = root => [...root.querySelectorAll('*')].filter(e => visible(e) && ![...e.children].some(k => visible(k) && k.textContent.trim())).reduce((a, e) => a + ((e.textContent.match(/\S+/g) || []).length), 0);
      const panels = ['.dice-station', '.scorecard', '#turn-event', '.mechanism-check'].map(s => document.querySelector(s));
      const dr = document.getElementById('dice-result'), ev = document.getElementById('event-copy');
      return { words: panels.reduce((a, e) => a + leafWords(e), 0), echoVisible: visible(dr), echoText: dr.textContent, evVisible: visible(ev), evText: ev.textContent,
        sub: document.getElementById('checkpoint-subtitle').textContent, note: document.querySelector('.scorecard > p.small').textContent, q: document.querySelector('.mechanism-check > p').textContent,
        phase: document.getElementById('phase-guide').textContent.replace(/\s+/g, ' ') };
    });
    T.ok(r.words <= 190, `scorecard, checkpoint, roll and question panels show at most 190 words after a roll (${r.words}; 241 before)`);
    T.ok(!r.echoVisible && r.echoText.length > 20 && r.evVisible && r.evText.length > 10, 'a plain roll is shown once: the echo is hidden from view but still in the page, the event panel shows it');
    T.ok(/^Pass with at least 3 nutrients, 3 proteins and 3 organelles/.test(r.sub) && r.sub.split(/\s+/).length <= 22, `the checkpoint panel gives the requirement in one short sentence ("${r.sub}")`);
    T.ok(/A 2 in any category: go back 3 spaces/.test(r.phase) && /A 1: go back 5 spaces/.test(r.phase), 'the go-back rules are still on the phase card');
    T.ok(r.note.split(/\s+/).length <= 16 && /✓/.test(r.note) && /DNA/.test(r.note), `the scorecard note is one short line ("${r.note}")`);
    T.ok(/If p53 is not working/.test(r.q) && /Why does that matter/.test(r.q), 'the Think about a checkpoint question keeps its point');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t170-openscied-cell-game-panels');
})().catch(e => { console.error(e); process.exit(1); });
