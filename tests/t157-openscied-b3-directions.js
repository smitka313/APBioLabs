/* OpenSciEd B3: every step of each activity opens with a numbered "Directions" box (.ose-directions).
   Checks, for each activity and step: the box exists and is open, it has the expected number of steps,
   and every control named in <strong> exists on the page with an accessible name that contains its
   visible text (hidden steps and closed dialogs included). The last step of each activity says how work
   is saved and how to hand it in. Also checks that no step scrolls sideways at 390 px.
   Run: NODE_PATH=$(npm root -g) node tests/openscied-b3-directions.js */
const { ok, done, launch, ctxFor, serve } = require('./_h');

const SUMMARY = 'Directions: what to do in this step';
const ACTIVITIES = [
  { file: 'openscied-b3-cell-cycle.html', paged: true, boxes: {
    'cc-dir-overview': 3, 'cc-dir-background': 4, 'cc-dir-cell-game': 5, 'cc-dir-growth-model': 4, 'cc-dir-analyze': 6, 'cc-dir-submit': 3 } },
  { file: 'openscied-b3-dna-p53.html', paged: true, compact: true, boxes: {
    'p53-dir-overview': 3, 'p53-dir-ideas': 4, 'p53-dir-fork': 6, 'p53-dir-sense5': 5, 'p53-dir-checklist': 5,
    'p53-dir-explain': 6, 'p53-dir-expression': 6, 'p53-dir-sense6': 5, 'p53-dir-wrapup': 5 } },
  { file: 'openscied-b3-inheritance-environment.html', paged: true, compact: true, boxes: {
    'ie-dir-overview': 4, 'ie-dir-ideas': 4, 'ie-dir-families': 5, 'ie-dir-reader': 3, 'ie-dir-lakita': 6, 'ie-dir-twogene': 5,
    'ie-dir-passing': 7, 'ie-dir-exit8': 3, 'ie-dir-envideas': 3, 'ie-dir-skindata': 6, 'ie-dir-plan': 7, 'ie-dir-yeast': 7,
    'ie-dir-uvdna': 4, 'ie-dir-wrapup': 4 } },
  { file: 'openscied-b3-tissue-slides.html', compact: true, boxes: { 'ts-directions': 5 } },
  { file: 'openscied-b3-screening.html', compact: true, boxes: { 'sd-directions-map': 7, 'sd-directions-explain': 6 } },
];
// DNA Workshop renders one box whose steps follow the current workbench step.
const WORKSHOP = { file: 'openscied-b3-dna-workshop.html', steps: { nucleotide: 5, build: 6, copy: 6, rna: 5, chain: 6, sort: 5 } };

/* In the page: list each <strong> in a directions box whose name cannot be found as a control.
   A name matches a button, link, summary, form control, label, legend, heading, caption or named group whose
   text contains it. When the text belongs to an interactive control, that control's accessible name
   (aria-label, aria-labelledby, its <label>, or its text) must contain the visible text too. */
function missingNames(root) {
  const norm = t => (t || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const INTERACTIVE = 'button,a[href],summary,select,input,textarea,[role=button],[role=tab],[role=switch],[role=radio]';
  const CANDS = INTERACTIVE + ',label,legend,h1,h2,h3,h4,h5,caption,th,[role=group][aria-label]';
  const accName = el => {
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
    const by = el.getAttribute('aria-labelledby');
    if (by) return by.split(/\s+/).map(id => (document.getElementById(id) || {}).textContent || '').join(' ');
    if (el.labels && el.labels.length) return [...el.labels].map(l => l.textContent).join(' ');
    return el.textContent;
  };
  const all = [...document.querySelectorAll(CANDS)].filter(el => !el.closest('.ose-directions'));
  const scope = root ? [document.querySelector(root)].filter(Boolean) : [...document.querySelectorAll('.ose-directions')];
  const missing = [];
  for (const box of scope) for (const s of box.querySelectorAll('li strong')) {
    const want = norm(s.textContent);
    // Form fields are found by their label (a select's option text is not its name).
    const shown = el => el.matches('select,input,textarea') ? accName(el) : el.matches('[role=group]') ? el.getAttribute('aria-label') + ' ' + el.textContent : el.textContent;
    const hits = all.filter(el => norm(shown(el)).includes(want));
    const controls = hits.filter(el => el.matches(INTERACTIVE));
    const found = controls.length ? controls.some(el => norm(accName(el)).includes(want)) : hits.length > 0;
    if (!found) missing.push((box.id || '') + ': ' + s.textContent.trim());
  }
  return missing;
}

async function checkBoxes(p, boxes, label, compact) {
  for (const [id, count] of Object.entries(boxes)) {
    const info = await p.evaluate(id => {
      const d = document.getElementById(id);
      if (!d) return null;
      return { tag: d.tagName, cls: d.classList.contains('ose-directions'), open: d.open, summary: d.querySelector(':scope > summary')?.textContent.trim(),
        items: d.querySelectorAll(':scope > ol > li').length, empty: [...d.querySelectorAll(':scope > ol > li')].some(li => !li.textContent.trim()) };
    }, id);
    ok(!!info, label + ' ' + id + ': directions box exists');
    if (!info) continue;
    if (compact) {
      // Compact form (as in Burning Fuels): a one-line "Now:" goal, then the numbered steps one click away, closed at first.
      const c = await p.evaluate(id => { const d = document.getElementById(id), n = d.previousElementSibling; return { tag: d.tagName, open: d.open, shown: d.querySelector(':scope > summary .ose-show')?.textContent.trim(), now: n && n.matches('p.ose-now') ? n.textContent.replace(/\s+/g, ' ').trim() : '' }; }, id);
      ok(c.tag === 'DETAILS' && info.cls && !c.open, label + ' ' + id + ': compact .ose-directions box that starts closed');
      ok(/^Now: \S/.test(c.now) && (c.now.match(/\S+/g) || []).length <= 16, label + ' ' + id + ': a one-line "Now:" goal comes first ("' + c.now + '")');
      ok(c.shown === 'Show all ' + count + ' steps', label + ' ' + id + ': the link reads "Show all ' + count + ' steps"');
    } else {
    ok(info.tag === 'DETAILS' && info.cls && info.open, label + ' ' + id + ': is an open .ose-directions box');
    ok(info.summary === SUMMARY, label + ' ' + id + ': summary reads "' + SUMMARY + '"');
    }
    ok(info.items === count && !info.empty, label + ' ' + id + ': has ' + count + ' numbered steps (found ' + info.items + ')');
  }
}

async function handIn(p, id, label) {
  const text = await p.evaluate(id => document.getElementById(id)?.textContent.replace(/\s+/g, ' ') || '', id);
  ok(/Preview report/.test(text) && /download or print/.test(text) && /this browser on this device/.test(text),
    label + ': the last step says how work is saved and how to hand it in');
}

async function noSideScroll(p, label) {
  const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth,
    boxes: [...document.querySelectorAll('.ose-directions')].filter(d => d.offsetWidth).every(d => { const b = d.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth + 0.5; }) }));
  ok(r.sw <= r.w + 1 && r.boxes, label + ': no sideways scroll at 390 px (scrollWidth ' + r.sw + ', width ' + r.w + ')');
}

(async () => {
  const server = await serve();
  const browser = await launch();
  try {
    for (const a of ACTIVITIES) {
      const ctx = await ctxFor(browser, { width: 1366, height: 900, reduced: true });
      const p = await ctx.newPage();
      await p.goto(server.url + a.file); await p.waitForTimeout(800);
      await checkBoxes(p, a.boxes, a.file, a.compact);
      // Some models build their controls the first time their section is shown.
      if (a.paged) for (const id of await p.evaluate(() => [...document.querySelectorAll('main > section.step')].map(s => s.id))) {
        await p.evaluate(id => { location.hash = id; }, id); await p.waitForTimeout(200);
      }
      let missing = await p.evaluate(missingNames, null);
      // A name counts as found if it was on the page before or after the activity moved on.
      const keep = (before, after) => before.filter(m => after.includes(m));
      // A few controls change their label as the activity moves on. Move the activity to that state, then look again.
      if (missing.length && a.file === 'openscied-b3-screening.html') {
        await p.click('#sd-run'); await p.waitForTimeout(400);
        for (const d of await p.$$('dialog[open] #sd-popup-close')) await d.click().catch(() => {});
        missing = keep(missing, await p.evaluate(missingNames, null));
      }
      if (missing.length && a.file === 'openscied-b3-cell-cycle.html') {
        await p.evaluate(() => { location.hash = 'analyze'; }); await p.waitForTimeout(300);
        for (let i = 0; i < 3; i++) { await p.click('#analysis-next'); await p.waitForTimeout(150); }
        missing = keep(missing, await p.evaluate(missingNames, null));
      }
      if (missing.length && a.file === 'openscied-b3-inheritance-environment.html') {
        await p.evaluate(() => { location.hash = 'yeast'; }); await p.waitForTimeout(400);
        await p.getByRole('button', { name: '1 · Spread yeast on every dish' }).click(); await p.waitForTimeout(300);
        await p.getByRole('button', { name: '2 · Switch on the UV lamp' }).click();
        missing = keep(missing, await p.evaluate(missingNames, null)); // "Skip ahead for class" shows while the yeast grow.
        await p.getByRole('button', { name: 'Skip ahead for class' }).click(); await p.waitForTimeout(400);
        await p.locator('#yeast button', { hasText: /^Dish 1/ }).first().click(); await p.waitForTimeout(300);
        missing = keep(missing, await p.evaluate(missingNames, null));
      }
      ok(missing.length === 0, a.file + ': every control named in the directions exists with a matching accessible name' + (missing.length ? ' (missing: ' + missing.join(' | ') + ')' : ''));
      const ids = Object.keys(a.boxes);
      await handIn(p, ids[ids.length - 1], a.file);
      await ctx.close();
    }

    // DNA Workshop: complete every step in a saved record, then visit each step.
    {
      const ctx = await ctxFor(browser, { width: 1366, height: 900, reduced: true });
      const p = await ctx.newPage();
      await p.goto(server.url + WORKSHOP.file); await p.waitForTimeout(600);
      const fresh = await p.evaluate(() => [...document.querySelectorAll('#dw-directions-list > li')].map(li => li.textContent));
      ok(fresh.length === WORKSHOP.steps.nucleotide, 'workshop: Nucleotide shows ' + WORKSHOP.steps.nucleotide + ' steps on first load');
      ok(/Next: Build DNA/.test(fresh.join(' ')), 'workshop: Nucleotide directions name the real Next button');
      await p.evaluate(() => {
        const M = window.DNAWorkshopLogic; let progress = M.create(4242); const actions = [];
        for (const id of ['nucleotide', 'build', 'copy', 'rna', 'chain', 'sort'])
          for (const slot of M.stage(id, progress).slots) { const r = M.place(progress, slot.id, slot.expected); if (r.ok) { progress = r.progress; actions.push(slot.id); } }
        localStorage.setItem('aplab:openscied:b3-dna-workshop:v1', JSON.stringify({ v: 1, step: 'nucleotide', progress, actions, answers: {}, person: {}, lastVisitedAt: Date.now() }));
      });
      await p.reload(); await p.waitForTimeout(600);
      for (const [step, count] of Object.entries(WORKSHOP.steps)) {
        await p.click('[data-dw-go="' + step + '"]'); await p.waitForTimeout(200);
        const info = await p.evaluate(() => { const d = document.getElementById('dw-directions'); if (!d) return { open: false, items: 0, text: '' }; const nw = d.previousElementSibling; return { now: nw && nw.classList.contains('ose-now') ? nw.textContent.trim() : '', shown: (d.querySelector('.ose-show') || {}).textContent, open: d.open, cls: d.classList.contains('ose-directions'), summary: d.querySelector('summary')?.textContent.trim(), items: d.querySelectorAll('ol > li').length, next: document.getElementById('dw-next').hidden ? '' : document.getElementById('dw-next').textContent, text: d.textContent }; });
        ok(!info.open && info.cls && /^Now: \S/.test(info.now) && info.now.split(/\s+/).length <= 16, 'workshop ' + step + ': closed directions box under a one-line Now goal (' + info.now + ')');
        ok(info.shown === 'Show all ' + count + ' steps', 'workshop ' + step + ': the link reads Show all ' + count + ' steps (found ' + info.shown + ')');
        ok(info.items === count, 'workshop ' + step + ': has ' + count + ' numbered steps (found ' + info.items + ')');
        ok(!info.next || info.text.includes(info.next), 'workshop ' + step + ': names the Next button exactly as shown (' + (info.next || 'none') + ')');
        const missing = await p.evaluate(missingNames, '#dw-directions');
        ok(missing.length === 0, 'workshop ' + step + ': every control named exists with a matching accessible name' + (missing.length ? ' (missing: ' + missing.join(' | ') + ')' : ''));
        if (step === 'sort') await handIn(p, 'dw-directions', 'workshop sort');
      }
      await ctx.close();
    }

    // Cell game: while a round runs on a wide screen the board fills the window, so the box starts closed there
    // (one click opens it). Before the game starts it is open.
    {
      const ctx = await ctxFor(browser, { width: 1440, height: 900, reduced: true });
      const p = await ctx.newPage();
      await p.goto(server.url + 'openscied-b3-cell-cycle.html#cell-game'); await p.waitForTimeout(600);
      const hasBox = await p.evaluate(() => !!document.getElementById('cc-dir-cell-game'));
      ok(hasBox && await p.evaluate(() => document.getElementById('cc-dir-cell-game').open), 'cell game: directions open before the game starts');
      if (hasBox) {
      await p.click('#start-round1'); await p.waitForTimeout(400);
      const run = await p.evaluate(() => { const d = document.getElementById('cc-dir-cell-game'), s = d.querySelector('summary').getBoundingClientRect(), b = document.getElementById('cell-board').getBoundingClientRect();
        return { open: d.open, summary: s.height > 0, board: b.bottom <= innerHeight }; });
      ok(!run.open && run.summary && run.board, 'cell game: during a round at 1440 px the box starts closed, its summary shows, and the board fits the window');
      await p.click('#cc-dir-cell-game > summary'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.getElementById('cc-dir-cell-game').open), 'cell game: one click opens the directions during a round');
      await p.click('#roll-dice'); await p.waitForTimeout(400);
      ok(await p.evaluate(() => document.getElementById('cc-dir-cell-game').open), 'cell game: a box the student opened stays open after a turn');
      }
      await ctx.close();
    }

    // 390 px, dark: no sideways scroll on any step.
    for (const a of [...ACTIVITIES, { file: WORKSHOP.file }]) {
      const ctx = await ctxFor(browser, { width: 390, height: 844, dark: true, reduced: true });
      const p = await ctx.newPage();
      await p.goto(server.url + a.file); await p.waitForTimeout(700);
      if (a.paged) {
        const sections = await p.evaluate(() => [...document.querySelectorAll('main > section.step')].map(s => s.id));
        for (const id of sections) { await p.evaluate(id => { location.hash = id; }, id); await p.waitForTimeout(250); await noSideScroll(p, a.file + ' #' + id); }
      } else await noSideScroll(p, a.file);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  done('openscied-b3-directions');
})().catch(e => { console.error(e); process.exitCode = 1; });
