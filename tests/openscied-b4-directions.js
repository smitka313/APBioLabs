/* OpenSciEd B.4: every step of every B4 activity opens with a one-line "Now:" goal and a closed numbered "Directions" box.
   For each step: the box is inside that step, closed by default, has the expected number of steps,
   and every button or control it names in <strong> exists on the page with an accessible name
   that contains that visible text. The last step of each activity says how work is saved and how to
   hand it in. No sideways scroll at 390 px with every step shown.
   Run: NODE_PATH=$(npm root -g) node tests/openscied-b4-directions.js [hawksbeard|junco|rat-generations|wildlife-corridor] */
const fs = require('fs');
const path = require('path');
const { ok, done, launch, ctxFor, serve, ROOT } = require('./_h');

const SUMMARY = 'Directions: what to do in this step';
const ACTIVITIES = [
  { file: 'openscied-b4-hawksbeard.html', sections: '.hb-section', steps: [
    ['hb-predict', 'hb-dir-predict', 5], ['hb-release', 'hb-dir-release', 6],
    ['hb-compare', 'hb-dir-compare', 5], ['hb-explain', 'hb-dir-explain', 5]],
    // Rendered by JS only once seed data exist; checked against the label in the activity's script.
    later: { 'Quick check: Which total belongs on the bottom?': 'openscied-b4-hawksbeard.js' } },
  { file: 'openscied-b4-junco.html', sections: '.ju-stage', steps: [
    ['field', 'ju-dir-field', 5], ['aviary', 'ju-dir-aviary', 6], ['cort', 'ju-dir-cort', 6]], later: {} },
  { file: 'openscied-b4-rat-generations.html', sections: 'section[data-rg-step]', steps: [
    ['rg-predict', 'rg-dir-predict', 4], ['rg-model', 'rg-dir-model', 7],
    ['rg-analyze', 'rg-dir-analyze', 5], ['rg-explain', 'rg-dir-explain', 5]],
    later: { 'Apply modeled selection': 'openscied-b4-rat-generations.js', 'Population size': 'openscied-b4-rat-generations.js',
      '% showing resistance': 'openscied-b4-rat-generations.js', '% of allele copies that are R': 'openscied-b4-rat-generations.js' } },
  { file: 'openscied-b4-wildlife-corridor.html', sections: 'section[data-wc-step]', steps: [
    ['wc-predict', 'wc-dir-predict', 5], ['wc-model', 'wc-dir-model', 5], ['wc-explain', 'wc-dir-explain', 5]], later: {} },
];
// Optional filter for CI, e.g. `node tests/openscied-b4-directions.js junco` checks only the junco activity.
const ONLY = process.argv[2];
const RUN = ONLY ? ACTIVITIES.filter(a => a.file.includes(ONLY)) : ACTIVITIES;
if (ONLY && !RUN.length) { console.error('No B4 activity matches ' + ONLY); process.exit(1); }

/* Show every step at once (as the student reaches them one by one). The shared report tray then moves into
   the final step, where it shows its download and print buttons. */
async function showAll(page, sel) {
  await page.evaluate(sel => { for (const s of document.querySelectorAll(sel)) s.hidden = false; }, sel);
  await page.waitForTimeout(400);
}

async function inspect(page, act) {
  return page.evaluate(({ act, SUMMARY }) => {
    const norm = t => (t || '').replace(/\s+/g, ' ').trim();
    const nameOf = el => {
      if (el.getAttribute('aria-label')) return norm(el.getAttribute('aria-label'));
      const by = el.getAttribute('aria-labelledby');
      if (by) return norm(by.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' '));
      const labels = el.labels ? [...el.labels].map(l => l.textContent).join(' ') : '';
      return norm(labels + ' ' + (el.tagName === 'SELECT' || el.tagName === 'INPUT' ? '' : el.textContent));
    };
    const controls = [...document.querySelectorAll('button, summary, select, input, a[href], [role="button"]')]
      .filter(el => !el.closest('.ose-directions'));
    return act.steps.map(([sectionId, boxId, n]) => {
      const box = document.getElementById(boxId);
      if (!box) return { boxId, missing: true };
      const strongs = [...box.querySelectorAll('strong')].map(s => norm(s.textContent));
      return {
        boxId, n,
        inSection: box.closest(act.sections)?.id === sectionId,
        isDetails: box.tagName === 'DETAILS' && box.classList.contains('ose-directions'),
        open: box.open,
        now: box.previousElementSibling && box.previousElementSibling.classList.contains('ose-now') ? norm(box.previousElementSibling.textContent) : '',
        shown: norm(box.querySelector('.ose-show')?.textContent),
        summary: norm(box.querySelector(':scope > summary')?.textContent),
        count: box.querySelectorAll(':scope > ol > li').length,
        text: norm(box.textContent),
        names: strongs.map(s => ({ s, found: controls.some(el => {
          const name = nameOf(el);
          const visible = norm(el.textContent) + ' ' + (el.labels ? norm([...el.labels].map(l => l.textContent).join(' ')) : '');
          return name.includes(s) && visible.includes(s);
        }) })),
      };
    });
  }, { act, SUMMARY });
}

(async () => {
  const srv = await serve();
  const b = await launch();
  try {
    const ctx = await ctxFor(b, { width: 1366, height: 900 });
    await ctx.route(/gc\.zgo\.at/, r => r.abort());
    for (const act of RUN) {
      console.log('\n' + act.file);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(srv.url + act.file);
      await page.waitForTimeout(700);
      // The first step's box is visible before anything else is done.
      const first = act.steps[0][1];
      ok(await page.locator('#' + first).isVisible(), act.file + ': first step shows its directions on load');
      await showAll(page, act.sections);
      const res = await inspect(page, act);
      for (const r of res) {
        if (r.missing) { ok(false, r.boxId + ' directions box exists'); continue; }
        ok(r.isDetails && r.inSection, r.boxId + ' is an .ose-directions box inside its own step');
        // Compact form: a one-line "Now:" goal, with the numbered steps one click away (closed at first).
        ok(!r.open && /^Now: \S/.test(r.now) && r.now.split(/\s+/).length <= 16, r.boxId + ' starts closed under a one-line Now goal (' + r.now + ')');
        ok(r.shown === 'Show all ' + r.n + ' steps', r.boxId + ' link reads Show all ' + r.n + ' steps (found ' + r.shown + ')');
        ok(r.count === r.n, r.boxId + ' has ' + r.n + ' numbered steps (found ' + r.count + ')');
        for (const { s, found } of r.names) {
          if (found) { ok(true, r.boxId + ' names a real control: "' + s + '"'); continue; }
          const src = act.later[s] && fs.readFileSync(path.join(ROOT, act.later[s]), 'utf8');
          ok(!!src && src.includes("'" + s), r.boxId + ' names a control rendered later by the activity: "' + s + '"');
        }
      }
      const last = res[res.length - 1];
      ok(last && !last.missing && /saves by itself in this browser on this device/.test(last.text) &&
        /Preview report/.test(last.text) && /Download Word \(\.docx\)/.test(last.text) && /Print or save as PDF/.test(last.text) &&
        /does not turn it in/.test(last.text), act.file + ': last step explains saving and handing in');
      ok(errors.length === 0, act.file + ': no page errors ' + errors.join('; '));
      await page.close();
    }
    await ctx.close();

    const phone = await ctxFor(b, { width: 390, height: 844, dark: true, touch: true });
    await phone.route(/gc\.zgo\.at/, r => r.abort());
    for (const act of RUN) {
      const page = await phone.newPage();
      await page.goto(srv.url + act.file);
      await page.waitForTimeout(700);
      await showAll(page, act.sections);
      const r = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const bad = [...document.querySelectorAll('.ose-directions')].filter(d => {
          const b = d.getBoundingClientRect(); return b.left < -1 || b.right > w + 1;
        }).map(d => d.id);
        return { scroll: document.documentElement.scrollWidth <= w + 1, bad };
      });
      ok(r.scroll && !r.bad.length, act.file + ' at 390 px: no sideways scroll and every directions box fits ' + r.bad.join(','));
      await page.close();
    }
    await phone.close();
  } finally {
    await b.close();
    srv.close();
  }
  done('openscied-b4-directions');
})().catch(e => { console.error(e); process.exitCode = 1; });
