/* DNA copying, p53 and gene expression: "less text, more visuals".
   - All nine steps show one "Now:" goal line, with the numbered steps in a closed "Show all N steps" box (N matches the real list).
   - In Wrap up the long list of written answers is in one closed "Show all my answers" section; the data and checks stay in view.
     Typed answers are still in the report; the section keeps its state on re-render and opens before printing.
   Run: NODE_PATH=$(npm root -g) node tests/t172-openscied-dna-less-text.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b3-dna-p53.html'); await p.waitForFunction(() => window.B3DnaP53 && document.querySelector('.step.is-current'));
    const r = await p.evaluate(() => [...document.querySelectorAll('details.ose-directions')].map(d => {
      const now = d.previousElementSibling, n = d.querySelectorAll('ol > li').length;
      return { id: d.id, closed: !d.open, now: now && now.classList.contains('ose-now') ? now.textContent : '', words: now ? (now.textContent.match(/\S+/g) || []).length : 99, show: (d.querySelector('.ose-show') || {}).textContent, n };
    }));
    T.ok(r.length === 9, 'nine direction boxes (' + r.length + ')');
    T.ok(r.every(x => x.closed && /^Now: \S/.test(x.now) && x.words <= 16 && x.show === 'Show all ' + x.n + ' steps'), 'every step has a short Now line and a closed "Show all N steps" box: ' + JSON.stringify(r.filter(x => !(x.closed && /^Now: \S/.test(x.now) && x.words <= 16 && x.show === 'Show all ' + x.n + ' steps')).map(x => x.id)));
    await p.evaluate(() => { location.hash = 'wrapup'; });
    await p.waitForFunction(() => document.querySelector('#wrapup.is-current'));
    const w = await p.evaluate(() => {
      const rep = document.getElementById('investigation-report'), d = rep.querySelector('details.report-all');
      const vis = rep.innerText;
      return { has: !!d, open: d && d.open, sum: d && d.querySelector('summary').textContent, h4Outside: [...rep.querySelectorAll('h4')].filter(h => !h.closest('details.report-all')).length, visWords: (vis.match(/\S+/g) || []).length, answers: d ? d.querySelectorAll('.report-answer').length : 0 };
    });
    T.ok(w.has && !w.open && w.sum === 'Show all my answers', 'the report has a closed "Show all my answers" section');
    T.ok(w.h4Outside === 0 && w.answers >= 10, 'every written answer is inside it (' + w.answers + '), none outside');
    await p.locator('#exit-q7').fill('My partner helped me.'); await p.waitForTimeout(500);
    await p.evaluate(() => { document.querySelector('#investigation-report details.report-all').open = true; });
    await p.locator('#exit-q7').fill('My partner helped me more.'); await p.waitForTimeout(600);
    T.ok(await p.evaluate(() => document.querySelector('#investigation-report details.report-all').open), 'the section stays open when the report re-renders');
    await p.evaluate(() => { window.print = () => { window.__printed = document.querySelector('#investigation-report details.report-all').open; }; document.querySelector('#investigation-report details.report-all').open = false; });
    await p.evaluate(() => document.getElementById('print-work').click());
    T.ok(await p.evaluate(() => window.__printed === true), 'the section opens before printing');
  } finally { await b.close(); srv.close && srv.close(); }
  T.done('t172-openscied-dna-less-text');
})();
