/* Cell Cycle companion, Cell-cycle game step: shorter text, rules unchanged.
   - Before the round starts, everything above the Making Sense questions (directions, intro, model note, setup, phase guide) is at most 880 words (about 1,090 before).
   - Directions have 5 steps. The "In real cells" science is still there, in a closed section. Phase cards no longer repeat a long "Why".
   - Rules and printed wording are untouched: checkpoint thresholds, go-back-3 / go-back-5, "Must roll 1 to 5", "YOU SUCCESSFULLY DIVIDED", the cancer framing.
   Run: NODE_PATH=$(npm root -g) node tests/t167-openscied-cell-game-short.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b3-cell-cycle.html#cell-game'); await p.waitForTimeout(900);
    const r = await p.evaluate(() => {
      const words = el => { const c = el.cloneNode(true); c.querySelectorAll('[hidden],script,style,select,svg,canvas').forEach(n => n.remove());
        c.querySelectorAll('details:not([open])').forEach(d => [...d.children].forEach(k => { if (k.tagName !== 'SUMMARY') k.remove(); }));
        return (c.textContent.match(/\S+/g) || []).length; };
      const sec = document.getElementById('cell-game'), kids = [...sec.querySelector('.step-body').children].filter(k => k.id !== 'making-sense');
      const real = [...sec.querySelectorAll('details.disclose')].find(d => /In real cells/.test(d.querySelector('summary').textContent));
      return { top: kids.reduce((a, k) => a + words(k), 0), steps: sec.querySelectorAll('#cc-dir-cell-game ol > li').length,
        real: real ? { open: real.open, t: real.textContent } : null, why: sec.querySelectorAll('.phase-why').length, guide: sec.querySelector('#phase-guide').textContent.replace(/\s+/g, ' '), all: sec.textContent.replace(/\s+/g, ' ') };
    });
    T.ok(r.top <= 880, `the game step shows at most 880 words above the Making Sense questions (${r.top})`);
    T.ok(r.steps === 5, `directions have 5 steps (${r.steps})`);
    T.ok(r.real && !r.real.open && /G1\/S checkpoint/.test(r.real.t) && /spindle checkpoint/.test(r.real.t), 'the real-cell science is kept in a closed "In real cells" section');
    T.ok(r.why === 0, 'phase cards no longer carry a long Why paragraph');
    T.ok(/at least 3 nutrients, 3 proteins and 3 organelles/.test(r.guide) && /go back 3 spaces/.test(r.guide) && /go back 5 spaces/.test(r.guide) && /Must roll 1 to 5/.test(r.guide) && /YOU SUCCESSFULLY DIVIDED/.test(r.guide), 'checkpoint rules and card wording are unchanged');
    T.ok(/cancer is not inevitable, and no game result is a diagnosis/.test(r.all), 'the cancer framing is unchanged');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t167-openscied-cell-game-short');
})().catch(e => { console.error(e); process.exit(1); });
