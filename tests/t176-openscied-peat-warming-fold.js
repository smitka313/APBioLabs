/* Peat Bog, Global warming: the two explanation paragraphs ("Why CO₂ traps heat", "Why it matters for peat") sit in one closed section
   under the graphs; the text is unchanged and the screen opens with the sliders, bars and graphs.
   Run: NODE_PATH=$(npm root -g) node tests/t176-openscied-peat-warming-fold.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b2-peat-bog-lab.html#warming'); await p.waitForTimeout(900);
    const r = await p.evaluate(() => {
      const d = document.querySelector('#warming details.warming-why'), sec = document.getElementById('warming');
      const words = [...sec.querySelectorAll('p,li,h3,span.hint')].filter(e => !e.closest('.scene-host,.ose-directions,details:not([open]),[hidden],svg') && e.getClientRects().length).reduce((n, e) => n + (e.innerText.match(/\S+/g) || []).length, 0);
      return { has: !!d, open: d && d.open, sum: d && d.querySelector('summary').textContent, text: d ? d.textContent.replace(/\s+/g, ' ') : '', words };
    });
    T.ok(r.has && !r.open && /^Why CO₂ traps heat, and why it matters for peat$/.test(r.sum), 'the explanations are in a closed "Why CO₂ traps heat, and why it matters for peat" section');
    T.ok(/Sunlight passes through the air and warms the ground\. The ground gives off heat as infrared energy\. CO₂ molecules absorb that heat and send some of it back down, like a blanket\./.test(r.text) && /this model tracks CO₂, not methane/.test(r.text), 'both explanations keep their full text');
    T.ok(r.words <= 330, 'the Global warming screen shows ' + r.words + ' words by default (limit 330)');
  } finally { await b.close(); srv.close && srv.close(); }
  T.done('t176-openscied-peat-warming-fold');
})();
