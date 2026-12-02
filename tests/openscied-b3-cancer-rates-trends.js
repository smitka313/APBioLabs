/* Cancer Rates Data Dive: Trend detective questions lead students to the main pattern in each view,
   and optional Exhibit G (NHIS 2021 mammogram use by family income) does not change the six required exhibits.
   - Logic: every answer is checked against independent calculations from the data file.
   - Browser: "Show me where to look" sets up the chart; a wrong answer gives a hint, a right one states the trend;
     answers survive a reload.
   Run: NODE_PATH=$(npm root -g) node tests/openscied-b3-cancer-rates-trends.js */
const T = require('./_h');
const D = require('../openscied-b3-cancer-rates-data.js');
const L = require('../openscied-b3-cancer-rates-logic.js');
const C = Object.fromEntries(L.trendClues(D).map(c => [c.id, c]));
const f = Number.isFinite;
const max = (rows, k) => rows.filter(r => f(r[k])).reduce((a, r) => r[k] > a[k] ? r : a);
const min = (rows, k) => rows.filter(r => f(r[k])).reduce((a, r) => r[k] < a[k] ? r : a);
function r(rows, x, y) { const p = rows.filter(q => f(q[x]) && f(q[y])), n = p.length, mx = p.reduce((a, q) => a + q[x], 0) / n, my = p.reduce((a, q) => a + q[y], 0) / n; let a = 0, b = 0, c = 0; for (const q of p) { a += (q[x] - mx) * (q[y] - my); b += (q[x] - mx) ** 2; c += (q[y] - my) ** 2; } return a / Math.sqrt(b * c); }
const band = v => Math.abs(v) < 0.2 ? 'flat' : v > 0 ? 'up' : 'down';

// ---- logic, against hand calculations ----
const trendsOnly = Object.values(C).filter(c => c.level === 'trend'), warms = Object.values(C).filter(c => c.level !== 'trend');
T.ok(trendsOnly.length === 16 && warms.length === 12 && ['types', 'states', 'poverty', 'race', 'michigan', 'stage'].every(v => warms.filter(c => c.view === v).map(c => c.level).join() === 'read,compare'),
  `16 trend questions, plus a read and a compare warm-up for each of the six views (${trendsOnly.length} + ${warms.length})`);
T.ok(L.trendClues(D).every((c, i, a) => i === 0 || a[i - 1].view !== c.view || ['read', 'compare', 'trend'].indexOf(a[i - 1].level) <= ['read', 'compare', 'trend'].indexOf(c.level)),
  'in each view the questions go read → compare → trend');
{
  const row = (v, id) => D[v].rows.find(q => q.id === id), lung = row('types', 'lung'), mich = row('states', 'MI'), hisp = row('race', 'hispanic');
  const loRace = D.race.rows.reduce((a, q) => q.incidence < a.incidence ? q : a), pov = D.poverty.rows.reduce((a, q) => q.poverty > a.poverty ? q : a);
  const wayne = row('michigan', '26163'), oak = row('michigan', '26125'), st = Object.fromEntries(D.stage.rows.map(q => [q.id, q['early-share']]));
  T.ok(C['types-read'].answer === lung.mortality.toFixed(1) && C['types-read'].options.some(o => o.id === lung.incidence.toFixed(1)), 'types warm-up: lung death rate, with the diagnosis rate as the misread choice');
  T.ok(C['states-read'].answer === mich.incidence.toFixed(1) && C['states-compare'].answer === (mich.incidence > D.states.national.incidence ? 'above' : 'below'), `states warm-ups: Michigan ${mich.incidence} vs U.S. ${D.states.national.incidence}`);
  T.ok(C['race-read'].answer === hisp.mortality.toFixed(1) && C['race-compare'].answer === loRace.id, 'race warm-ups: Hispanic death rate and the lowest diagnosis rate');
  T.ok(C['poverty-compare'].answer === pov.id && C['mi-compare'].answer === (oak.screening > wayne.screening ? oak.id : wayne.id) && C['mi-read'].answer === wayne.screening.toFixed(1), 'poverty and Michigan warm-ups match the data');
  T.ok(C['stage-read'].answer === st.other.toFixed(1) && C['stage-compare'].answer === String(Math.round(Math.abs(st.other - st.persistent))), 'stage warm-ups match the data');
  T.ok(warms.every(c => c.options.length >= 2 && new Set(c.options.map(o => o.id)).size === c.options.length), 'every warm-up has distinct choices');
}
T.ok(Object.values(C).every(c => c.options.some(o => o.id === c.answer) && new Set(c.options.map(o => o.id)).size === c.options.length && c.options.length >= 2),
  'every question has its answer among 2 or more distinct choices');
T.ok(Object.values(C).every(c => !/NaN|undefined|Infinity|null/.test(c.q + c.found + c.hint)), 'no question, hint or finding contains NaN, undefined or null');
T.ok(C['types-most'].answer === max(D.types.rows, 'incidence').id && C['types-most'].answer === 'breast', 'highest diagnosis rate shown: female breast (133.8 per 100,000 women)');
T.ok(max(D.types.rows, 'mortality').id === 'lung' && C['types-deadliest'].answer === 'different' && /Lung and Bronchus has the highest death rate shown: 29\.9 deaths per 100,000 people\. Female Breast has the highest diagnosis rate \(133\.8 per 100,000 women; Lung and Bronchus: 49\.1 per 100,000 people\)/.test(C['types-deadliest'].found),
  'highest death rate is lung, not breast, with each rate’s denominator named');
const ratio = D.types.rows.filter(q => f(q.incidence) && f(q.mortality)).reduce((a, q) => q.mortality / q.incidence > a.mortality / a.incidence ? q : a);
T.ok(C['types-gap'].answer === ratio.id && C['types-gap'].found.includes('The chart shows 49.1 new lung cancer diagnoses and 29.9 lung cancer deaths per 100,000 people. Those are separate population rates. To find out how long people lived after diagnosis, we’d need follow-up data.'),
  `closest death and diagnosis bars: ${ratio.id}; the finding reports two separate rates, not a share of patients`);
// No finding may describe deaths as a share of the people diagnosed (the rates do not follow the same patients).
T.ok(Object.values(C).every(c => !/deaths? for every|of (those|the people) diagnosed|out of every \d+ (new cases|diagnosed)/i.test(c.found)), 'no finding treats a death rate as a share of diagnosed patients');
const hi = max(D.states.rows, 'incidence'), lo = min(D.states.rows, 'incidence'), big = max(D.states.rows, 'count');
T.ok(C['states-highest'].answer === hi.id && new RegExp(`about ${Math.round((hi.incidence / D.states.national.incidence - 1) * 100)}% above`).test(C['states-highest'].found), `highest state rate: ${hi.name}`);
T.ok(C['states-spread'].answer === (Math.round(hi.incidence / lo.incidence * 10) / 10).toFixed(1), `highest ÷ lowest ≈ ${(hi.incidence / lo.incidence).toFixed(2)}`);
T.ok(C['states-count'].show.a === big.id && C['states-count'].answer === (big.incidence > D.states.national.incidence ? 'high' : 'low'), `${big.name} has the most cases but its rate is ${big.incidence} vs U.S. ${D.states.national.incidence}`);
T.ok(C['poverty-trend'].answer === band(r(D.poverty.rows, 'poverty', 'incidence')) && C['income-trend'].answer === band(r(D.poverty.rows, 'income', 'incidence')),
  `poverty r = ${r(D.poverty.rows, 'poverty', 'incidence').toFixed(2)} (${C['poverty-trend'].answer}), income r = ${r(D.poverty.rows, 'income', 'incidence').toFixed(2)} (${C['income-trend'].answer})`);
const poor = [...D.poverty.rows].sort((a, b) => b.poverty - a.poverty).slice(0, 5), above = poor.filter(q => q.incidence > D.states.national.incidence).length;
T.ok(C['poverty-misfits'].answer === (above === 5 ? 'all-high' : above === 0 ? 'all-low' : 'mixed'), `${above} of the 5 highest-poverty states are above the U.S. rate`);
const w = D.race.rows.find(q => q.id === 'white'), b = D.race.rows.find(q => q.id === 'black');
T.ok(C['race-diagnosed'].answer === (w.incidence > b.incidence ? 'white' : 'black') && C['race-deaths'].answer === (w.mortality > b.mortality ? 'white' : 'black') && w.incidence > b.incidence && b.mortality > w.mortality,
  'race: White diagnosed more often, Black die more often (from the data)');
T.ok(C['mi-screening'].answer === band(r(D.michigan.rows, 'screening', 'late-rate')), `Michigan screening vs late-stage r = ${r(D.michigan.rows, 'screening', 'late-rate').toFixed(2)}`);
// Michigan county types come from the NCHS 2023 codes: 1, 3, 4 urban; 2 suburban; 5, 6 rural.
const mi = D.michigan.rows, byType = g => mi.filter(q => q.region === g);
T.ok(mi.length === 83 && mi.every(q => Number.isInteger(q.nchsCode) && q.region === ({ 1: 'Urban', 2: 'Suburban', 3: 'Urban', 4: 'Urban', 5: 'Rural', 6: 'Rural' })[q.nchsCode]) &&
  byType('Urban').length === 21 && byType('Suburban').length === 9 && byType('Rural').length === 53, 'Michigan: 21 urban, 9 suburban, 53 rural, matching each county’s NCHS code');
T.ok(['Oakland County', 'Macomb County', 'Ottawa County'].every(n => mi.find(q => q.name === n).region === 'Suburban') && ['Wayne County', 'Kent County', 'Ingham County'].every(n => mi.find(q => q.name === n).region === 'Urban'),
  'spot check: Oakland, Macomb and Ottawa are suburban; Wayne, Kent and Ingham are urban');
const median = v => { v = v.slice().sort((x, y) => x - y); return (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2; };
const medBy = k => Object.fromEntries(['Urban', 'Suburban', 'Rural'].map(g => [g, median(byType(g).filter(q => f(q[k])).map(q => q[k]))]));
const mInc = medBy('income'), mScr = medBy('screening'), richest = Object.keys(mInc).reduce((x, y) => mInc[y] > mInc[x] ? y : x);
const dollars = v => String.fromCharCode(36) + Math.round(v).toLocaleString('en-US');
T.ok(C['mi-income'].answer === richest.toLowerCase() && C['mi-income'].found.includes(dollars(mInc.Suburban)), `highest median income: ${richest} (${dollars(mInc[richest])})`);
const spread = Math.max(...Object.values(mScr)) - Math.min(...Object.values(mScr));
T.ok(spread >= 3 || (C['mi-screen-types'].answer === 'same' && /About the same/.test(C['mi-screen-types'].found)), `screening medians differ by ${spread.toFixed(1)} points (${C['mi-screen-types'].answer})`);
const rIS = r(mi, 'income', 'screening');
T.ok(C['mi-levels'].answer === 'averages' && C['mi-levels'].found.includes(`r = ${rIS.toFixed(2)}`) && /Exhibit G/.test(C['mi-levels'].q) && /neither one cancels the other/.test(C['mi-levels'].found),
  `the person-vs-place question cites the county income–screening r (${rIS.toFixed(2)}) and Exhibit G`);
T.ok(!/income alone does not explain/.test(C['mi-screen-types'].found) && /does not mean income does not matter/.test(C['mi-screen-types'].found), 'the county finding does not claim income does not matter');
const st = Object.fromEntries(D.stage.rows.map(q => [q.id, q['early-share']]));
T.ok(C['stage-gap'].answer === (st.other > st.persistent ? 'other' : 'persistent') && new RegExp(`about ${Math.round(Math.abs(st.other - st.persistent))} more people out of every 100`).test(C['stage-gap'].found), 'early-stage gap in percentage points');
// A changed dataset changes the answer (answers are computed, not stored).
const D2 = JSON.parse(JSON.stringify(D)); D2.types.rows.find(q => q.id === 'lung').incidence = 200;
T.ok(L.trendClues(D2).find(c => c.id === 'types-most').answer === 'lung' && !L.trendClues(D2).some(c => c.id === 'types-deadliest'), 'answers follow the data: if lung led both, the "not the deadliest" question is dropped');

// ---- browser ----
(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const [width, dark] of [[1366, false], [390, true]]) {
      const c = await T.ctxFor(browser, { width, height: 900, dark, reduced: true }), p = await c.newPage();
      const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route(/gc\.zgo\.at|fonts\./, rt => rt.fulfill({ status: 200, body: '' }));
      await p.goto(server.url + 'openscied-b3-cancer-rates.html'); await p.waitForTimeout(500);
      // Directions boxes: present, open, numbered, and every button they name exists on the page.
      const directions = async (id, n, buttons) => {
        const box = p.locator('#' + id), steps = await box.locator('ol > li').count();
        const missing = [];
        // Visible text, and (for buttons with an aria-label) an accessible name that contains the visible words.
        for (const name of buttons) if (!(await p.evaluate(n => [...document.querySelectorAll('button')].some(el => el.textContent.includes(n) && (!el.hasAttribute('aria-label') || el.getAttribute('aria-label').includes(n))), name))) missing.push(name);
        return { ok: await box.isVisible() && await box.evaluate(d => d.open) && steps === n && !missing.length, steps, missing };
      };
      { const d = await directions('cr-directions-predict', 5, ['Save prediction & open the Evidence Folder']);
        T.ok(d.ok && /Directions: what to do on this page/.test(await p.locator('#cr-directions-predict summary').textContent()), `${width}: Predict starts with five numbered directions (${JSON.stringify(d)})`); }
      await p.locator('#cr-income-cards > summary').click();
      { const d = await directions('cr-directions-folder', 6, ['Save observation', 'Explore More Data']);
        T.ok(d.ok, `${width}: the Evidence Folder starts with six numbered directions (${JSON.stringify(d)})`); }
      await p.locator('#cr-income-cards > summary').click();
      await p.locator('#cr-prediction').selectOption('different'); await p.fill('#cr-reason', 'Some cancers are found often but treated well.'); await p.locator('#cr-lock').click();
      const open = async id => { await p.locator('#' + id + '-tab').click(); await p.locator('#' + id).waitFor({ state: 'visible' }); };
      const close = async () => { await p.locator('#cr-case-close').click(); await p.locator('#cr-case-dialog').waitFor({ state: 'hidden' }); };
      for (const [id, note] of [['diagnoses', 'Breast is highest.'], ['deaths', 'Lung leads deaths.'], ['map', 'Kentucky is darker.']]) { await open('cr-lesson1-' + id); await p.fill(`#cr-lesson1-${id}-observation`, note); await p.locator(`#cr-lesson1-${id}-save`).click(); await close(); }
      for (const [id, ans] of [['access', 'falling'], ['diagnosis', 'rising'], ['test-cost', 'longer']]) { await open('cr-income-' + id); await p.locator('#cr-income-' + id + '-answer').selectOption(ans); await p.locator('#cr-income-' + id + '-check').click(); await close(); }
      // Optional Exhibit G: the six required exhibits are enough to go on; G can be checked and is reported.
      T.ok(/^6 of 6 exhibits complete/.test(await p.locator('#cr-income-progress').textContent()) && await p.locator('#cr-income-followup').isVisible() &&
        /Optional exhibit/.test(await p.locator('#cr-income-mammogram-tab .cr-dossier-link').textContent()), `${width}: Exhibit G is optional; the follow-up question opens after the six required exhibits`);
      // Evidence Folder: rows of four (A–D, then E–G centered) on wide screens; two per row on phones.
      const rows = await p.locator('#cr-income-tabs .cr-dossier').evaluateAll(cards => {
        const tops = [...new Set(cards.map(c => Math.round(c.getBoundingClientRect().top)))];
        const box = cards[0].parentElement.getBoundingClientRect(), last = cards.filter(c => Math.round(c.getBoundingClientRect().top) === tops.at(-1));
        const left = last[0].getBoundingClientRect().left - box.left, right = box.right - last.at(-1).getBoundingClientRect().right;
        return { perRow: tops.map(t => cards.filter(c => Math.round(c.getBoundingClientRect().top) === t).length), centered: Math.abs(left - right) < 4 };
      });
      T.ok(JSON.stringify(rows.perRow) === (width >= 600 ? '[4,3]' : '[2,2,2,1]') && rows.centered, `${width}: exhibit cards are spread evenly (${rows.perRow.join(' + ')}, last row centered)`);
      await open('cr-income-mammogram');
      const gBars = await p.locator('#cr-income-mammogram .cr-income-bar').evaluateAll(rows => rows.map(r => Number(r.dataset.value)));
      T.ok(JSON.stringify(gBars) === '[67.7,74.3,81.5]' && /Optional exhibit/.test(await p.locator('#cr-case-position').textContent()) &&
        /federal poverty level/.test(await p.locator('#cr-income-mammogram .cr-how').textContent()), `${width}: Exhibit G shows the NHIS 2021 values (67.7, 74.3, 81.5) and explains FPL`);
      await p.locator('#cr-income-mammogram-answer').selectOption('falling'); await p.locator('#cr-income-mammogram-check').click();
      T.ok(/Not quite/.test(await p.locator('#cr-income-mammogram-feedback').textContent()) && await p.locator('#cr-income-mammogram-answer').isEnabled(), `${width}: a wrong trend can be retried`);
      await p.locator('#cr-income-mammogram-answer').selectOption('rising'); await p.locator('#cr-income-mammogram-check').click();
      T.ok(/rises from 67\.7% to 81\.5%.*Exhibit E/.test(await p.locator('#cr-income-mammogram-feedback').textContent()), `${width}: the right trend states the numbers and links to Exhibit E`);
      await close();
      T.ok(/✓ Complete/.test(await p.locator('#cr-income-mammogram-tab .cr-dossier-link').textContent()) && /^6 of 6 exhibits complete/.test(await p.locator('#cr-income-progress').textContent()),
        `${width}: Exhibit G shows complete and the required count stays 6 of 6`);
      await p.fill('#cr-income-question', 'Why is lung cancer the deadliest even though breast cancer is diagnosed more?'); await p.locator('#cr-income-explore').click(); await p.waitForTimeout(300);

      await p.locator('#cr-view').selectOption('types'); await p.waitForTimeout(150);
      { const d = await directions('cr-directions-explore', 6, ['Show on chart', 'Show me where to look', 'Pin this comparison', 'Use my evidence']);
        T.ok(d.ok && await p.locator('#cr-directions-explore').evaluate(b => b.compareDocumentPosition(document.getElementById('cr-worked')) & Node.DOCUMENT_POSITION_FOLLOWING), `${width}: Explore starts with six numbered directions, above the worked example (${JSON.stringify(d)})`); }
      T.ok(await p.locator('#cr-detective').isVisible() && /Warm-up: read the chart Question 1 of 5: Find Lung and Bronchus/.test(await p.locator('#cr-clue legend').textContent()) &&
        /0 of 5 answered in this view · 0 of 16 trends found overall/.test(await p.locator('#cr-detective-count').textContent()),
        `${width}: Trend detective starts with a read-the-chart warm-up and shows progress`);
      await p.locator('#cr-clue-types-read-49_1').check(); await p.waitForTimeout(100);
      T.ok(/✗ Not quite\. Hint: Striped bars are deaths/.test(await p.locator('#cr-clue-feedback').textContent()), `${width}: picking the diagnosis rate instead of the death rate gets a hint about solid and striped bars`);
      await p.locator('.cr-clue-show').click(); await p.waitForTimeout(150);
      const togetherReadBox = await p.evaluate(() => {
        const q = document.querySelector('#cr-clue legend').getBoundingClientRect(), c = document.getElementById('cr-plot-scroll').getBoundingClientRect();
        return { ok: q.top >= 0 && q.bottom <= innerHeight && c.top >= 0 && c.top < innerHeight - 120, q: [Math.round(q.top), Math.round(q.bottom)], c: Math.round(c.top), h: innerHeight };
      }), togetherRead = togetherReadBox.ok;
      await p.locator('#cr-clue-types-read-29_9').check(); await p.waitForTimeout(100);
      T.ok(/✓ You found it\. 29\.9 deaths per 100,000 people\. The solid bar, 49\.1, is the diagnosis rate/.test(await p.locator('#cr-clue-feedback').textContent()), `${width}: the right warm-up answer explains which bar is which`);
      await p.locator('.cr-clue-nav button', { hasText: 'Next question' }).click();
      T.ok(/Warm-up: compare/.test(await p.locator('#cr-clue legend').textContent()), `${width}: the second question is a compare warm-up`);
      await p.locator('#cr-clue-types-compare-prostate').check();
      await p.locator('.cr-clue-nav button', { hasText: 'Next question' }).click();
      T.ok(/Find the trend Question 3 of 5: Which cancer has the highest diagnosis rate shown\?/.test(await p.locator('#cr-clue legend').textContent()), `${width}: then the trend questions begin`);
      await p.locator('#cr-clue-types-most-prostate').check(); await p.waitForTimeout(100);
      T.ok(/✗ Not quite\. Hint: Look at the solid bars/.test(await p.locator('#cr-clue-feedback').textContent()), `${width}: a wrong answer gives a hint, not the answer`);
      await p.locator('.cr-clue-show').click(); await p.waitForTimeout(150);
      const firstRow = await p.locator('#cr-chart [data-chart-row]').first().getAttribute('data-chart-row');
      T.ok(firstRow === 'breast' && (await p.locator('#cr-compare-a').inputValue()) === 'breast', `${width}: Show me sorts the chart and picks the rows to compare`);
      const togetherBox = await p.evaluate(() => {
        const q = document.querySelector('#cr-clue legend').getBoundingClientRect(), c = document.getElementById('cr-plot-scroll').getBoundingClientRect();
        return { ok: q.top >= 0 && q.bottom <= innerHeight && c.top >= 0 && c.top < innerHeight - 120, q: [Math.round(q.top), Math.round(q.bottom)], c: Math.round(c.top), h: innerHeight };
      }), together = togetherBox.ok;
      await p.locator('#cr-clue-types-most-breast').check(); await p.waitForTimeout(100);
      T.ok(/✓ You found it\. Female Breast: 133\.8 new diagnoses per 100,000 women, the highest diagnosis rate shown/.test(await p.locator('#cr-clue-feedback').textContent()) && /3 of 5 answered/.test(await p.locator('#cr-detective-count').textContent()), `${width}: a right answer states the trend with the numbers`);
      // Layout: after Show me, the question and the plot are on screen together (beside on wide screens, just below on phones).

      T.ok(together && togetherRead, `${width}: after Show me, the question and the chart are on screen together (${JSON.stringify([togetherReadBox, togetherBox])})`);
      await p.locator('.cr-clue-nav button', { hasText: 'Next question' }).click();
      await p.locator('.cr-clue-show').click(); await p.waitForTimeout(150);
      T.ok((await p.locator('#cr-measure').inputValue()) === 'mortality' && (await p.locator('#cr-compare-b').inputValue()) === 'lung', `${width}: question 2 sets the chart to death rates and picks lung`);
      // The card's own Data view menu switches views without going back to the top.
      await p.locator('#cr-detective-view').selectOption('states'); await p.waitForTimeout(150);
      T.ok((await p.locator('#cr-view').inputValue()) === 'states' && /Find Michigan/.test(await p.locator('#cr-clue legend').textContent()),
        `${width}: the Trend detective view menu switches the chart and the questions`);
      // Compare A and B: the controls say what they do, and a chart click on A moves the next click to B.
      await p.locator('#cr-view').selectOption('types'); await p.waitForTimeout(100);
      await p.locator('input[name="cr-slot"][value="a"]').check({ force: true });
      T.ok(/Clicking the chart fills/.test(await p.locator('.cr-slots legend').textContent()) && /fills ● A/.test(await p.locator('#cr-slot-next').textContent()),
        `${width}: the A/B control says that clicking the chart fills A or B, and which one is next`);
      await p.locator('#cr-chart [data-chart-row="colorectal"]').click(); await p.waitForTimeout(100);
      T.ok((await p.locator('#cr-compare-a').inputValue()) === 'colorectal' && await p.locator('input[name="cr-slot"][value="b"]').isChecked() && /fills ◆ B/.test(await p.locator('#cr-slot-next').textContent()),
        `${width}: after a chart click fills A, the next click fills B`);
      await p.locator('#cr-chart [data-chart-row="leukemia"]').click(); await p.waitForTimeout(100);
      T.ok((await p.locator('#cr-compare-b').inputValue()) === 'leukemia' && (await p.locator('#cr-compare-a').inputValue()) === 'colorectal', `${width}: the second click fills B and keeps A`);
      // Poverty: Show me turns on the trend line.
      await p.locator('#cr-view').selectOption('poverty'); await p.waitForTimeout(150);
      for (let k = 0; k < 2; k++) await p.locator('.cr-clue-nav button', { hasText: 'Next question' }).click();   // past the two warm-ups
      await p.locator('#cr-trend').uncheck(); await p.locator('.cr-clue-show').click(); await p.waitForTimeout(150);
      T.ok(await p.locator('#cr-trend').isChecked() && await p.locator('#cr-trend-words').isVisible(), `${width}: the poverty question turns on the trend line`);
      await p.locator('#cr-clue-poverty-trend-flat').check(); await p.waitForTimeout(100);
      T.ok(/r = 0\.12/.test(await p.locator('#cr-clue-feedback').textContent()), `${width}: the poverty finding matches the r shown under the chart`);
      // Place-average views carry a note; people-level views do not.
      T.ok(await p.locator('#cr-level-note').isVisible() && /mixes richer and poorer households/.test(await p.locator('#cr-level-note').textContent()), `${width}: the state poverty view explains what averaging places can hide`);
      // Michigan: the County type menu offers Suburban, and suburban counties are drawn as triangles.
      await p.locator('#cr-view').selectOption('michigan'); await p.waitForTimeout(200);
      T.ok((await p.locator('#cr-mi-region option').allTextContents()).join('|') === 'All counties|Urban|Suburban|Rural' &&
        await p.locator('#cr-chart polygon.cr-suburban').count() >= 7, `${width}: Michigan has Urban, Suburban and Rural county types, with suburban triangles`);
      await p.locator('#cr-mi-region').selectOption('suburban'); await p.waitForTimeout(150);
      T.ok(await p.locator('#cr-chart svg.cr-scatter .cr-point').count() <= 9 && await p.locator('#cr-chart svg.cr-scatter .cr-rural').count() === 0, `${width}: the Suburban filter shows only suburban counties`);
      await p.locator('#cr-mi-region').selectOption('all');
      // Michigan scatter: legend by county type, and one typical (median) marker per type at the medians of the counties shown.
      await p.locator('#cr-measure').selectOption('late-rate'); await p.waitForTimeout(150);
      const shown = mi.filter(q => f(q.screening) && f(q['late-rate']));
      const want = Object.fromEntries(['Urban', 'Suburban', 'Rural'].map(g => [g.toLowerCase(), [median(shown.filter(q => q.region === g).map(q => q.screening)), median(shown.filter(q => q.region === g).map(q => q['late-rate']))]]));
      const got = await p.locator('#cr-chart svg.cr-scatter [data-typical]').evaluateAll(els => Object.fromEntries(els.map(e => [e.dataset.typical, [Number(e.dataset.x), Number(e.dataset.y)]])));
      T.ok(JSON.stringify(got) === JSON.stringify(want) && (await p.locator('.cr-scatter-legend li').allTextContents()).join('|').startsWith(' Urban| Suburban| Rural'),
        `${width}: the Michigan chart has a county-type legend and typical markers at the medians (${JSON.stringify(want)})`);
      T.ok(/Typical county \(middle county of each type shown\): Urban \(U\) /.test(await p.locator('.cr-typical-values').textContent()) && await p.locator('#cr-chart .cr-point.is-faded').count() > 60,
        `${width}: the typical values are listed in words, and the individual counties are drawn lightly behind them`);
      await p.locator('#cr-typical').uncheck(); await p.waitForTimeout(150);
      T.ok(await p.locator('#cr-chart svg.cr-scatter [data-typical]').count() === 0 && await p.locator('#cr-chart .cr-point.is-faded').count() === 0,
        `${width}: turning off Typical county shows every county at full strength`);
      await p.locator('#cr-typical').check();
      T.ok(await p.locator('#cr-level-note').isVisible() && /model estimates/.test(await p.locator('#cr-level-note').textContent()), `${width}: the Michigan view explains county averages and model estimates`);
      await p.locator('#cr-view').selectOption('race'); await p.waitForTimeout(100);
      T.ok(await p.locator('#cr-level-note').isHidden(), `${width}: the note is not shown on views that do not average places by income`);
      // Reload: answers persist and the report lists them.
      await p.reload(); await p.waitForTimeout(500);
      T.ok(/2 of 16 trends found overall/.test(await p.locator('#cr-detective-count').textContent()), `${width}: answers are saved after a reload (warm-ups are not counted as trends)`);
      T.ok(await p.evaluate(() => JSON.stringify(JSON.parse(Object.entries(localStorage).find(([k]) => /cancer-rates/i.test(k))?.[1] || '{}').casework?.mammogram)) === '"rising"',
        `${width}: the Exhibit G answer is saved`);
      // Guided mode: three core views first; the others are Challenge views; rarely used switches are under More chart tools.
      T.ok((await p.locator('#cr-view optgroup').evaluateAll(gs => gs.map(g => g.label + ':' + [...g.children].map(o => o.value).join(',')))).join('|') === 'Start here:types,states,race|Challenge views:poverty,michigan,stage' &&
        await p.locator('#cr-detective-view optgroup').count() === 2 && !(await p.locator('#cr-more-tools').evaluate(d => d.open)) && await p.locator('#cr-pair-only').isHidden(),
        `${width}: views are grouped into Start here and Challenge views, and extra switches are folded under More chart tools`);
      // Worked example: four steps with numbers from the data; Show on chart highlights the rows a step talks about.
      const steps = await p.locator('#cr-worked-steps li').allTextContents();
      T.ok(steps.length === 4 && /Female Breast has the highest diagnosis rate shown \(133\.8 per 100,000 women\)\. Leukemias has the lowest \(13\.6\)/.test(steps[1]) && await p.locator('#cr-worked').evaluate(d => d.open),
        `${width}: the worked example has four steps with the real values, open by default`);
      await p.locator('#cr-worked-steps li').nth(1).locator('button').click(); await p.waitForTimeout(150);
      T.ok((await p.locator('#cr-view').inputValue()) === 'types' && await p.locator('#cr-chart [data-chart-row="breast"].is-spotlight').count() === 1 && await p.locator('#cr-chart [data-chart-row="leukemia"].is-spotlight').count() === 1,
        `${width}: Show on chart highlights the highest and lowest rows`);
      // Key words: tap a word to see its definition; tap again to hide it.
      await p.locator('#cr-keywords button[data-term="rate"]').click();
      T.ok(await p.locator('#cr-keyword-def').isVisible() && /20 cases among 200,000 people is 10 per 100,000/.test(await p.locator('#cr-keyword-def').textContent()) &&
        (await p.locator('#cr-keywords button[data-term="rate"]').getAttribute('aria-expanded')) === 'true', `${width}: a key word shows its definition`);
      await p.locator('#cr-keywords button[data-term="rate"]').click();
      T.ok(await p.locator('#cr-keyword-def').isHidden(), `${width}: tapping the key word again hides it`);
      await p.locator('#cr-view').selectOption('poverty'); await p.waitForTimeout(150);
      await p.locator('#cr-trend-words .cr-term').click();
      T.ok(/r \(correlation\): A number from −1 to 1/.test(await p.locator('#cr-trend-words .cr-term-def').textContent()), `${width}: “What is r?” explains r beside the trend sentence`);
      // Inline definitions where the words appear: worked example step 1 and the age-adjusted view description.
      await p.locator('#cr-worked-steps li').first().locator('.cr-term').click();
      T.ok(/Rate per 100,000: How many cases for every 100,000 people/.test(await p.locator('#cr-worked-steps li').first().locator('.cr-term-def').textContent()),
        `${width}: the worked example defines “per 100,000” right in step 1`);
      await p.locator('#cr-view').selectOption('states'); await p.waitForTimeout(100);
      await p.locator('#cr-view-source .cr-term').click();
      T.ok(/Age-adjusted: The rate is recalculated as if every place had the same mix of ages/.test(await p.locator('#cr-view-source .cr-term-def').textContent()),
        `${width}: “What is age-adjusted?” appears under the state view description`);
      T.ok(await p.locator('#cr-lesson1-diagnoses .cr-term').count() === 1 && await p.locator('#cr-lesson1-deaths .cr-term').count() === 1 && await p.locator('#cr-lesson1-map .cr-term').count() === 1,
        `${width}: Exhibits A, B and C each have an inline definition button`);
      // Sentence starters in Explain use the student's pinned values.
      await p.locator('#cr-view').selectOption('types'); await p.waitForTimeout(100);
      await p.locator('#cr-compare-a').selectOption('breast'); await p.locator('#cr-compare-b').selectOption('lung'); await p.locator('#cr-measure').selectOption('incidence');
      await p.locator('#cr-pin').click(); await p.locator('#cr-to-explain').click(); await p.waitForTimeout(200);
      T.ok(/Claim: In the “Published U\.S\. cancer rankings” data, Female Breast had a diagnosis rate of 133\.8 per 100,000 women, and Lung and Bronchus had a diagnosis rate of 49\.1 per 100,000 people\./.test(await p.locator('#cr-frames').textContent()),
        `${width}: the claim starter fills in the pinned groups and values`);
      await p.locator('#cr-frames button', { hasText: 'Use this starter' }).first().click();
      T.ok(/^In the “Published U\.S\./.test(await p.locator('#cr-claim').inputValue()) && await p.evaluate(() => document.activeElement?.id === 'cr-claim'), `${width}: Use this starter puts the frame in the claim box`);
      { const d = await directions('cr-directions-explain', 6, ['Use this starter', 'Finish investigation', 'Preview report']);
        T.ok(d.ok, `${width}: Explain starts with six numbered directions (${JSON.stringify(d)})`); }
      await p.locator('#cr-directions-explain > summary').click();
      T.ok(!(await p.locator('#cr-directions-explain').evaluate(b => b.open)), `${width}: a directions box can be collapsed`);
      await p.locator('#cr-directions-explain > summary').click();
      // Starter blanks are not answers: Finish stays off and names the response that still has a blank.
      await p.locator('#cr-frames button', { hasText: 'Use this starter' }).nth(1).click();
      await p.locator('#cr-evidence-confirm').check();
      T.ok(await p.locator('#cr-finish').isDisabled() && /Replace every ___ in your claim and your limit/.test(await p.locator('#cr-finish-hint').textContent()) &&
        await p.locator('#cr-claim-blank').isVisible() && await p.locator('#cr-limits-blank').isVisible() && (await p.locator('#cr-claim').getAttribute('aria-invalid')) === 'true' && (await p.locator('#cr-limits').getAttribute('aria-describedby')) === 'cr-limits-help cr-limits-blank',
        `${width}: with both starters untouched, Finish stays off and both responses are flagged`);
      await p.fill('#cr-claim', 'In the published rankings, Female Breast had 133.8 new cases per 100,000 women and Lung and Bronchus had 49.1 per 100,000 people. This suggests breast cancer is found more often, maybe because of screening.');
      await p.locator('#cr-evidence-confirm').check();
      T.ok(await p.locator('#cr-finish').isDisabled() && /Replace every ___ in your limit with your own words/.test(await p.locator('#cr-finish-hint').textContent()) &&
        await p.locator('#cr-claim-blank').isHidden() && await p.locator('#cr-limits-blank').isVisible(), `${width}: with the claim filled in, the hint names only the limit`);
      await p.fill('#cr-limits', 'This data can’t tell us why the rates differ because it shows whole groups, not individual people. I would want stage-at-diagnosis data.');
      await p.locator('#cr-evidence-confirm').check();
      T.ok(await p.locator('#cr-finish').isEnabled() && await p.locator('#cr-limits-blank').isHidden() && await p.locator('#cr-limits').getAttribute('aria-invalid') === null && (await p.locator('#cr-limits').getAttribute('aria-describedby')) === 'cr-limits-help',
        `${width}: completing both responses unlocks Finish investigation`);
      await p.locator('#cr-finish').click();
      T.ok(await p.locator('#cr-done').isVisible() && await p.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => /cancer-rates/i.test(k))?.[1] || '{}').completed === true),
        `${width}: Finish marks the investigation complete`);
      await p.reload(); await p.waitForTimeout(500);
      T.ok(await p.locator('#cr-done').isVisible() && /^In the published rankings/.test(await p.locator('#cr-claim').inputValue()), `${width}: the finished investigation and its claim survive a reload`);
      // A saved record that says "completed" but still has a starter blank is restored as not complete.
      await p.evaluate(() => { const [k, v] = Object.entries(localStorage).find(([key]) => /cancer-rates/i.test(key)); const r = JSON.parse(v); r.limits = 'This data can’t tell us ___ because ___.'; r.completed = true; localStorage.setItem(k, JSON.stringify(r)); });
      await p.reload(); await p.waitForTimeout(500);
      T.ok(await p.locator('#cr-done').isHidden() && await p.locator('#cr-finish').isDisabled() && await p.locator('#cr-limits-blank').isVisible() && /^In the published rankings/.test(await p.locator('#cr-claim').inputValue()),
        `${width}: a saved “complete” record with a starter blank reloads as not complete, with the limit flagged`);
      T.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}: no sideways scroll`);
      T.ok(errs.length === 0, `${width}: no page errors (${errs.join('; ')})`);
      await c.close();
    }
  } finally { await browser.close(); server.close(); }
  T.done('openscied-b3-cancer-rates-trends');
})().catch(e => { console.error(e); process.exit(1); });
