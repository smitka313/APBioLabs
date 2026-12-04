/* OpenSciEd B1: every step of the five Unit 1 activities opens with a one-line "Now:" goal and a closed, numbered
   .ose-directions box, and every control named in <strong> in those boxes is a real control
   on the page whose accessible name contains that text. Some controls only exist after the
   student does something (habitat trials, board-game turns, the report tray on the final step),
   so each activity plays far enough to create them and collects control names along the way.
   Also checks for sideways scrolling at 390 px with each step showing.
   Run: NODE_PATH=$(npm root -g) node tests/openscied-b1-directions.js */
const T = require('./_h');

const ACTIVITIES = {
  'openscied-b1-carrying-capacity.html': {
    steps: { 'cc-run': ['cc-run-directions', 7], 'cc-habitat': ['cc-habitat-directions', 7], 'cc-evidence': ['cc-evidence-directions', 6], 'cc-explain': ['cc-explain-directions', 6] },
    final: 'cc-explain',
    async play(p, collect) {
      await p.fill('#cc-prediction', 'I predict the herd grows, then levels off.');
      await p.click('#cc-finish'); await p.waitForTimeout(200); await collect();
      await p.click('#cc-compare'); await p.waitForTimeout(200); await collect();
      await p.click('.cc-nav [data-cc-go="habitat"]');
      await p.click('#cc-habitat-draw'); await collect();
      await p.selectOption('#cc-habitat-prediction', 'water');
      await p.click('#cc-habitat-start'); await collect();
      for (const trial of ['A', 'B']) {
        for (let i = 0; i < 40; i++) {
          const animals = p.locator('[data-habitat-animal]');
          let matched = false;
          for (let k = 0; k < await animals.count(); k++) {
            const a = animals.nth(k), need = await a.getAttribute('data-habitat-need');
            const station = p.locator(`[data-habitat-resource="${need}"][data-empty="false"]`);
            if (!await station.count()) continue;
            await a.click(); await station.click(); matched = true; break;
          }
          if (!matched) break;
        }
        await collect();
        await p.click('#cc-habitat-finish'); await p.waitForTimeout(150); await collect();
        if (trial === 'A') { await p.click('#cc-habitat-compare'); await collect(); }
      }
    },
  },
  'openscied-b1-field-notebook.html': {
    steps: { orient: ['sf-orient-directions', 5], explore: ['sf-explore-directions', 7], explain: ['sf-explain-directions', 6] },
    final: 'explain',
  },
  'openscied-b1-migration.html': {
    steps: { explore: ['mx-explore-directions', 7], evidence: ['mx-evidence-directions', 6], explain: ['mx-explain-directions', 5] },
    final: 'explain',
    async play(p, collect) {
      await p.click('.mx-pages [data-page="evidence"]'); await p.waitForTimeout(200); await collect();
    },
  },
  'openscied-b1-ripple.html': {
    steps: { build: ['rp-build-directions', 6], compare: ['rp-compare-directions', 6], explain: ['rp-explain-directions', 5] },
    final: 'explain',
  },
  'openscied-b1-serengeti.html': {
    steps: { 'sg-play': ['sg-play-directions', 7], 'sg-evidence': ['sg-evidence-directions', 5], 'sg-analyze': ['sg-analyze-directions', 5] },
    final: 'sg-analyze',
    async play(p, collect) {
      await p.locator('label:has-text("Solo")').click();
      for (let i = 0; i < 400; i++) {
        if (await p.locator('#sg-event-modal').isVisible().catch(() => false)) {
          await collect(); await p.locator('.sg-event-continue').click({ force: true }); await p.waitForTimeout(40); continue;
        }
        await collect();
        const next = p.locator('#sg-next, #sg-start').first();
        if (!await next.count()) break;
        if (/Analyze your evidence/.test(await next.textContent())) break;
        if (!await next.isEnabled()) {
          const travel = p.locator('#sg-travel-piece');
          if (await travel.isVisible()) await travel.selectOption('stay'); else break;
        }
        await next.click({ force: true });
        await p.waitForTimeout(40);
      }
      await p.click('.sg-tabs [data-page="evidence"]'); await p.waitForTimeout(200); await collect();
      await p.click('.sg-tabs [data-page="analyze"]'); await p.waitForTimeout(200); await collect();
    },
  },
};

// Every control in the document (hidden steps and closed dialogs included): visible text and accessible name.
const controlsIn = p => p.evaluate(() => {
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  const byIds = ids => ids.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' ');
  return [...document.querySelectorAll('button, summary, a[href], select, input, textarea, [role="button"]')].map(el => {
    const labels = el.labels ? [...el.labels].map(l => l.textContent).join(' ') : '';
    const field = /^(SELECT|INPUT|TEXTAREA)$/.test(el.tagName);
    const text = field ? norm(labels) : norm(el.textContent) || norm(labels);
    const name = norm(el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') && byIds(el.getAttribute('aria-labelledby'))) || labels || el.textContent);
    return { text, name };
  }).filter(c => c.text || c.name);
});

const showStep = (p, id) => p.evaluate(id => {
  const box = document.getElementById(id);
  if (!box) return;
  for (let n = box; n; n = n.parentElement) if (n.hidden) n.hidden = false;
}, id);

(async () => {
  const browser = await T.launch(), server = await T.serve();
  try {
    for (const [file, spec] of Object.entries(ACTIVITIES)) {
      console.log('\n' + file);
      const ctx = await T.ctxFor(browser, { width: 1366, height: 900 });
      const p = await T.open(ctx, file, '', server.url);
      const seen = new Map();
      const collect = async () => { for (const c of await controlsIn(p)) seen.set(c.text + '\u0000' + c.name, c); };
      await collect();

      const boxes = await p.evaluate(() => [...document.querySelectorAll('.ose-directions')].map(d => ({
        id: d.id, open: d.open, items: d.querySelectorAll(':scope > ol > li').length,
        summary: d.querySelector(':scope > summary')?.textContent.trim(),
        now: d.previousElementSibling && d.previousElementSibling.classList.contains('ose-now') ? d.previousElementSibling.textContent.trim() : '',
        shown: d.querySelector('.ose-show')?.textContent,
        step: (d.closest('section[id], section[data-page]') || {}).id || d.closest('section[data-page]')?.dataset.page || '',
        strong: [...d.querySelectorAll('li strong, .ose-directions-note strong')].map(s => s.textContent.replace(/\s+/g, ' ').trim()),
        text: d.textContent,
      })));
      for (const [step, [id, count]] of Object.entries(spec.steps)) {
        const box = boxes.find(b => b.id === id);
        T.ok(box && box.step === step, `${step}: has a directions box (#${id}) inside that step`);
        if (!box) continue;
        // Compact form: a one-line "Now:" goal, with the numbered steps one click away (closed at first).
        T.ok(!box.open, `${step}: the steps start closed`);
        T.ok(/^Now: \S/.test(box.now) && (box.now.match(/\S+/g) || []).length <= 16, `${step}: a one-line “Now:” goal comes first (“${box.now}”)`);
        T.ok(box.shown === `Show all ${count} steps`, `${step}: the link reads “Show all ${count} steps” (found “${box.shown}”)`);
        T.ok(box.items === count, `${step}: box has ${count} numbered steps (got ${box.items})`);
      }
      T.ok(boxes.length === Object.keys(spec.steps).length, `exactly one directions box per step (got ${boxes.length})`);
      const last = boxes.find(b => b.id === spec.steps[spec.final][0]);
      T.ok(last && /this browser on this device/.test(last.text) && /Preview report/.test(last.text) && /Download Word \(\.docx\)/.test(last.text),
        'final step says how work is saved and how to hand it in');

      if (spec.play) await spec.play(p, collect);
      // The report tray (Preview report, Download Word, Print) moves into the final step when it shows.
      await showStep(p, spec.steps[spec.final][0]);
      await p.waitForTimeout(300);
      await collect();
      const controls = [...seen.values()];
      const named = [...new Set(boxes.flatMap(b => b.strong))].filter(s => s !== 'For your report:' && s !== 'For the full investigation:');
      for (const label of named) {
        const hit = controls.find(c => c.text.includes(label) && c.name.includes(label));
        T.ok(hit, `control “${label}” exists with a matching accessible name`);
      }
      T.ok(!p.errors.length, 'no page errors' + (p.errors.length ? ': ' + p.errors.join(' | ') : ''));
      await ctx.close();

      const phone = await T.ctxFor(browser, { width: 390, height: 844, dark: true });
      const q = await T.open(phone, file, '', server.url);
      for (const [step, [id]] of Object.entries(spec.steps)) {
        await showStep(q, id);
        await q.waitForTimeout(150);
        const fits = await q.evaluate(id => document.documentElement.scrollWidth <= innerWidth + 1
          && !!document.getElementById(id) && document.getElementById(id).getBoundingClientRect().right <= innerWidth + 1, id);
        T.ok(fits, `390 px: ${step} has no sideways scroll and the box fits`);
      }
      await phone.close();
    }
  } finally {
    await browser.close();
    server.close();
    T.done('openscied-b1-directions');
  }
})();
