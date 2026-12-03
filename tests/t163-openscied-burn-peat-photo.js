/* Burning Fuels, step 2 "Notice peat": a real photograph of peat beside the Background card.
   - The photo loads, has alt text and width/height (no layout shift), and lazy-loads.
   - Its credit meets CC BY 2.0: the author, a link to the license, the Commons source page, and "Resized".
   - IMAGE-SOURCES.md records the file, the author and the license.
   - Both image sizes are small (80 KB and 150 KB at most) and no sideways scrolling at 390 or 1366 px.
   Run: NODE_PATH=$(npm root -g) node tests/t163-openscied-burn-peat-photo.js */
const fs = require('fs'), path = require('path');
const T = require('./_h');
const root = path.join(__dirname, '..');
const kb = f => fs.existsSync(path.join(root, f)) ? fs.statSync(path.join(root, f)).size / 1024 : Infinity;
T.ok(kb('assets/openscied-b2-peat-block-480.webp') <= 80 && kb('assets/openscied-b2-peat-block-800.webp') <= 150, `photo files are small (${Math.round(kb('assets/openscied-b2-peat-block-480.webp'))} and ${Math.round(kb('assets/openscied-b2-peat-block-800.webp'))} KB)`);
const src = fs.existsSync(path.join(root, 'IMAGE-SOURCES.md')) ? fs.readFileSync(path.join(root, 'IMAGE-SOURCES.md'), 'utf8') : '';
T.ok(/openscied-b2-peat-block-800\.webp/.test(src) && /David Stanley/.test(src) && /CC BY 2\.0/.test(src), 'IMAGE-SOURCES.md records the peat photo, its author and its license');
(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    for (const [w, h] of [[390, 844], [1366, 800]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(srv.url + 'openscied-b2-burn-lab.html#ideas'); await p.waitForTimeout(500);
      const img = p.locator('#ideas .peat-photo img');
      T.ok(await img.count() === 1, `${w}: Notice peat has one photo`);
      if (!await img.count()) { await ctx.close(); continue; }
      await img.scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
      const r = await p.evaluate(() => {
        const i = document.querySelector('#ideas .peat-photo img'), c = document.querySelector('#ideas .peat-photo figcaption');
        const a = [...c.querySelectorAll('a')].map(x => x.getAttribute('href'));
        return { loaded: i.complete && i.naturalWidth > 0, alt: i.alt, wh: i.getAttribute('width') + 'x' + i.getAttribute('height'), lazy: i.loading, box: i.getBoundingClientRect().width,
          caption: c.textContent.replace(/\s+/g, ' '), links: a, over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      T.ok(r.loaded && r.alt.length > 30 && /peat/i.test(r.alt) && r.wh === '800x600' && r.lazy === 'lazy', `${w}: the photo loads, has real alt text, fixed size and lazy loading (${r.wh}, ${r.alt.slice(0, 40)}…)`);
      T.ok(/David Stanley/.test(r.caption) && /CC BY 2\.0/.test(r.caption) && /Resized/.test(r.caption) && r.links.some(l => /creativecommons\.org\/licenses\/by\/2\.0/.test(l)) && r.links.some(l => /commons\.wikimedia\.org\/wiki\/File:Peat/.test(l)), `${w}: the caption credits the author, links the license and the source, and says it was resized`);
      T.ok(r.over <= 0, `${w}: no sideways scrolling (${r.over}px)`);
      await ctx.close();
    }
  } finally { await b.close(); srv.close(); }
  T.done('t163-openscied-burn-peat-photo');
})().catch(e => { console.error(e); process.exit(1); });
