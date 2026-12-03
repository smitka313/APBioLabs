/* Burning Fuels (openscied-b2-burn-lab.html): pictures carry the message in Start here and Predict.
   - Start here: each of the three "plan" cards has a drawing; the dye explainer has a blue-to-yellow scale labelled at both ends (words, not color alone).
   - Predict: each fuel card shows its handful size as a chip, in the same grams the model uses, with a bar scaled to the biggest handful.
   - The drawings are decorative (hidden from screen readers) because the text beside them says the same thing.
   - Start here and Predict stay short: at most 150 (Start here) and 175 (Predict, which has five sentence rows) words of visible text; Predict was 190 before the pictures (closed directions, teacher notes and dropdown options left out).
   Run: NODE_PATH=$(npm root -g) node tests/t162-openscied-burn-visuals.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    for (const [w, h] of [[390, 844], [1366, 700]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(srv.url + 'openscied-b2-burn-lab.html#overview'); await p.waitForTimeout(600);
      const o = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('#overview .burn-overview-roadmap > li')];
        const scale = document.querySelector('#overview .btb-scale');
        return { cards: cards.map(c => !!c.querySelector('svg.rm-art[aria-hidden="true"]') && c.getBoundingClientRect().width > 0),
          scale: scale ? scale.textContent.replace(/\s+/g, ' ').trim() : '', scaleBar: !!scale?.querySelector('i') && scale.querySelector('i').getBoundingClientRect().width > 30 };
      });
      T.ok(o.cards.length === 3 && o.cards.every(Boolean), `${w}: each of the three plan cards has a hidden-from-readers drawing (${JSON.stringify(o.cards)})`);
      T.ok(/Blue/.test(o.scale) && /Yellow/.test(o.scale) && o.scaleBar, `${w}: the BTB scale shows a bar and names both ends (“${o.scale}”)`);
      const f = await p.evaluate(() => { const words = id => { const c = document.getElementById(id).cloneNode(true); c.querySelectorAll('details, .pager, script, style, svg, select').forEach(n => n.remove()); return (c.textContent.match(/\S+/g) || []).length; };
        return { overview: words('overview'), fuels: words('fuels') }; });
      T.ok(f.overview <= 150, `${w}: Start here has at most 150 visible words (${f.overview})`);
      await p.goto(srv.url + 'openscied-b2-burn-lab.html#fuels'); await p.waitForTimeout(600);
      const cards = await p.evaluate(() => [...document.querySelectorAll('#fuels .fuel-card')].map(c => ({ name: c.querySelector('h3').textContent, chip: (c.querySelector('.mass-chip strong') || {}).textContent || '', pct: parseFloat(((c.querySelector('.mass-bar i') || {}).style || {}).width) || 0 })));
      const want = [['Dried grass', 4], ['Dried leaves', 4], ['Wood chips', 10], ['Charcoal', 10], ['Peat', 30]];
      T.ok(cards.length === 5 && want.every(([n, g], i) => cards[i].name === n && cards[i].chip === 'about ' + g + ' g' && Math.abs(cards[i].pct - g / 30 * 100) < 1), `${w}: fuel cards show the handful size and a bar in proportion (${JSON.stringify(cards.map(c => c.chip + ' ' + Math.round(c.pct) + '%'))})`);
      T.ok(f.fuels <= 175, `${w}: Predict has at most 175 visible words (${f.fuels})`);
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  T.done('t162-openscied-burn-visuals');
})().catch(e => { console.error(e); process.exit(1); });
