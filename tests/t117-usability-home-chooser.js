/* Both courses are available without scrolling. The chooser stacks below the intro on phones and sits beside it on wider screens.
   Run: NODE_PATH=$(npm root -g) node tests/t117-usability-home-chooser.js */
const T = require('./_h');
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const [width, height, dark] of [[390, 568, false], [390, 568, true], [768, 600, false], [1366, 600, false]]) {
      const ctx = await T.ctxFor(browser, { width, height, dark }), p = await ctx.newPage();
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(server.url + 'index.html'); await p.waitForTimeout(700);
      const m = await p.evaluate(() => {
        const nav = document.querySelector('.bench-quick-choose');
        const shown = !!nav && getComputedStyle(nav).display !== 'none';
        const links = nav ? Array.from(nav.querySelectorAll('a')).map(a => { const r = a.getBoundingClientRect(); return { text: a.textContent.trim(), href: a.getAttribute('href'), top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height }; }) : [];
        const copy = document.querySelector('.bench-intro-copy').getBoundingClientRect();
        return { shown, links, copy: { top: copy.top, bottom: copy.bottom, right: copy.right },
          cards: document.querySelectorAll('.bench-choice').length, over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          vh: window.innerHeight, vw: window.innerWidth, choiceTop: Math.round(document.querySelector('.bench-choice').getBoundingClientRect().top),
          intro: document.querySelector('.bench-intro-copy').textContent.replace(/\s+/g, ' ').trim().length };
      });
      const tag = width + 'x' + height + (dark ? ' dark' : ' light');
      T.ok(m.cards === 2 && m.over <= 0, 'course cards still present and no sideways scroll (' + tag + ')');
      T.ok(m.intro <= 160, 'hero intro copy stays short, excluding navigation (' + m.intro + ' characters, ' + tag + ')');
      const ap = m.links.find(l => l.text === 'AP Biology') || {};
      const os = m.links.find(l => l.text === 'OpenSciEd') || {};
      T.ok(m.shown && m.links.length === 2 && Number.isFinite(ap.top) && Number.isFinite(os.top), 'exactly two visible course buttons (' + tag + ')');
      T.ok(ap.href === 'ap-biology.html' && os.href === 'openscied-dashboard.html', 'chooser links lead to both course pages (' + tag + ')');
      const placed = width <= 700 ? ap.top >= m.copy.bottom - 1 : ap.left >= m.copy.right - 1 && ap.bottom > m.copy.top && ap.top < m.copy.bottom;
      T.ok(placed && Math.abs(ap.top - os.top) < 2 && ap.right <= os.left, 'chooser is below the copy on phones and beside it on wider screens (' + tag + ')');
      T.ok(ap.h >= 44 && os.h >= 44, 'chooser buttons are at least 44 px tall (' + tag + ')');
      T.ok(m.links.every(l => l.top >= 0 && l.bottom <= m.vh && l.left >= 0 && l.right <= m.vw), 'both course buttons are fully visible without scrolling (' + tag + ')');
      T.ok(m.choiceTop < 520, 'the first course card still starts high (' + m.choiceTop + ' px, ' + tag + ')');
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('t117-usability-home-chooser');
})().catch(e => { console.error(e); process.exitCode = 1; });
