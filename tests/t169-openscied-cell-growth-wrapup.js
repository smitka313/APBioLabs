/* Cell Cycle companion, Growth model and Wrap up: shorter text, the long answer list folded.
   - Growth model shows at most 440 visible words (509 before); Wrap up at most 400 (590 before). Closed details, hidden parts and drawings are not counted.
   - Growth directions have 4 steps and Wrap up directions 3.
   - The report summary keeps its checks and recorded sets in view, and the written answers sit in one closed "Show all my answers" section.
     It opens by itself when the student prints, and stays open if the student opened it.
   - Kept: "more starting cells or more time usually lead to more divisions", the privacy sentence, the source and licence block.
   Run: NODE_PATH=$(npm root -g) node tests/t169-openscied-cell-growth-wrapup.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
    await p.goto(srv.url + 'openscied-b3-cell-cycle.html#submit'); await p.waitForTimeout(1000);
    const r = await p.evaluate(() => {
      const words = el => { const c = el.cloneNode(true); c.querySelectorAll('[hidden],script,style,select,svg,canvas').forEach(n => n.remove());
        c.querySelectorAll('details:not([open])').forEach(d => [...d.children].forEach(k => { if (k.tagName !== 'SUMMARY') k.remove(); }));
        return (c.textContent.match(/\S+/g) || []).length; };
      const rep = document.getElementById('investigation-report'), all = rep.querySelector('details.report-all');
      return { gm: words(document.getElementById('growth-model')), su: words(document.getElementById('submit')),
        gs: document.querySelectorAll('#cc-dir-growth-model ol > li').length, ss: document.querySelectorAll('#cc-dir-submit ol > li').length,
        checks: rep.querySelectorAll('.report-checks li').length, all: !!all, open: all && all.open, inside: all ? all.querySelectorAll('.report-answer').length : 0, outside: rep.querySelectorAll('.report-answer').length - (all ? all.querySelectorAll('.report-answer').length : 0),
        txt: document.getElementById('growth-model').textContent, sub: document.getElementById('submit').textContent.replace(/\s+/g, ' ') };
    });
    T.ok(r.gm <= 440, `Growth model shows at most 440 words (${r.gm}; 509 before)`);
    T.ok(r.su <= 400, `Wrap up shows at most 400 words (${r.su}; 590 before)`);
    T.ok(r.gs === 4 && r.ss === 3, `directions: Growth ${r.gs} steps, Wrap up ${r.ss} steps`);
    T.ok(r.checks === 5 && r.all && !r.open && r.inside >= 10 && r.outside === 0, `the summary keeps ${r.checks} checks in view and ${r.inside} written answers sit in one closed section`);
    await p.locator('#investigation-report details.report-all summary').click();
    T.ok(await p.locator('#investigation-report details.report-all').evaluate(e => e.open), 'the answers section opens with a click');
    await p.locator('#growth-model-skip, body').first().press('Tab').catch(() => {});
    await p.evaluate(() => document.getElementById('print-work').scrollIntoView());
    const kept = await p.evaluate(() => { window.print = () => { window.__printed = document.querySelector('#investigation-report details.report-all').open; }; document.querySelector('#investigation-report details.report-all').open = false; document.getElementById('print-work').click(); return window.__printed; });
    T.ok(kept === true, 'printing opens the answers section so they are on paper');
    T.ok(/more starting cells or more time usually lead to more divisions/.test(r.txt) && /Nothing you type, including your name and answers, is sent anywhere\. Use/.test(r.sub) && /CC BY-NC 4\.0/.test(r.sub) && /Not affiliated with, endorsed by, or sponsored by OpenSciEd/.test(r.sub), 'the model sentence, the privacy sentence and the OpenSciEd attribution are kept');
    await ctx.close();
  } finally { await b.close(); srv.close(); }
  T.done('t169-openscied-cell-growth-wrapup');
})().catch(e => { console.error(e); process.exit(1); });
