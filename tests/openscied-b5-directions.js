/* OpenSciEd Unit 5: every step of the five B5 activities opens with a numbered
   "Directions: what to do in this step" box (.ose-directions).
   Checks per step: the box exists right under the step heading, is open, has the
   expected number of steps, and every control it names in <strong> exists on the
   page with an accessible name containing that visible text (hidden steps and
   closed dialogs included). The last step also explains saving and handing in.
   Also checks that no step scrolls sideways at 390 px.
   Run: NODE_PATH=$(npm root -g) node tests/openscied-b5-directions.js [ancestry|hybrid|speciation|thermoregulation|wapusk] */
'use strict';
const { ok, done, launch, ctxFor, serve } = require('./_h');

const ACTIVITIES = {
  ancestry: { panels: ['traits', 'dna', 'tree', 'explain'], counts: [6, 6, 5, 4], box: p => 'ba-directions-' + p },
  hybrid: { panels: ['ice', 'family', 'model', 'claim'], counts: [6, 6, 5, 6], box: p => 'hy-directions-' + p },
  speciation: { panels: ['cycles', 'fossils', 'traits', 'argument'], counts: [6, 5, 6, 6], box: p => 'ice-directions-' + p },
  thermoregulation: { panels: ['field', 'treadmill', 'human', 'model'], counts: [6, 6, 6, 5], box: p => 'th-directions-' + p },
  wapusk: { panels: ['wb-sightings', 'wb-scale', 'wb-regions', 'wb-model'], counts: [6, 6, 5, 5], box: p => 'wb-directions-' + p.slice(3) },
};
const ROLES = ['button', 'slider', 'combobox', 'textbox', 'spinbutton', 'link', 'radio', 'checkbox'];
const only = process.argv.slice(2);

async function named(page, text) {
  for (const role of ROLES) if (await page.getByRole(role, { name: text, includeHidden: true }).count()) return true;
  return false;
}

(async () => {
  const srv = await serve();
  const browser = await launch();
  try {
    for (const [name, a] of Object.entries(ACTIVITIES)) {
      if (only.length && !only.includes(name)) continue;
      console.log('\n' + name);
      const ctx = await ctxFor(browser, { width: 1366, height: 900 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await ctx.route(/gc\.zgo\.at|youtube|openscied-uploads/, r => r.abort());
      await page.goto(srv.url + 'openscied-b5-' + name + '.html');
      await page.waitForTimeout(500);
      const pending = [];
      for (const [i, panel] of a.panels.entries()) {
        const id = a.box(panel);
        const info = await page.evaluate(([panelId, boxId]) => {
          const box = document.getElementById(boxId), section = document.getElementById(panelId);
          if (!box) return null;
          return {
            inPanel: box.closest('section') === section,
            afterHeading: box.previousElementSibling?.classList.contains('ose-now') && box.previousElementSibling.previousElementSibling?.tagName === 'H2',
            now: box.previousElementSibling?.textContent.trim(), shown: box.querySelector('.ose-show')?.textContent,
            cls: box.matches('details.ose-directions'), open: box.open,
            summary: box.querySelector(':scope > summary')?.textContent.trim(),
            steps: box.querySelectorAll(':scope > ol > li').length,
            strong: [...box.querySelectorAll('li strong')].map(s => s.textContent.trim()),
            text: box.textContent,
          };
        }, [panel, id]);
        ok(info, `${name}/${panel}: directions box #${id} exists`);
        if (!info) continue;
        ok(info.cls && info.inPanel && info.afterHeading, `${name}/${panel}: box is a details.ose-directions under the Now line, right below the step heading`);
        // Compact form: a one-line "Now:" goal, with the numbered steps one click away (closed at first).
        ok(!info.open && /^Now: \S/.test(info.now) && info.now.split(/\s+/).length <= 16, `${name}/${panel}: steps start closed under a one-line Now goal (${info.now})`);
        ok(info.shown === `Show all ${a.counts[i]} steps`, `${name}/${panel}: the link reads Show all ${a.counts[i]} steps (got ${info.shown})`);
        ok(info.steps === a.counts[i], `${name}/${panel}: ${a.counts[i]} numbered steps (got ${info.steps})`);
        ok(info.strong.length > 0, `${name}/${panel}: names at least one control`);
        for (const text of info.strong) {
          if (await named(page, text)) ok(true, `${name}/${panel}: control "${text}" exists`);
          else pending.push([panel, text]);
        }
        if (i === a.panels.length - 1) {
          ok(/Preview report/.test(info.text) && /Download Word \(\.docx\)/.test(info.text) && /Print or save as PDF/.test(info.text),
            `${name}/${panel}: last step says how to preview and save a report`);
          ok(/this browser on this device/.test(info.text) && /hand in/.test(info.text),
            `${name}/${panel}: last step says where work is saved and how to hand it in`);
        }
      }
      // Some report buttons appear only inside the Preview report dialog until the final step is open.
      if (pending.length) {
        await page.getByRole('button', { name: 'Preview report' }).first().click();
        await page.waitForTimeout(300);
        for (const [panel, text] of pending) ok(await named(page, text), `${name}/${panel}: control "${text}" exists (preview dialog)`);
        await page.keyboard.press('Escape');
      }
      ok(errors.length === 0, `${name}: no page errors ${errors.join(' | ')}`);
      await ctx.close();

      // 390 px: no sideways scroll on any step, and the box fits.
      const phone = await ctxFor(browser, { width: 390, height: 844, dark: true });
      await phone.route(/gc\.zgo\.at|youtube|openscied-uploads/, r => r.abort());
      const pp = await phone.newPage();
      await pp.goto(srv.url + 'openscied-b5-' + name + '.html');
      await pp.waitForTimeout(400);
      for (const panel of a.panels) {
        const m = await pp.evaluate(([panels, show, boxId]) => {
          for (const p of panels) document.getElementById(p).hidden = p !== show;
          const box = document.getElementById(boxId), r = box ? box.getBoundingClientRect() : { left: -1, right: 1e9 };
          return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, left: r.left, right: r.right };
        }, [a.panels, panel, a.box(panel)]);
        ok(m.sw <= m.cw && m.left >= 0 && m.right <= m.cw, `${name}/${panel}: no sideways scroll at 390 px (scrollWidth ${m.sw}, box ${Math.round(m.left)}–${Math.round(m.right)})`);
      }
      await phone.close();
    }
  } finally {
    await browser.close();
    srv.close();
  }
  done('openscied-b5-directions');
})();
