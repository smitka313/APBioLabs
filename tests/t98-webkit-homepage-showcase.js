/* Homepage "Why these labs are different" map, report screenshot, and walkthrough on an iPhone-sized screen, in the engine picked by
   BROWSER=chromium|firefox|webkit (CI runs it on WebKit). Prints each media element's drawn size and ratio, and the
   ratio its file should have, so the CI log shows what Safari renders. Fails if any drawn ratio is more than 3% off.
   Run: BROWSER=webkit NODE_PATH=./node_modules node tests/t98-webkit-homepage-showcase.js */
const T = require('./_h');
const playwright = require('playwright');
(async () => {
  console.log('Engine: ' + T.BROWSER);
  const b = await T.launch(); console.log('Version: ' + b.version());
  const srv = await T.serve();
  const dev = T.BROWSER === 'firefox' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true } : playwright.devices['iPhone 15'];
  const ctx = await b.newContext({ ...dev, colorScheme: 'light' });
  await T.routeLibs(ctx);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto(srv.url + 'index.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  console.log('UA: ' + await p.evaluate(() => navigator.userAgent));
  // Scrolling into view starts a lazy load; the selected source can still
  // change in Safari or Firefox. Wait for the actual image instead of decoding
  // whichever request the browser has selected on the first animation frame.
  for (const [selector, expectedWidth, expectedHeight] of [
    ['.bench-why-report img', 1100, 1063],
    ['.bench-shot img[src="assets/showcase-serengeti-migration.webp"]', 1000, 660],
  ]) {
    const img = p.locator(selector);
    await img.scrollIntoViewIfNeeded();
    const imageState = el => ({
      src: el.getAttribute('src'), currentSrc: el.currentSrc,
      complete: el.complete, width: el.naturalWidth, height: el.naturalHeight,
    });
    try {
      await p.waitForFunction(({ selector, expectedWidth, expectedHeight }) => {
        const el = document.querySelector(selector);
        return el?.complete && el.currentSrc === el.src &&
          el.naturalWidth === expectedWidth && el.naturalHeight === expectedHeight;
      }, { selector, expectedWidth, expectedHeight }, { timeout: 15000 });
    } catch (error) {
      console.error('Showcase image did not load at its expected dimensions:', await img.evaluate(imageState));
      throw error;
    }
    console.log('Showcase image loaded: ' + JSON.stringify(await img.evaluate(imageState)));
  }
  const rows = await p.evaluate(() => [...document.querySelectorAll('.bench-shot')].map(box => {
    const media = box.querySelector('img, video'), m = media.getBoundingClientRect(), bx = box.getBoundingClientRect();
    const declared = media.tagName === 'IMG' ? media.naturalWidth / media.naturalHeight : Number(media.getAttribute('width')) / Number(media.getAttribute('height'));
    return { kind: media.tagName, box: [Math.round(bx.width), Math.round(bx.height), +(bx.width / bx.height).toFixed(3)],
      drawn: [Math.round(m.width), Math.round(m.height), +(m.width / m.height).toFixed(3)], declared: +declared.toFixed(3) };
  }));
  for (const r of rows) console.log(JSON.stringify(r));
  const bad = rows.filter(r => Math.abs(r.drawn[2] - r.declared) / r.declared > 0.03 || Math.abs(r.box[2] - r.declared) / r.declared > 0.03);
  const width = await p.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
  T.ok(rows.length === 3, 'the report screenshot, Serengeti map and AP walkthrough are on the page');
  T.ok(await p.locator('.bench-why-report img[src="assets/showcase-sample-report.webp"]').isVisible(), 'the original report screenshot is visible on a phone');
  T.ok(await p.locator('footer').getByRole('combobox', { name: 'Theme', exact: true }).isVisible(), 'the phone has one theme picker in the footer');
  T.ok(bad.length === 0, 'every screenshot and the video is drawn at its true proportions (' + (bad.length ? JSON.stringify(bad) : 'all within 3%') + ')');
  T.ok(width.content <= width.viewport + 1, 'no sideways scroll on the iPhone-sized screen (' + JSON.stringify(width) + ')');
  T.ok(errs.length === 0, 'no page errors (' + errs.join('; ') + ')');
  await ctx.close(); await b.close(); srv.close();
  T.done('t98-webkit-homepage-showcase');
})().catch(e => { console.error(e); process.exit(1); });
