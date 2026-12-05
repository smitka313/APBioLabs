/* Migration, "What does the evidence show?": the long cautions about the 18 field cards sit in one closed
   "More about what these cards cannot show" section, so the screen opens with the short version.
   Nothing is removed: every caution is still in the section, and each card still says its sample size is not reported.
   Run: NODE_PATH=$(npm root -g) node tests/t175-openscied-migration-evidence-intro.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b1-migration.html'); await p.waitForTimeout(900);
    await p.evaluate(() => { location.hash = 'evidence'; }); await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const intro = document.querySelector('.mx-evidence-intro'), d = intro.querySelector('details.mx-limits');
      return { has: !!d, open: d && d.open, sum: d && d.querySelector('summary').textContent, shown: (intro.querySelector('div').innerText.match(/\S+/g) || []).length,
        text: d ? d.textContent.replace(/\s+/g, ' ') : '', first: /monthly group averages for sampled male wildebeest/.test(intro.querySelector('div > p').textContent) && /cannot tell you what fraction of the whole herd/.test(intro.querySelector('div > p').textContent),
        sample: [...document.querySelectorAll('#card-groups .mx-card')].every(c => /Sample size: not reported for this group\./.test(c.textContent)), cards: document.querySelectorAll('#card-groups .mx-card').length };
    });
    T.ok(r.has && !r.open && r.sum === 'More about what these cards cannot show', 'the cautions are in a closed "More about what these cards cannot show" section');
    T.ok(r.first, 'the first paragraph (group averages, not individuals; cannot give herd fractions) stays visible');
    T.ok(/source’s nutritional category/.test(r.text) && /Month and location are linked/.test(r.text) && /Sample size means how many animals were sampled/.test(r.text) && /126 carcasses/.test(r.text), 'every other caution is still in the section');
    T.ok(r.shown <= 120, 'the intro shows ' + r.shown + ' words by default (limit 120; it was 213)');
    T.ok(r.cards === 18 && r.sample, 'all 18 cards still say their sample size is not reported');
  } finally { await b.close(); srv.close && srv.close(); }
  T.done('t175-openscied-migration-evidence-intro');
})();
