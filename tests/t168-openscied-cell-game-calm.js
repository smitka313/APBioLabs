/* Cell Cycle game, play screen: calmer while a round is running.
   - While playing, the three phase cards that are not the cell's current phase start hidden. "Show all four phases" opens them (aria-expanded, keyboard).
   - The two status pills never repeat each other (on START both used to say "Start").
   - The "what to do now" line (#turn-instruction) is large and always shows an instruction.
   - The play screen shows fewer words than with all four phases open.
   - The checkpoint rules are still in the page text for every phase (hidden, not deleted).
   Run: NODE_PATH=$(npm root -g) node tests/t168-openscied-cell-game-calm.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b3-cell-cycle.html#cell-game'); await p.waitForTimeout(900);
    await p.locator('#start-round1').click(); await p.waitForTimeout(600);
    const words = () => p.evaluate(() => { const g = document.getElementById('game-panel'), c = g.cloneNode(true);
      c.querySelectorAll('canvas,svg,script,style,select').forEach(n => n.remove());
      [...c.querySelectorAll('*')].forEach(n => { const o = document.getElementById(n.id); });
      const vis = [...g.querySelectorAll('.board-legend,.board-route-note,.phase-card > p,#phase-guide-toggle')].filter(e => e.offsetParent !== null).length;
      const w = [...g.querySelectorAll('p,span,strong,small,li,h3,button,label,legend,summary')].filter(e => e.offsetParent !== null && !e.querySelector('p,span,li,strong,button')).reduce((a, e) => a + (e.textContent.match(/\S+/g) || []).length, 0);
      return { w, vis }; });
    const calm = await words();
    const cardsShown = await p.evaluate(() => [...document.querySelectorAll('.phase-card')].map(c => c.querySelector('.phase-check').offsetParent !== null));
    const pills = await p.evaluate(() => [...document.querySelectorAll('.game-status-pills .pill')].filter(e => e.offsetParent !== null).map(e => e.textContent.trim()));
    T.ok(new Set(pills.map(x => x.toLowerCase())).size === pills.length, `the status pills do not repeat each other (${pills.join(' | ')})`);
    T.ok(cardsShown.filter(Boolean).length === 1 && cardsShown[0], `only the current phase card (G1) shows its rules (${cardsShown})`);
    const ins = await p.locator('#turn-instruction').textContent();
    T.ok(ins.trim().length > 10 && await p.locator('#turn-instruction').evaluate(e => parseFloat(getComputedStyle(e).fontSize) >= 16 && +getComputedStyle(e).fontWeight >= 600), `the "what to do now" line is large and bold ("${ins.trim()}")`);
    const pb = p.locator('#phase-guide-toggle'); await pb.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    const all = await p.evaluate(() => [...document.querySelectorAll('.phase-card')].map(c => c.querySelector('.phase-check').offsetParent !== null));
    T.ok(all.every(Boolean) && await pb.getAttribute('aria-expanded') === 'true', 'Show all four phases shows every card');
    const full = await words();
    T.ok(full.w - calm.w >= 40, `the calm screen shows at least 40 fewer words than with all phases shown (${calm.w} vs ${full.w})`);
    const text = await p.locator('#phase-guide').evaluate(e => e.textContent.replace(/\s+/g, ' '));
    T.ok(/at least 3 nutrients/.test(text) && /at least 4 DNA/.test(text) && /Must roll 1 to 5/.test(text) && /YOU SUCCESSFULLY DIVIDED/.test(text), 'every phase keeps its checkpoint rules');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t168-openscied-cell-game-calm');
})().catch(e => { console.error(e); process.exit(1); });
