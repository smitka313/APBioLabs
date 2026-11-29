/* Homepage showcase (audit items 1, 2, 5) and the lab time badge (item 4).
   Each check fails on the old site: the section, its screenshots, the sample link and the bolder badge are new.
   Run: NODE_PATH=$(npm root -g) node tests/t119-homepage-showcase.js */
const T = require('./_h');
const stub = pg => pg.route(/gc\.zgo\.at|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    // 1. The section exists with six checklist items, two screenshots, and a sample-report link.
    {
      const ctx = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + 'index.html'); await p.waitForTimeout(300);
      const m = await p.evaluate(() => {
        const sec = document.querySelector('section.bench-why');
        const imgs = [...document.querySelectorAll('.bench-why img')];
        return {
          section: !!sec,
          items: sec ? sec.querySelectorAll('li').length : 0,
          ticks: sec ? [...sec.querySelectorAll('li .bench-tick')].every(t => t.getAttribute('aria-hidden') === 'true') : false,
          imgs: imgs.map(i => ({ ok: i.complete && i.naturalWidth > 0, ratioOk: Math.abs(i.naturalWidth / i.naturalHeight - Number(i.getAttribute('width')) / Number(i.getAttribute('height'))) < 0.01, alt: (i.alt || '').length > 20 })),
          sample: !!(sec && sec.querySelector('a[href="sample-student-report.html"]')),
          figcaptions: sec ? sec.querySelectorAll('figcaption').length : 0
        };
      });
      T.ok(m.section, 'homepage has the "Why these labs are different" section');
      T.ok(m.items === 6 && m.ticks, `section has six checklist items with decorative ticks (${m.items})`);
      T.ok(m.imgs.length === 2 && m.imgs.every(i => i.ok && i.ratioOk && i.alt), `both screenshots load, keep their declared aspect ratio (no layout shift) and have descriptive alt text ${JSON.stringify(m.imgs)}`);
      T.ok(m.figcaptions === 2, 'each screenshot has a caption naming what it shows');
      T.ok(m.sample, 'section links to the public sample student report');
      await ctx.close();
    }
    // 2. No sideways scroll at phone, tablet, laptop and wide widths, in light and dark.
    for (const [width, dark] of [[375, true], [768, false], [1366, false], [1920, true]]) {
      const ctx = await T.ctxFor(browser, { width, height: 900, dark }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + 'index.html'); await p.waitForTimeout(300);
      const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      T.ok(!over, `homepage has no sideways scroll at ${width} px ${dark ? 'dark' : 'light'}`);
      await ctx.close();
    }
    // 2b. The walkthrough has a poster, a text transcript it points to, and a playable MP4.
    {
      const ctx = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + 'index.html'); await p.waitForTimeout(300);
      const v = await p.evaluate(() => {
        const el = document.querySelector('.bench-why video');
        if (!el) return null;
        const note = document.getElementById(el.getAttribute('aria-describedby'));
        return { src: el.querySelector('source')?.getAttribute('src'), poster: el.getAttribute('poster'), note: (note?.textContent || '').length, sound: /no sound/i.test(note?.textContent || '') };
      });
      T.ok(!!v && v.note > 80 && v.sound, 'the walkthrough video has a text transcript that says it has no sound');
      T.ok(!!v && v.poster && v.src, 'the walkthrough video has a poster image and an MP4 source');
      if (v && v.src) {
        const ok = await p.evaluate(async src => (await fetch(src)).ok, v.src);
        T.ok(ok, 'the MP4 file can be fetched');
      }
      await ctx.close();
    }
    // 3. The lab time badge is bold (700) so it stands out in the lab header.
    {
      const ctx = await T.ctxFor(browser, { width: 1366, height: 900 }), p = await ctx.newPage();
      await stub(p); await p.goto(server.url + 'lab04.html'); await p.waitForTimeout(300);
      const w = await p.evaluate(() => { const e = document.querySelector('.tags .tag--time'); return e ? getComputedStyle(e).fontWeight : null; });
      T.ok(Number(w) >= 700, `lab time badge is bold (font-weight ${w})`);
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('t119-homepage-showcase');
})();
