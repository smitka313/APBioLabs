/* Cell Cycle companion, Overview and Get ready: short text plus three drawn roadmap cards.
   - Overview shows at most 230 visible words (352 before; closed details, hidden parts and drawings not counted); Get ready at most 160 (176 before).
   - Three roadmap cards (game, model, explain) each have a hidden-from-readers drawing and a short sentence.
   - Still there: the cancer note wording, the Short route steps (Q1, Q2, Q4a), the four G1/S/G2/M stages and the quick check.
   Run: NODE_PATH=$(npm root -g) node tests/t166-openscied-cell-cycle-overview.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b3-cell-cycle.html'); await p.waitForTimeout(900);
    const r = await p.evaluate(() => {
      const words = el => { const c = el.cloneNode(true); c.querySelectorAll('[hidden],script,style,select,svg,canvas').forEach(n => n.remove());
        c.querySelectorAll('details:not([open])').forEach(d => [...d.children].forEach(k => { if (k.tagName !== 'SUMMARY') k.remove(); }));
        return (c.textContent.match(/\S+/g) || []).length; };
      const cards = [...document.querySelectorAll('#overview .cc-roadmap > li')];
      return { ov: words(document.getElementById('overview')), bg: words(document.getElementById('background')),
        cards: cards.map(l => ({ svg: !!l.querySelector('svg[aria-hidden="true"]'), w: (l.textContent.match(/\S+/g) || []).length })),
        ov_text: document.getElementById('overview').textContent, bg_text: document.getElementById('background').textContent,
        stages: document.querySelectorAll('#background .cycle-stage').length, quick: document.querySelectorAll('#background input[name="quick-check"]').length };
    });
    T.ok(r.ov <= 230, `Overview shows at most 230 words (${r.ov}; 352 before)`);
    T.ok(r.bg <= 160, `Get ready shows at most 160 words (${r.bg}; 176 before)`);
    T.ok(r.cards.length === 3 && r.cards.every(c => c.svg && c.w <= 20), `three roadmap cards, each with a drawing and 20 words or fewer (${r.cards.map(c => c.w)})`);
    T.ok(/Play the Cell Game/.test(r.ov_text) && /Run the growth model/.test(r.ov_text) && /Explain what changed/.test(r.ov_text), 'the cards name the game, the growth model and the explanation');
    T.ok(/does not predict anyone.s personal cancer risk\. Cancer is not inevitable, and one DNA change alone does not mean a person will develop cancer/.test(r.ov_text), 'the cancer note is unchanged');
    T.ok(/Q1, Q2, Q4a and one limitation/.test(r.ov_text), 'the Short route still lists Q1, Q2, Q4a and one limitation');
    T.ok(r.stages === 4 && r.quick === 3 && /Checkpoints/.test(r.bg_text) && /p53/.test(r.bg_text), 'Get ready keeps the four stages, the quick check, checkpoints and p53');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t166-openscied-cell-cycle-overview');
})().catch(e => { console.error(e); process.exit(1); });
