/* Cancer Rates Data Dive: the charts say what they show and make trends easy to find.
   - Exhibits explain how to read each graph (and define "early stage" and "deductible" up front); the map has a visible key.
   - Explore: a "Look for" line per view; diagnoses and deaths side by side (no bar for a missing value, bars aligned);
     the state ranking shows the highest and lowest five (all 51 on request); scatterplots state the trend in words,
     with r matching an independent calculation.
   Run: NODE_PATH=$(npm root -g) node tests/openscied-b3-cancer-rates-clarity.js */
const T = require('./_h');
const D = require('../openscied-b3-cancer-rates-data.js');
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const [width, dark] of [[1366, false], [390, true]]) {
      const c = await T.ctxFor(browser, { width, height: 900, dark, reduced: true }), p = await c.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route(/gc\.zgo\.at|fonts\./, r => r.fulfill({ status: 200, body: '' }));
      await p.goto(server.url + 'openscied-b3-cancer-rates.html'); await p.waitForTimeout(500);
      await p.locator('#cr-prediction').selectOption('different'); await p.fill('#cr-reason', 'Some cancers are found often but treated well.'); await p.locator('#cr-lock').click();
      const open = async id => { await p.locator('#' + id + '-tab').click(); await p.locator('#' + id).waitFor({ state: 'visible' }); };
      const close = async () => { await p.locator('#cr-case-close').click(); await p.locator('#cr-case-dialog').waitFor({ state: 'hidden' }); };
      // Exhibits: how to read, population labels, visible definitions and map key.
      await open('cr-lesson1-diagnoses');
      T.ok(/longer bar means/i.test(await p.locator('#cr-lesson1-diagnoses .cr-how').textContent()) &&
        (await p.locator('#cr-lesson1-diagnoses .cr-income-scale span').allTextContents()).includes('100'), `${width}: Exhibit A explains how to read the bars and has a finer scale`);
      T.ok(/per 100,000 women/.test(await p.locator('#cr-lesson1-diagnoses .cr-income-bar').first().textContent()), `${width}: female-only rates are labeled per 100,000 women`);
      await p.fill('#cr-lesson1-diagnoses-observation', 'Breast is highest.'); await p.locator('#cr-lesson1-diagnoses-save').click(); await close();
      await open('cr-lesson1-deaths'); await p.fill('#cr-lesson1-deaths-observation', 'Lung leads deaths.'); await p.locator('#cr-lesson1-deaths-save').click(); await close();
      await open('cr-lesson1-map');
      T.ok(await p.locator('#cr-lesson1-map .cr-map-key').isVisible() && await p.locator('#cr-lesson1-map .cr-map-key li').count() === 5, `${width}: the state map has a visible key with four shades and no-data`);
      await p.fill('#cr-lesson1-map-observation', 'Kentucky is darker.'); await p.locator('#cr-lesson1-map-save').click(); await close();
      for (const [id, ans] of [['access', 'falling'], ['diagnosis', 'rising'], ['test-cost', 'longer']]) {
        await open('cr-income-' + id);
        if (id === 'diagnosis') T.ok(await p.locator('#cr-income-diagnosis .cr-how').isVisible() && /Early stage/.test(await p.locator('#cr-income-diagnosis .cr-how').textContent()), `${width}: "early stage" is defined without opening anything`);
        if (id === 'test-cost') T.ok(await p.locator('#cr-income-test-cost > p:not(.cr-exhibit-tag)').first().isVisible() && /deductible.{0,40}amount a patient must pay/i.test(await p.locator('#cr-income-test-cost > p:not(.cr-exhibit-tag)').first().textContent()), `${width}: "deductible" is defined in the opening text`);
        await p.locator('#cr-income-' + id + '-answer').selectOption(ans); await p.locator('#cr-income-' + id + '-check').click(); await close();
      }
      await p.fill('#cr-income-question', 'Why is lung cancer the deadliest even though breast cancer is diagnosed more?'); await p.locator('#cr-income-explore').click(); await p.waitForTimeout(300);

      // Cancer types: both rates, nothing drawn for a missing value, aligned bars.
      await p.locator('#cr-view').selectOption('types'); await p.waitForTimeout(150);
      T.ok(/Look for/.test(await p.locator('#cr-look').textContent()) && await p.locator('#cr-chart .cr-legend').isVisible(), `${width}: types view has a Look for line and a legend for both rates`);
      const types = await p.locator('#cr-chart [data-chart-row]').evaluateAll(rows => rows.map(r => ({ id: r.dataset.chartRow, second: r.querySelectorAll('.cr-bar-fill--second').length, left: Math.round(r.querySelector('.cr-bar-track').getBoundingClientRect().left) })));
      const byId = Object.fromEntries(D.types.rows.map(r => [r.id, r]));
      T.ok(types.every(t => t.second === (Number.isFinite(byId[t.id].mortality) ? 1 : 0)) && types.some(t => t.second === 0),
        `${width}: each cancer shows a death bar only where a death rate was published`);
      T.ok(new Set(types.map(t => t.left)).size === 1, `${width}: bars start at the same x position in every row`);
      T.ok(types.length === D.types.rows.filter(r => Number.isFinite(r.incidence)).length, `${width}: every ranked cancer appears in the chart`);
      // States: highest and lowest five with a gap marker; all on request.
      await p.locator('#cr-view').selectOption('states'); await p.waitForTimeout(150);
      const n = await p.locator('#cr-chart [data-chart-row]').count(), gapText = await p.locator('#cr-chart .cr-bar-gap').textContent();
      T.ok(n >= 10 && n <= 12 && /\d+ more in between/.test(gapText), `${width}: state chart shows the highest and lowest five with a gap marker (${n} rows, “${gapText}”)`);
      await p.locator('#cr-all').check(); await p.waitForTimeout(150);
      T.ok(await p.locator('#cr-chart [data-chart-row]').count() === D.states.rows.length, `${width}: “All rows” shows all ${D.states.rows.length} states and D.C.`);
      await p.locator('#cr-all').uncheck();
      // Poverty scatter: trend in words, r checked independently.
      await p.locator('#cr-view').selectOption('poverty'); await p.waitForTimeout(150);
      const words = await p.locator('#cr-trend-words').textContent();
      const pts = D.poverty.rows.filter(r => Number.isFinite(r.poverty) && Number.isFinite(r.incidence));
      const mean = k => pts.reduce((a, r) => a + r[k], 0) / pts.length, mx = mean('poverty'), my = mean('incidence');
      let sxy = 0, sxx = 0, syy = 0; for (const r of pts) { sxy += (r.poverty - mx) * (r.incidence - my); sxx += (r.poverty - mx) ** 2; syy += (r.incidence - my) ** 2; }
      const r = sxy / Math.sqrt(sxx * syy), shown = Number((words.match(/r = (−?)(\d\.\d\d)/) || [])[2]) * ((words.match(/r = (−?)/) || [])[1] ? -1 : 1);
      T.ok(Math.abs(shown - r) < 0.006 && /Trend:/.test(words), `${width}: poverty trend sentence reports r = ${r.toFixed(2)} (${words.slice(0, 70)}…)`);
      T.ok(Math.abs(r) < 0.2 ? /little or no pattern/.test(words) : /tends to go/.test(words), `${width}: the trend wording matches the strength of r`);
      // Michigan: trend sentence; uncertainty ranges tucked into details.
      await p.locator('#cr-view').selectOption('michigan'); await p.waitForTimeout(200);
      T.ok(await p.locator('#cr-trend-words').isVisible() && await p.locator('#cr-pair-values details.cr-pair-more').count() === 2, `${width}: Michigan states the trend and keeps ranges one click away`);
      await p.locator('#cr-view').selectOption('race'); await p.waitForTimeout(150);
      T.ok(await p.locator('#cr-trend-words').isHidden() && await p.locator('#cr-chart .cr-bar-fill--second').count() === D.race.rows.length, `${width}: race view shows both rates and no scatter trend text`);
      T.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}: no sideways scroll`);
      T.ok(errs.length === 0, `${width}: no page errors (${errs.join('; ')})`);
      await c.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('openscied-b3-cancer-rates-clarity');
})().catch(e => { console.error(e); process.exit(1); });
