/* Data Dive, Evidence Folder: the exhibit intros are short, and Exhibits E and G have a drawn "how to read" strip.
   - The how-to-read paragraphs of the six exhibits that have one total at most 200 words (293 before), each in budget.
   - Exhibit E has two drawn items (early stage; persistent poverty) and Exhibit G has one (income as a share of the poverty line).
     Drawings are hidden from screen readers; the text beside each says the same.
   - Every fact the exhibits depend on is still stated: "longer bar means", the death-rate caveat, "darker blue means a higher rate",
     "early stage", "persistent poverty", "federal poverty level", and 100% / 200% / 400% of FPL.
   - The Notice & Wonder questions and the Case notes are unchanged.
   Run: NODE_PATH=$(npm root -g) node tests/t165-openscied-dive-exhibit-intros.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b3-cancer-rates.html'); await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const words = el => { const c = el.cloneNode(true); c.querySelectorAll('.cr-term-def, [hidden]').forEach(n => n.remove()); return (c.textContent.match(/\S+/g) || []).length; }, one = id => document.querySelector('#' + id + ' .cr-how');
      const ids = ['cr-lesson1-diagnoses', 'cr-lesson1-deaths', 'cr-lesson1-map', 'cr-income-diagnosis', 'cr-income-test-cost', 'cr-income-mammogram'];
      const strip = id => { const s = document.querySelector('#' + id + ' .cr-keystrip'); return s ? [...s.querySelectorAll('li')].map(li => ({ art: !!li.querySelector('svg[aria-hidden="true"]'), text: li.textContent.replace(/\s+/g, ' ').trim() })) : []; };
      return { how: ids.map(id => ({ id, w: words(one(id)), t: one(id).textContent.replace(/\s+/g, ' ') })), E: strip('cr-income-diagnosis'), G: strip('cr-income-mammogram'),
        q: ['cr-lesson1-diagnoses', 'cr-lesson1-deaths', 'cr-lesson1-map'].map(id => document.querySelector('#' + id + ' .cr-case-question').textContent.replace(/\s+/g, ' ')) };
    });
    const total = r.how.reduce((n, x) => n + x.w, 0), t = id => r.how.find(x => x.id === id).t;
    T.ok(total <= 200, `the six how-to-read paragraphs total at most 200 words (${total}; 293 before)`);
    T.ok(r.how.every(x => x.w <= 50), `no single intro is over 50 words (${r.how.map(x => x.w).join(', ')})`);
    T.ok(r.E.length === 2 && r.E.every(i => i.art) && /Early stage/.test(r.E[0].text) && /Persistent poverty/.test(r.E[1].text) && /poverty line/.test(r.E[1].text) && /30 years/.test(r.E[1].text), `Exhibit E has two drawn items for early stage and persistent poverty (${r.E.length})`);
    T.ok(r.G.length === 1 && r.G[0].art && /100% of FPL/.test(r.G[0].text) && /200%/.test(r.G[0].text) && /twice/.test(r.G[0].text) && /400%/.test(r.G[0].text) && /four times/.test(r.G[0].text), 'Exhibit G has a drawn item: 100%, 200% and 400% of the poverty line');
    T.ok(/longer bar means a higher diagnosis rate/i.test(t('cr-lesson1-diagnoses')) && /\(or women or men, as labeled\)/.test(t('cr-lesson1-diagnoses')), 'Exhibit A still says what a bar is and the population labels');
    T.ok(/do not show how many diagnosed people survived/.test(t('cr-lesson1-deaths')), 'Exhibit B keeps the death-rate caveat');
    T.ok(/Darker blue means a higher rate/.test(t('cr-lesson1-map')) && /neighboring states/.test(t('cr-lesson1-map')), 'Exhibit C still says what darker blue means');
    T.ok(/Early stage/.test(t('cr-income-diagnosis')) && /longer bar means more cancers/.test(t('cr-income-diagnosis')), 'Exhibit E still defines early stage and the bar');
    T.ok(/federal poverty level/.test(t('cr-income-mammogram')) && /longer bar means a larger share/.test(t('cr-income-mammogram')), 'Exhibit G still defines the federal poverty level and the bar');
    T.ok(/Which cancer has the highest new diagnosis rate/.test(r.q[0]) && /Does the same cancer lead both charts/.test(r.q[1]) && /Find two states in different rate groups/.test(r.q[2]), 'the Notice & Wonder questions are unchanged');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t165-openscied-dive-exhibit-intros');
})().catch(e => { console.error(e); process.exit(1); });
