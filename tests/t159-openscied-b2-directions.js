/* Unit B.2 companions: every step, tab or section a student works through opens with a numbered
   .ose-directions box, open by default. Every button or control a box names in <strong> must exist
   on the page with that text both on screen and in its accessible name (checked across the states
   the activity moves through: before and after a burn, a yeast run, a night of tubes, a finished
   journey). The step that hands work in says how it is saved and names the report buttons.
   No sideways scroll at 390 px.
   Run: NODE_PATH=$(npm root -g) node tests/t159-openscied-b2-directions.js */
'use strict';
const T = require('./_h');

const HAND_IN = ['Preview report', 'Download Word (.docx)', 'Print or save as PDF'];
const SAVED = /in this browser on this device/;

// [section id, number of steps]; the hand-in step is marked with a third entry.
const PAGES = [
  // Burning Fuels uses the compact form: a one-line "Now:" goal, with the numbered steps one click away (closed at first).
  { file: 'openscied-b2-burn-lab.html', kind: 'steps', compact: true,
    tabs: ['Start here', 'Notice peat', 'Predict', 'Burn the fuels', 'Explain results', 'Sort matter & energy', 'Why peat burns', 'Finish & hand in'], steps: [['overview', 4], ['ideas', 4], ['fuels', 6], ['burn', 7], ['sense', 5], ['sort', 5], ['peat', 7], ['wrapup', 7, 'handin']] },
  { file: 'openscied-b2-fires.html', kind: 'steps', compact: true, steps: [['overview', 3], ['ideas', 4], ['plan', 5], ['yeast', 7], ['cards', 6], ['sense3', 6], ['hypothesis', 4], ['tilt', 7], ['sense5', 5], ['peat', 7], ['wrapup', 7, 'handin']] },
  { file: 'openscied-b2-peat-bog-lab.html', kind: 'steps', compact: true, steps: [['overview', 5], ['bog', 6], ['graph', 5], ['zombie', 6], ['warming', 6], ['trials', 7, 'handin'], ['model', 4]] },
  { file: 'openscied-b2-carbon-journey.html', kind: 'tabs', compact: true, steps: [['play', 7], ['evidence', 5], ['sense', 7, 'handin'], ['budget', 6, 'handin']] },
];

/* Every control now in the DOM (hidden ones too), with its on-screen text and its accessible name. */
function controls() {
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  const text = el => norm(el.textContent);
  const labelText = el => norm([...(el.labels || [])].map(l => l.textContent).join(' '));
  const name = el => {
    const by = el.getAttribute('aria-labelledby');
    if (by) return norm(by.split(/\s+/).map(id => document.getElementById(id)?.textContent || '').join(' '));
    if (el.getAttribute('aria-label')) return norm(el.getAttribute('aria-label'));
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return labelText(el);
    return text(el);
  };
  return [...document.querySelectorAll('button, a[href], select, input, textarea, summary, [role="button"], [role="tab"]')]
    .filter(el => !el.closest('.ose-directions'))
    .map(el => ({ name: name(el), shown: /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) ? labelText(el) : text(el) }));
}

async function collect(page, seen) {
  for (const c of await page.evaluate(controls)) seen.push(c);
}
const click = async (page, sel) => { const l = page.locator(sel).first(); if (await l.count() && await l.isVisible() && await l.isEnabled()) { await l.click(); await page.waitForTimeout(150); return true; } return false; };

/* Move each activity through the states its directions describe, collecting controls on the way. */
const WALK = {
  'openscied-b2-burn-lab.html': async (p, seen) => {
    await p.goto(p.url().split('#')[0] + '#burn'); await p.waitForTimeout(500); await collect(p, seen);
    await click(p, '[data-bn="weigh"]'); await click(p, '[data-bn="burn"]'); await collect(p, seen);
    await click(p, '[data-bn="skip"]'); await p.waitForTimeout(300); await collect(p, seen);
    await click(p, '[data-bn="after"]'); await p.waitForTimeout(300); await collect(p, seen);
    await p.goto(p.url().split('#')[0] + '#wrapup'); await p.waitForTimeout(600); await collect(p, seen);
  },
  'openscied-b2-fires.html': async (p, seen) => {
    await p.goto(p.url().split('#')[0] + '#yeast'); await p.waitForTimeout(500); await collect(p, seen);
    await click(p, '[data-dc="start"]'); await p.waitForTimeout(9000); await collect(p, seen);
    await p.goto(p.url().split('#')[0] + '#tilt'); await p.waitForTimeout(500); await collect(p, seen);
    await click(p, '[data-tl="plan"]'); await click(p, '[data-tl="start"]'); await collect(p, seen);
    await click(p, '[data-tl="skip"]'); await p.waitForTimeout(300); await click(p, '[data-tl="unwrap"]'); await p.waitForTimeout(300); await collect(p, seen);
    await p.goto(p.url().split('#')[0] + '#wrapup'); await p.waitForTimeout(600); await collect(p, seen);
  },
  'openscied-b2-peat-bog-lab.html': async (p, seen) => {
    await p.goto(p.url().split('#')[0] + '#trials'); await p.waitForTimeout(600); await collect(p, seen);
  },
  'openscied-b2-carbon-journey.html': async (p, seen) => {
    await collect(p, seen);
    for (let i = 0; i < 120; i++) {
      if (await p.locator('#complete-dialog[open]').count()) break;
      await collect(p, seen);
      const acted = await click(p, '#coverage-continue') || await click(p, '#finish') || await click(p, '#roll') ||
        await click(p, '#prediction-options button') || await click(p, '#record');
      if (!acted) await p.waitForTimeout(250);
    }
    T.ok(await p.locator('#complete-dialog[open]').count() === 1, 'carbon journey: the walk-through finishes a journey');
    await collect(p, seen);
    await click(p, '#analyze');
    await p.goto(p.url().split('#')[0] + '#sense'); await p.waitForTimeout(400);
    await click(p, '[data-page="sense"]'); await p.waitForTimeout(400); await collect(p, seen);
    await click(p, '[data-page="budget"]'); await p.waitForTimeout(600); await collect(p, seen);
  },
};

(async () => {
  const b = await T.launch(), srv = await T.serve();
  try {
    for (const page of PAGES) {
      console.log('\n' + page.file);
      const ctx = await T.ctxFor(b, { width: 1366, height: 900 });
      const p = await T.open(ctx, page.file, '', srv.url);
      await p.waitForTimeout(600);
      const boxes = await p.evaluate(({ kind, steps }) => steps.map(([id]) => {
        const host = document.getElementById(id);
        const all = host ? [...host.querySelectorAll('.ose-directions')] : [];
        const box = all[0];
        if (!box) return { id, count: 0 };
        // The box comes before the step's own work (panels, questions, scenes, controls).
        const work = host.querySelector('.panel, fieldset, .scene-host, .journey-game, select, textarea, input, #carbon-budget-host, .key-compare, .bog-lab, .chart-box, .zombie, .climate, .callout, .fuel-grid, #questions');
        return {
          id, count: all.length, open: box.open, tag: box.tagName,
          now: (box.previousElementSibling?.matches('p.ose-now') ? box.previousElementSibling.textContent.replace(/\s+/g, ' ').trim() : ''),
          shown: box.querySelector(':scope > summary .ose-show')?.textContent.trim(),
          summary: box.querySelector(':scope > summary')?.textContent.trim(),
          items: box.querySelectorAll(':scope > ol > li').length,
          longest: Math.max(...[...box.querySelectorAll(':scope > ol > li')].map(li => (li.textContent.match(/\S+/g) || []).length)),
          strongs: [...box.querySelectorAll('strong')].map(s => s.textContent.replace(/\s+/g, ' ').trim()),
          text: box.textContent.replace(/\s+/g, ' '),
          first: !work || Boolean(box.compareDocumentPosition(work) & Node.DOCUMENT_POSITION_FOLLOWING),
        };
      }), page);
      if (page.tabs) {
        const tabs = await p.evaluate(() => [...document.querySelectorAll('nav a[href^="#"] span:not(.n)')].map(s => s.textContent.trim()).filter(Boolean));
        T.ok(JSON.stringify(tabs.slice(0, page.tabs.length)) === JSON.stringify(page.tabs), `tab names say what to do: ${tabs.join(' · ')}`);
        const steps = await p.evaluate(() => [...document.querySelectorAll('section.step[data-step]')].map(s => s.dataset.step));
        T.ok(JSON.stringify(steps) === JSON.stringify(page.tabs), 'each section’s name matches its tab');
      }
      const seen = [];
      await collect(p, seen);
      await WALK[page.file](p, seen);
      for (const [i, [id, n, role]] of page.steps.entries()) {
        const r = boxes[i];
        T.ok(r.count === 1, `${id}: exactly one directions box (found ${r.count})`);
        if (!r.count) continue;
        if (page.compact) {
          T.ok(r.tag === 'DETAILS' && !r.open, `${id}: the steps are a <details> that starts closed`);
          T.ok(/^Now: \S/.test(r.now) && (r.now.match(/\S+/g) || []).length <= 16, `${id}: a one-line “Now:” goal comes first (“${r.now}”)`);
          T.ok(r.shown === `Show all ${n} steps`, `${id}: the link reads “Show all ${n} steps” (found “${r.shown}”)`);
        } else {
          T.ok(r.tag === 'DETAILS' && r.open, `${id}: the box is a <details> that starts open`);
          T.ok(r.summary === 'Directions: what to do in this step', `${id}: summary reads "Directions: what to do in this step"`);
        }
        T.ok(r.items === n && n >= 3 && n <= 7, `${id}: ${n} numbered steps (found ${r.items})`);
        T.ok(r.longest <= 40, `${id}: each step is short (longest ${r.longest} words)`);
        T.ok(r.first, `${id}: the box comes before the step’s own work`);
        const missing = [...new Set(r.strongs)].filter(t => !seen.some(c => c.name.includes(t) && c.shown.includes(t)));
        T.ok(missing.length === 0, `${id}: every named control (${r.strongs.length}) exists with that text on screen and in its accessible name` + (missing.length ? ' — missing: ' + missing.join(' | ') : ''));
        if (role === 'handin') {
          T.ok(SAVED.test(r.text), `${id}: says work is saved in this browser on this device`);
          T.ok(HAND_IN.every(t => r.strongs.includes(t)), `${id}: names ${HAND_IN.join(', ')}`);
          T.ok(/hand it in|Hand in/i.test(r.text), `${id}: says how to hand the report in`);
        }
      }
      T.ok(p.errors.length === 0, 'no page errors' + (p.errors.length ? ': ' + p.errors.join('; ') : ''));
      await ctx.close();

      // Phone width, dark: no sideways scroll in any step or tab, and each box fits the screen.
      const phone = await T.ctxFor(b, { width: 390, height: 844, dark: true });
      const q = await T.open(phone, page.file, '', srv.url);
      for (const [id] of page.steps) {
        if (page.kind === 'tabs') {
          if (id === 'budget') continue; // locked until a journey is finished
          await q.locator(`[data-page="${id}"]`).click(); await q.waitForTimeout(300);
        } else { await q.goto(srv.url + page.file + '#' + id); await q.waitForTimeout(400); }
        const m = await q.evaluate(id => {
          const box = document.getElementById(id)?.querySelector('.ose-directions');
          const r = box?.getBoundingClientRect();
          return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, left: r?.left, right: r?.right, w: innerWidth, shown: Boolean(r && r.width) };
        }, id);
        T.ok(m.over <= 0 && m.shown && m.left >= 0 && m.right <= m.w, `390 px dark, ${id}: box shown inside the screen and no sideways scroll (overflow ${m.over}px)`);
      }
      await phone.close();
    }

    // Journey play screen on phones: the steps start closed under a one-line Now goal, so the one-screen play view fits with Roll
    // and the board showing; opening them (one tap) lets the page scroll, and Roll can still be reached.
    for (const [w, h] of [[375, 667], [390, 844]]) {
      const ctx = await T.ctxFor(b, { width: w, height: h, dark: true });
      const p = await T.open(ctx, 'openscied-b2-carbon-journey.html', 'play', srv.url);
      const inView = sel => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.height > 0; }, sel);
      T.ok(!(await p.locator('#journey-directions').evaluate(d => d.open)) && await p.locator('#journey-directions > summary').isVisible(), `${w}×${h}: Journey steps start closed with the Show all link visible`);
      const fit = await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1);
      T.ok(fit && await inView('#roll') && await inView('#board'), `${w}×${h}: with the steps closed the play view fits one screen with Roll and the board showing`);
      await p.locator('#journey-directions > summary').click(); await p.waitForTimeout(200);
      await p.locator('#roll').scrollIntoViewIfNeeded();
      T.ok(await inView('#roll') && await p.locator('#roll').isEnabled(), `${w}×${h}: Roll the die can be scrolled into view while the steps are open`);
      await ctx.close();
    }
  } finally {
    await b.close(); srv.close();
  }
  T.done('t159-openscied-b2-directions');
})().catch(e => { console.error(e); process.exitCode = 1; });
