/* Data Dive, Explore tab: the "New to reading charts?" worked example is four short cards with small drawings.
   - Four cards, each with a drawing hidden from screen readers (the text beside it says the same), numbered 1 to 4.
   - The cards keep the real numbers from the data and the "Show on chart" buttons.
   - It stays open by default and stays short: at most 150 words (it was about 230 as four paragraphs).
   - On wide screens the cards sit side by side (two or more in a row); on a phone they stack with no sideways scrolling.
   Run: NODE_PATH=$(npm root -g) node tests/t164-openscied-dive-worked-cards.js */
const T = require('./_h');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    for (const [w, h] of [[390, 844], [1366, 800]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(srv.url + 'openscied-b3-cancer-rates.html'); await p.waitForTimeout(800);
      await p.evaluate(() => { const b = document.querySelector('button[data-step="explore"]'); b.disabled = false; b.click(); }); await p.waitForTimeout(800);
      const r = await p.evaluate(() => {
        const box = document.getElementById('cr-worked'), lis = [...box.querySelectorAll('#cr-worked-steps > li')];
        const tops = lis.map(l => Math.round(l.getBoundingClientRect().top));
        return { open: box.open, n: lis.length, art: lis.map(l => { const a = l.querySelector('.cr-wk-art'); return !!a && a.getAttribute('aria-hidden') === 'true' && !!a.querySelector('svg') && a.getBoundingClientRect().width > 30; }),
          btn: lis.every(l => /Show on chart/.test(l.querySelector('button').textContent)), words: (box.textContent.match(/\S+/g) || []).length, sideBySide: tops.filter(t => t === tops[0]).length,
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth, text: lis.map(l => l.textContent.replace(/\s+/g, ' ').trim()).join(' | ') };
      });
      T.ok(r.open && r.n === 4 && r.art.every(Boolean) && r.btn, `${w}: four cards, each with a drawing (hidden from readers) and a Show on chart button; open by default`);
      T.ok(/133\.8/.test(r.text) && /13\.6/.test(r.text) && /49\.1/.test(r.text) && /29\.9/.test(r.text) && /18\.7/.test(r.text), `${w}: the cards keep the real numbers from the data`);
      T.ok(r.words <= 150, `${w}: the worked example is at most 150 words (${r.words})`);
      T.ok(w >= 1000 ? r.sideBySide >= 2 : r.sideBySide === 1, `${w}: layout fits the screen (${r.sideBySide} card(s) in the first row)`);
      T.ok(r.over <= 0, `${w}: no sideways scrolling (${r.over}px)`);
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  T.done('t164-openscied-dive-worked-cards');
})().catch(e => { console.error(e); process.exit(1); });
