/* Focused preview browser regression. Run via node tests/carrying-capacity-browser.cjs.
   Set CARRYING_CAPACITY_SCREENSHOTS to save screenshots for visual review. */
'use strict';

const assert = require('node:assert/strict');
const {isDeepStrictEqual} = require('node:util');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve, routeLibs } = require('./_h');

const FILE = 'openscied-b1-carrying-capacity.html';
const DASHBOARD = 'openscied-dashboard.html';
const SHOTS = process.env.CARRYING_CAPACITY_SCREENSHOTS;
const AXE = require.resolve('axe-core/axe.min.js');
const TEXT = {
  prediction: 'With less grass, the herd will have less food available.',
  claim: 'The simulated grass comparison tests my prediction by changing food availability.',
  shortage: 'If there are more wildebeest than grass units, only the fed animals survive and half of those, rounded down, add a calf.',
  longRun: 'With unchanged rules, I expect the herd to keep rising and falling inside the late-round band instead of increasing forever.',
  migration: 'Moving between seasonal grazing areas makes more grass accessible over a year, so more wildebeest can persist.',
  limit: 'The short classroom trial does not measure disease, migration or weather in the real ecosystem.',
  fieldRise: 'The earlier increase was much faster than the long-term change. Disease control reduced mortality.',
  fieldFall: 'A negative net rate shows the herd got smaller; it does not show the cause without more evidence.'
};
const viewportCases = [
  { name: '390-dark', width: 390, height: 844, dark: true, touch: true },
  { name: '768-light', width: 768, height: 1024 },
  { name: '1366-light', width: 1366, height: 768 },
  { name: '1920-light', width: 1920, height: 1080 }
];
let checks = 0;
const check = (condition, message) => {
  assert.ok(condition, message);
  checks++;
  console.log('ok: ' + message);
};
const go = (p, panel) => p.locator(`button[data-cc-go="${panel}"]:visible`).first().click();
const explainPicker = p => p.locator('#cc-explain-question');
const explainPrev = p => p.locator('#cc-explain-prev');
const explainNext = p => p.locator('#cc-explain-next');
const normalizeReport = text => text.replace(/\r\n/g, '\n').trim();

async function explainQuestion(p, key) {
  const picker = explainPicker(p);
  if (await picker.inputValue() !== key) await picker.selectOption(key);
  const response = p.locator('#cc-' + key);
  await response.waitFor({ state: 'visible' });
  return response;
}

const EXPLAIN_WRITING = {
  claim: TEXT.claim, 'shortage-rule': TEXT.shortage, 'long-run': TEXT.longRun,
  'migration-claim': TEXT.migration, limit: TEXT.limit
};
async function explainMatches(p, snapshot) {
  for (const [key, expected] of Object.entries(snapshot)) {
    if (await (await explainQuestion(p, key)).inputValue() !== expected) return false;
  }
  return true;
}

const EVIDENCE_STAT_KEYS = ['start', 'grass', 'survived', 'births', 'deaths', 'end'];
const modelRound = p => p.locator('#cc-explain-round');
const modelTrial = p => p.locator('#cc-explain-trial');
const evidenceRoundRows = p => p.locator('#cc-explain-round-data');
const currentExplain = p => p.locator('.cc-nav [data-cc-go="explain"][aria-current="page"]');

const readExplainRound = async p => evidenceRoundRows(p).evaluate((box, keys) =>
  keys.map(key => {
    const raw = box.querySelector('[data-cc-stat="' + key + '"]')?.textContent.trim();
    return raw && /^\d+$/.test(raw) ? Number(raw) : null;
  }), EVIDENCE_STAT_KEYS);
const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function readModelEvidenceBesidePrompt(p) {
  const url = p.url();
  const choose = explainPicker(p);
  check(await modelRound(p).inputValue() === '6' && await modelTrial(p).inputValue() === 'baseline' &&
    sameList(await readExplainRound(p), [13, 7, 7, 3, 6, 10]),
    'Explain initially shows the first baseline shortage with all six model counts');
  await modelRound(p).selectOption('8');
  check(await evidenceRoundRows(p).isVisible() && sameList(await readExplainRound(p), [15, 5, 5, 2, 10, 7]),
    'choosing baseline round 8 beside the prompt shows its exact counts including 10 deaths');
  await modelTrial(p).selectOption('comparison');
  await modelRound(p).selectOption('8');
  check(sameList(await readExplainRound(p), [7, 6, 6, 3, 1, 9]) &&
    await currentExplain(p).isVisible() && await p.locator('#cc-shortage-rule').isVisible() &&
    await choose.inputValue() === 'shortage-rule' &&
    await p.locator('#cc-shortage-rule').inputValue() === TEXT.shortage && p.url() === url,
    'switching to comparison round 8 changes the evidence without backtracking or losing the question');
}

const lateEvidence = (p, trial) => p.locator(
  '#cc-writing-late [data-cc-late-trial="' + trial + '"] [data-cc-late-round]');
const publishedEvidence = p => p.locator('#cc-writing-field-data');

async function readLateEvidence(p, trial) {
  return lateEvidence(p, trial).evaluateAll(nodes => nodes.map(el => {
    const number = el.textContent.trim().match(/\d+/g)?.at(-1);
    return [Number(el.dataset.ccLateRound), number ? Number(number) : null];
  }));
}

async function compactExplain(p, label, maxFormSpan) {
  const picker = explainPicker(p);
  check(await p.locator('#cc-explain textarea:visible').count() === 1 &&
    await picker.evaluate(el => !!el.labels?.length) && await fit(p, '#cc-explain-question'),
    label + ': the labeled picker exposes one question and does not overflow');
  await p.locator('#cc-explain [data-ose-report-final]').getByRole('button', { name: 'Preview report' }).waitFor({ state: 'visible' });
  const compact = await p.locator('#cc-explain').evaluate(el => {
    const rect = selector => el.querySelector(selector).getBoundingClientRect();
    const pick = rect('#cc-explain-question'), action = rect('[data-ose-report-final] button');
    return {span: action.bottom - pick.top, actionVisible: action.height > 0,
      details: [...el.querySelectorAll('details[data-cc-evidence]')].length};
  });
  check(compact.actionVisible && compact.span > 0 && compact.span <= maxFormSpan && compact.details === 4,
    label + ': the active prompt and report action stay together with four collapsible evidence groups ' + JSON.stringify(compact));
}

async function shot(p, name, fullPage = false) {
  if (!SHOTS) return;
  await fs.mkdir(SHOTS, { recursive: true });
  await p.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage, animations: 'disabled', timeout: 7000 });
}

async function rounds(p, round) {
  await p.waitForFunction(n => document.querySelector('#cc-round')?.textContent.trim() === `Round ${n} of 12`, round);
}

async function fit(p, selector) {
  await p.locator(selector).waitFor({ state: 'visible' });
  return p.locator(selector).evaluate(el => {
    const box = el.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    return box.width > 0 && box.height > 0 && box.left >= -1 && box.right <= width + 1 &&
      document.documentElement.scrollWidth <= width + 1;
  });
}

async function readiness(p, url, expectedScheme) {
  const response = await p.goto(url);
  assert.ok(response?.ok(), `Local activity should load from ${url}`);
  await rounds(p, 0);
  await p.locator('#cc-board svg[role="img"]').first().waitFor({ state: 'visible' });
  const dark = expectedScheme === 'dark';
  check(await p.evaluate(want => matchMedia('(prefers-color-scheme: dark)').matches === want &&
    matchMedia('(prefers-reduced-motion: reduce)').matches, dark), `${expectedScheme} and reduced-motion media match fixture`);
}

async function axeAudit(p, label) {
  if (!(await p.evaluate(() => typeof globalThis.axe === 'object'))) await p.addScriptTag({ path: AXE });
  const violations = await p.evaluate(async () => {
    const res = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations']
    });
    return res.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }));
  });
  if (violations.length) await saveAxeDiagnostics(p, label, violations);
  check(violations.length === 0, label + ': axe ' + JSON.stringify(violations));
}

// Diagnostics only (no assertion change): when axe reports a violation, save the flagged elements' boxes and styles,
// the page's font and layout state, and a full-page screenshot, so a CI failure can be read without rerunning it.
async function saveAxeDiagnostics(p, label, violations) {
  const dir = SHOTS || path.join(__dirname, '..', 'test-artifacts', 'carrying-capacity');
  await fs.mkdir(dir, { recursive: true });
  const safe = label.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const info = await p.evaluate(violations => {
    const pick = sel => {
      const e = document.querySelector(sel);
      if (!e) return { selector: sel, missing: true };
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return { selector: sel, box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
        display: cs.display, visibility: cs.visibility, opacity: cs.opacity, fontSize: cs.fontSize, fontFamily: cs.fontFamily.slice(0, 60),
        text: (e.textContent || '').trim().slice(0, 60), html: e.outerHTML.slice(0, 160),
        parentBox: (() => { const pr = e.parentElement.getBoundingClientRect(); return [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)]; })(),
        // Other clickable things within 12 px of this one (the 24 px spacing rule), and what is stacked on its centre.
        nearby: [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].filter(o => {
          if (o === e) return false;
          const q = o.getBoundingClientRect();
          return q.width > 0 && q.height > 0 && q.left < r.right + 12 && q.right > r.left - 12 && q.top < r.bottom + 12 && q.bottom > r.top - 12;
        }).slice(0, 8).map(o => { const q = o.getBoundingClientRect(); return [o.tagName.toLowerCase() + (o.className && typeof o.className === 'string' ? '.' + o.className.trim().split(/\s+/)[0] : '') + ' ' + (o.textContent || '').trim().slice(0, 30), Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height)]; }),
        stackAtCentre: document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).slice(0, 5).map(o => o.tagName.toLowerCase() + (o.className && typeof o.className === 'string' ? '.' + o.className.trim().split(/\s+/)[0] : '') + ' ' + (o.id ? '#' + o.id : ''))
      };
    };
    return {
      viewport: [innerWidth, innerHeight], scrollY: Math.round(scrollY), readyState: document.readyState,
      fonts: document.fonts.status, theme: document.documentElement.dataset.theme || null,
      violations: violations.map(v => ({ id: v.id, targets: v.nodes.map(sel => [].concat(sel).join(' ')).map(pick) }))
    };
  }, violations);
  await fs.writeFile(path.join(dir, 'axe-' + safe + '.json'), JSON.stringify(info, null, 2));
  await p.screenshot({ path: path.join(dir, 'axe-' + safe + '.png'), fullPage: true, animations: 'disabled', timeout: 7000 }).catch(() => {});
  console.log('diagnostics: ' + JSON.stringify(info.violations.map(v => v.targets.map(t => ({ selector: t.selector, box: t.box, fontSize: t.fontSize, nearby: t.nearby, stackAtCentre: t.stackAtCentre }))), null, 1));
}

async function withPage(browser, cfg, work) {
  const context = await browser.newContext({
    viewport: { width: cfg.width, height: cfg.height },
    colorScheme: cfg.dark ? 'dark' : 'light',
    reducedMotion: 'reduce',
    hasTouch: !!cfg.touch,
    acceptDownloads: true
  });
  // Fixture selects a repeatable habitat case without adding a product test
  // hook or weakening the real app's randomness.
  await context.addInitScript(value => { Math.random = () => value; }, cfg.habitatRandom ?? 0);
  await routeLibs(context);
  await context.route(/https:\/\/(?:fonts\.(?:googleapis|gstatic)\.com|gc\.zgo\.at)\//, route => route.fulfill({
    status: 200,
    contentType: route.request().resourceType() === 'script' ? 'application/javascript' : 'text/css',
    body: ''
  }));
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on('pageerror', err => errors.push(err.message));
  try {
    await work(p);
    check(errors.length === 0, `${cfg.name}: no browser errors ${errors.join('; ')}`);
  } catch (error) {
    try { await shot(p, cfg.name + '-failure', true); } catch (_) { /* Keep original failure. */ }
    throw error;
  } finally {
    await context.close();
  }
}

const HABITAT = '#cc-habitat-app';
const ANIMAL = '[data-habitat-animal]';
const SOURCE = ['food', 'water', 'shelter'];
const habitatAnimal = (p, id) => p.locator(HABITAT + ` [data-habitat-animal="${id}"]`);
const habitatStation = (p, resource) => p.locator(HABITAT + ` [data-habitat-resource="${resource}"]`);
const habitatMatch = (p, id) => p.locator(HABITAT + ` [data-habitat-match="${id}"]`);
const habitatStock = async (p, resource) => p.locator(HABITAT + ` [data-habitat-stock="${resource}"]`).evaluate(el => {
  // Prefer a numeric accessible/state hook if the UI provides one; prose also
  // includes the number of remaining whole resource units.
  const value = el.dataset.habitatRemaining ?? (el.textContent.match(/\d+/) || [])[0];
  if (value == null || !/^\d+$/.test(value)) throw new Error('Missing numeric habitat stock for ' + el.dataset.habitatStock);
  return Number(value);
});
const habitatAnimals = (p) => p.locator(HABITAT + ' ' + ANIMAL).evaluateAll(nodes => nodes.map(el => ({
  id: el.dataset.habitatAnimal, need: el.dataset.habitatNeed, disabled: el.disabled
})));
const habitatHerd = (p) => p.locator(HABITAT).evaluate(el => [...new Set(
  [...el.querySelectorAll('[data-habitat-animal], [data-habitat-match]')]
    .map(item => (item.dataset.habitatAnimal ?? item.dataset.habitatMatch) + ':' + item.dataset.habitatNeed)
)].sort());

const habitatScores = locator => locator.locator('article.cc-habitat-outcome dl').evaluateAll(rows =>
  rows.map(dl => Object.fromEntries([...dl.querySelectorAll('dt')].map(term =>
    [term.textContent.trim(), Number(term.nextElementSibling.textContent.trim())]))));
const sameScores = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);
const BALANCED_SCORE = { 'Starting herd': 8, Survived: 8, Unmatched: 0, Calves: 4, 'Next herd': 12 };
const FOOD_SCORE = { 'Starting herd': 8, Survived: 6, Unmatched: 2, Calves: 3, 'Next herd': 9 };

async function drawHabitat(p) {
  await go(p, 'habitat');
  const draw = p.locator('#cc-habitat-draw');
  check(await p.locator('#cc-habitat-prediction').isDisabled() && await p.locator('#cc-habitat-start').isDisabled(),
    'the comparison begins with a case draw rather than a blind guess');
  await draw.click();
  const clues = p.locator('#cc-habitat-clues');
  await clues.waitFor({ state: 'visible' });
  check((await draw.count() === 0 || await draw.isHidden() || await draw.isDisabled()) &&
    await p.locator('#cc-habitat-resource').count() === 0 &&
    await clues.locator('[data-habitat-need] svg').count() === 3,
  'drawing one habitat case shows its clues without a scenario dropdown or an unlimited reroll');
  return clues;
}

async function startHabitat(p, choice) {
  const prediction = p.locator('#cc-habitat-prediction');
  await prediction.waitFor({ state: 'visible' });
  await prediction.selectOption(choice);
  await p.locator('#cc-habitat-start').click();
  await p.locator(HABITAT + ' ' + ANIMAL).first().waitFor({ state: 'visible' });
}

async function beginHabitat(p) {
  const clues = await drawHabitat(p);
  const food = await clues.locator('[data-habitat-need="food"]').innerText();
  check(/3 animals seeking it/i.test(food) && /1 unit available/i.test(food),
    'the controlled shortage fixture provides observed demand and supply, not just an outcome label');
  await startHabitat(p, 'food');
}

async function availableAnimal(p) {
  const roster = await habitatAnimals(p);
  for (const piece of roster) {
    if (!piece.disabled && SOURCE.includes(piece.need) && await habitatStock(p, piece.need) > 0 &&
        await habitatMatch(p, piece.id).count() === 0) return piece;
  }
  return null;
}

async function requireAvailableAnimal(p) {
  const piece = await availableAnimal(p);
  assert.ok(piece, 'At least one unmatched animal should have an available station.');
  return piece;
}

async function matchRemainingHabitat(p) {
  let matched = 0;
  for (let i = 0, max = (await habitatHerd(p)).length; i < max; i++) {
    const piece = await availableAnimal(p);
    if (!piece) break;
    await matchHabitat(p, piece, 'click');
    matched++;
  }
  return matched;
}

async function dragHabitat(p, source, target) {
  // Scroll both real hit targets into the same viewport before the pointer
  // goes down. An automatic locator drag would fire native HTML DnD instead.
  const center = node => node.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY };
  });
  const from = await center(source), to = await center(target);
  await p.evaluate(y => scrollTo({ top: y - innerHeight / 2, behavior: 'instant' }), (from.y + to.y) / 2);
  const a = await source.boundingBox(), b = await target.boundingBox();
  assert.ok(a && b, 'Pointer drag source and station must both be displayed.');
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const end = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const { width, height } = p.viewportSize();
  assert.ok([start, end].every(pt => pt.x >= 0 && pt.x < width && pt.y >= 0 && pt.y < height),
    `Drag endpoints must be in the viewport: ${JSON.stringify({ start, end, width, height })}`);
  await dragPointer(p, start, end);
}

async function dragPointer(p, start, end) {
  await p.mouse.move(start.x, start.y);
  await p.mouse.down();
  try { await p.mouse.move(end.x, end.y, { steps: 8 }); }
  finally { await p.mouse.up(); }
}

async function matchHabitat(p, piece, modality) {
  const source = habitatAnimal(p, piece.id);
  const target = habitatStation(p, piece.need);
  const stock = await habitatStock(p, piece.need);
  if (modality === 'keyboard') {
    await source.focus();
    await p.keyboard.press('Space');
    await target.focus();
    await p.keyboard.press('Enter');
  } else if (modality === 'drag') {
    await dragHabitat(p, source, target);
  } else if (modality === 'tap') {
    await source.tap();
    await target.tap();
  } else {
    await source.click();
    await target.click();
  }
  await habitatMatch(p, piece.id).waitFor({ state: 'visible' });
  check(await habitatStock(p, piece.need) === stock - 1,
    `${modality} match marks one animal and uses exactly one ${piece.need} unit`);
}

async function habitatVisual(p, cfg) {
  await beginHabitat(p);
  check(await fit(p, HABITAT), cfg.name + ': interactive habitat board fits horizontally');
  await shot(p, cfg.name + '-habitat-setup', true);
  const roster = await habitatHerd(p);
  const first = await requireAvailableAnimal(p);
  await matchHabitat(p, first, cfg.touch ? 'tap' : 'click');
  check(JSON.stringify(await habitatHerd(p)) === JSON.stringify(roster),
    cfg.name + ': matching a need leaves the starting herd intact until resolution');
  await shot(p, cfg.name + '-habitat-matched', true);
  if (cfg.width === 390) await axeAudit(p, cfg.name + ' Habitat');
  await matchRemainingHabitat(p);
  await p.locator('#cc-habitat-finish').click();
  await p.locator('#cc-habitat-result').waitFor({ state: 'visible' });
  check(await fit(p, '#cc-habitat-result'), cfg.name + ': habitat result is visible without horizontal overflow');
  await shot(p, cfg.name + '-habitat-result', true);
  if (cfg.width === 390) {
    await p.locator('#cc-habitat-compare').click();
    await matchRemainingHabitat(p);
    await p.locator('#cc-habitat-finish').click();
    await p.locator('#cc-habitat-comparison').waitFor({ state: 'visible' });
    check(await fit(p, '#cc-habitat-comparison'), cfg.name + ': completed comparison fits horizontally');
    await shot(p, cfg.name + '-habitat-comparison', true);
  }
}

async function followHabitatWorkflow(browser, url) {
  await withPage(browser, { name: 'desktop-habitat-workflow', width: 1366, height: 900 }, async p => {
    await readiness(p, url, 'light');
    await beginHabitat(p);
    const roster = await habitatHerd(p);
    check(roster.length === 8 && await p.locator('#cc-habitat-finish').isDisabled(),
      'eight live cards appear and still-possible matches cannot be skipped');
    const first = await requireAvailableAnimal(p);
    const wrong = SOURCE.find(resource => resource !== first.need);
    const before = Object.fromEntries(await Promise.all(SOURCE.map(async key => [key, await habitatStock(p, key)])));
    await habitatStation(p, first.need).click();
    check((await habitatStation(p, first.need).getAttribute('data-habitat-preview')) !== null &&
      JSON.stringify(await habitatHerd(p)) === JSON.stringify(roster) &&
      await p.locator('[data-habitat-animal][data-habitat-spotlit]').count() ===
        (await habitatAnimals(p)).filter(animal => animal.need === first.need).length &&
      (await Promise.all(SOURCE.map(async key => (await habitatStock(p, key)) === before[key]))).every(Boolean),
    'clicking a station without a selection previews it without spending stock or assigning animals');
    await habitatAnimal(p, first.id).click();
    check((await habitatStation(p, first.need).getAttribute('data-habitat-target')) !== null &&
      await habitatAnimal(p, first.id).locator('.cc-habitat-need svg').count() === 1 &&
      /needs/i.test(await habitatAnimal(p, first.id).locator('.cc-habitat-need').innerText()),
      'an animal shows its need in words and art and highlights the compatible destination');
    await habitatStation(p, wrong).click();
    check(await habitatMatch(p, first.id).count() === 0 &&
      /cannot meet that need/i.test(await p.locator('#cc-habitat-live').textContent()) &&
      (await Promise.all(SOURCE.map(async key => (await habitatStock(p, key)) === before[key]))).every(Boolean),
    'a wrong station explains the mismatch without using stock or marking an animal');
    await p.keyboard.press('Escape');
    check(!/cannot meet that need/i.test(await p.locator('#cc-habitat-live').textContent()),
      'previous mismatch feedback is cleared before exercising real pointer events');
    await dragHabitat(p, habitatAnimal(p, first.id), habitatStation(p, wrong));
    check(await habitatMatch(p, first.id).count() === 0 &&
      /cannot meet that need/i.test(await p.locator('#cc-habitat-live').textContent()) &&
      (await Promise.all(SOURCE.map(async key => (await habitatStock(p, key)) === before[key]))).every(Boolean),
    'a wrong pointer drop uses the same no-match rules and preserves every stock');
    const pending = habitatAnimal(p, first.id);
    if (await pending.getAttribute('aria-pressed') === 'true') {
      await p.keyboard.press('Escape');
      if (await pending.getAttribute('aria-pressed') === 'true') await pending.click();
    }
    await matchHabitat(p, first, 'keyboard');
    const second = await requireAvailableAnimal(p);
    await matchHabitat(p, second, 'drag');
    const afterMatch = await habitatStock(p, second.need);
    await p.locator('#cc-habitat-undo').press('Enter');
    check(await habitatAnimal(p, second.id).isVisible() && await habitatMatch(p, second.id).count() === 0 &&
      await habitatStock(p, second.need) === afterMatch + 1 &&
      await habitatMatch(p, first.id).isVisible(),
    'Undo restores exactly the last animal and unit, keeping the earlier assignment intact');
    if (await habitatAnimal(p, second.id).getAttribute('aria-pressed') === 'true') {
      await p.keyboard.press('Escape');
    }
    await matchHabitat(p, second, 'click');
    check(JSON.stringify(await habitatHerd(p)) === JSON.stringify(roster),
      'dragging and matching animals never change the starting herd mid-round');

    await p.reload();
    await p.locator(`.cc-nav [data-cc-go="habitat"][aria-current="page"]`).waitFor({ state: 'visible' });
    check(await habitatMatch(p, first.id).isVisible() && await habitatMatch(p, second.id).isVisible() &&
      JSON.stringify(await habitatHerd(p)) === JSON.stringify(roster),
    'reload retains the active habitat phase, both matches, and the starting herd');

    check(await matchRemainingHabitat(p) === 6, 'the balanced trial lets all eight animals find their stated needs');
    await p.locator('#cc-habitat-finish').click();
    const result = p.locator('#cc-habitat-result');
    await result.waitFor({ state: 'visible' });
    check(sameScores(await habitatScores(result), [BALANCED_SCORE]),
      'balanced result holds 8 starters, 8 survivors, no deaths, 4 calves, and a next herd of 12');
    await p.locator('#cc-habitat-compare').click();
    await p.locator(HABITAT + ' ' + ANIMAL).first().waitFor({ state: 'visible' });
    check(JSON.stringify(await habitatHerd(p)) === JSON.stringify(roster) &&
      await habitatStock(p, 'food') === 1 && await habitatStock(p, 'water') === before.water &&
      await habitatStock(p, 'shelter') === before.shelter,
      'comparison restarts with same original animals and needs; only food changes');

    // Deplete the chosen stock through valid matches only; then try another
    // hungry animal without using an app-internal test hook or changing state.
    for (let i = 0; i < roster.length && await habitatStock(p, 'food') > 0; i++) {
      const candidates = (await habitatAnimals(p)).filter(piece => piece.need === 'food' && !piece.disabled);
      let eligible;
      for (const piece of candidates) if (await habitatMatch(p, piece.id).count() === 0) { eligible = piece; break; }
      if (!eligible) break;
      await matchHabitat(p, eligible, 'click');
    }
    check(await habitatStock(p, 'food') === 0, 'food comparison reaches a depleted station');
    const seekers = (await habitatAnimals(p)).filter(piece => piece.need === 'food' && !piece.disabled);
    let blocked;
    for (const piece of seekers) if (await habitatMatch(p, piece.id).count() === 0) { blocked = piece; break; }
    check(!!blocked, 'a food seeker remains after the reduced supply is exhausted');
    await habitatAnimal(p, blocked.id).click();
    const empty = habitatStation(p, 'food');
    await empty.scrollIntoViewIfNeeded();
    const box = await empty.boundingBox();
    assert.ok(box, 'depleted station is still visibly represented');
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    check(await habitatMatch(p, blocked.id).count() === 0 && await habitatStock(p, 'food') === 0 &&
      /no food remains/i.test(await p.locator('#cc-habitat-live').textContent()) &&
      JSON.stringify(await habitatHerd(p)) === JSON.stringify(roster),
    'a depleted station gives no match and cannot remove an animal before resolution');

    check(await matchRemainingHabitat(p) === 5, 'five other needs still match after food is depleted');
    await p.locator('#cc-habitat-finish').click();
    const comparison = p.locator('#cc-habitat-comparison');
    await comparison.waitFor({ state: 'visible' });
    const comparisonOutcome = normalizeReport(await comparison.innerText());
    check(sameScores(await habitatScores(comparison), [BALANCED_SCORE, FOOD_SCORE]) &&
      /balanced habitat/i.test(comparisonOutcome) && /food was a limiting factor/i.test(comparisonOutcome),
      'only food is limiting and the comparison shows both exact modeled outcomes (12 vs 9 next herd)');
    await shot(p, '1366-light-habitat-comparison', true);

    await go(p, 'explain');
    const claim = 'The habitat challenge showed that extra water cannot replace scarce food.';
    await (await explainQuestion(p, 'habitat-claim')).fill(claim);
    check(/0 of 5 required responses/i.test(await p.locator('#cc-explain-progress').textContent()),
      'the optional habitat response does not count as one of the five core questions');
    await p.reload();
    await p.locator('.cc-nav [data-cc-go="explain"][aria-current="page"]').waitFor({ state: 'visible' });
    check(await explainPicker(p).inputValue() === 'habitat-claim' &&
      await (await explainQuestion(p, 'habitat-claim')).inputValue() === claim &&
      (await p.locator('#cc-writing-habitat').textContent()).trim().length > 20,
    'reload retains the habitat explanation and its summarized run evidence');
    await go(p, 'habitat');
    check(normalizeReport(await comparison.innerText()) === comparisonOutcome, 'both resolved habitat trials survive reload');
    await go(p, 'explain');
    await p.locator('#cc-other-downloads > summary').click();
    const downloadPromise = p.waitForEvent('download');
    await p.locator('#cc-download').click();
    const download = await downloadPromise;
    const report = normalizeReport(await fs.readFile(await download.path(), 'utf8'));
    check(/Habitat challenge \(SIMULATED\)/i.test(report) && report.includes(claim) &&
      /Trial A[^\n]+Balanced habitat[^\n]+next herd 12/i.test(report) &&
      /Trial B[^\n]+Less forage[^\n]+next herd 9/i.test(report),
    'real downloaded file contains both habitat outcomes and the written explanation');
    await p.locator('#cc-copy').click();
    check(normalizeReport(await p.locator('#cc-report-text').inputValue()) === report,
      'habitat report text matches the real download');
    await p.keyboard.press('Escape');
    await p.locator('#cc-report').waitFor({ state: 'hidden' });
    await go(p, 'run');
    await p.locator('#cc-reset').click();
    await p.locator('#cc-reset-confirm').click();
    await go(p, 'habitat');
    check(await p.locator('#cc-habitat-draw').isVisible() && await comparison.isHidden(),
      'confirmed investigation reset clears prior habitat trials');
  });
}

async function followAdequateHabitat(browser, url) {
  await withPage(browser, { name: 'adequate-habitat-workflow', width: 1366, height: 900, habitatRandom: 0.99 }, async p => {
    await readiness(p, url, 'light');
    const clues = await drawHabitat(p);
    const shelter = clues.locator('[data-habitat-need="shelter"]');
    check(/2 animals seeking it/i.test(await shelter.innerText()) && /2 units available/i.test(await shelter.innerText()),
      'a second draw gives a real reduction with enough units for the original shelter demand');
    await p.reload();
    await clues.waitFor({ state: 'visible' });
    check(await p.locator('#cc-habitat-draw').count() === 0 && /2 units available/i.test(await shelter.innerText()),
      'reloading before trial start restores the same drawn case without offering a reroll');
    await startHabitat(p, 'none');
    const roster = await habitatHerd(p);
    const balancedShelter = await habitatStock(p, 'shelter');
    await matchRemainingHabitat(p);
    await p.locator('#cc-habitat-finish').click();
    await p.locator('#cc-habitat-compare').click();
    check(JSON.stringify(await habitatHerd(p)) === JSON.stringify(roster) &&
      balancedShelter === 3 && await habitatStock(p, 'shelter') === 2,
      'the non-limiting comparison still changes the resource from its balanced stock and restarts the same herd');
    check(await matchRemainingHabitat(p) === 8, 'all eight matching needs can still be met in the reduced-but-adequate case');
    await p.locator('#cc-habitat-finish').click();
    const comparison = p.locator('#cc-habitat-comparison');
    check(sameScores(await habitatScores(comparison), [BALANCED_SCORE, BALANCED_SCORE]) &&
      /no resource limited survival/i.test(await comparison.innerText()) &&
      /result supports your prediction/i.test(await p.locator('#cc-habitat-result').innerText()),
      'both herds reach 12 and the feedback explains why a reduction need not become a limiting factor');
    await shot(p, '1366-light-habitat-nonlimiting', true);
  });
}

async function dashboardRelease(browser, base) {
  const url = base + DASHBOARD;
  const keys = ['aplab:openscied-b1-carrying-capacity:run-v1',
    ...['range', 'habitat', 'field'].map(part => 'aplab:openscied:b1-carrying-capacity:' + part + ':v1')];
  const neighbor = 'aplab:openscied:b1-migration:v1';
  const adjacent = JSON.stringify({ v: 1, month: 4, page: 'explore', notes: [], answers: { regional: 'Keep migration work' } });
  await withPage(browser, { name: '1366-light-Unit-1-dashboard', width: 1366, height: 900 }, async p => {
    const open = p.locator('#carrying-open');
    const reset = p.locator('#carrying-reset');
    const progress = p.locator('#carrying-progress');
    const card = p.locator('.dashboard-activity').filter({ has: open });
    const resp = await p.goto(url);
    assert.ok(resp?.ok(), 'local OpenSciEd dashboard loads');
    check(await card.getByRole('heading', { name: 'Carrying Capacity', exact: true }).isVisible() &&
      await open.getAttribute('href') === FILE &&
      await progress.textContent().then(s => /not started/i.test(s)) && await reset.isDisabled(),
      'Unit 1 lists a real Carrying Capacity link and no restart before local work exists');
    const order = await p.locator('#migration-open,#carrying-open,#serengeti-open')
      .evaluateAll(nodes => nodes.map(el => el.id));
    check(sameList(order, ['migration-open', 'carrying-open', 'serengeti-open']),
      'Unit 1 keeps Migration, Carrying Capacity, then the Serengeti game in lesson order');
    const preview = card.locator('a.dashboard-preview');
    const image = preview.locator('img');
    await image.scrollIntoViewIfNeeded();
    check(await preview.getAttribute('href') === FILE &&
      await preview.getAttribute('tabindex') === '-1' && await preview.getAttribute('aria-hidden') === 'true' &&
      await image.evaluate(async el => {
        await el.decode();
        const r = el.getBoundingClientRect();
        return el.currentSrc.endsWith('/assets/openscied-activity-b1-carrying-capacity.webp') &&
          el.naturalWidth > 0 && el.naturalHeight > 0 && r.width > 100 && Math.abs(r.width / r.height - 1.6) < 0.04;
      }), 'the linked dashboard card decodes the revised atlas art and preserves the standard 8:5 crop');
    await shot(p, '1366-light-dashboard-carrying-capacity', true);
    await open.focus();
    check(await card.getByRole('link').count() === 1 &&
      await card.getByRole('link', { name: 'Open activity: Carrying Capacity', exact: true }).count() === 1 &&
      await open.evaluate(el => document.activeElement === el), 'one named Carrying activity link is keyboard-focusable');
    await Promise.all([p.waitForURL('**/' + FILE), open.press('Enter')]);
    await rounds(p, 0);
    check(await p.locator('#cc-next').isVisible(), 'Enter opens the actual student activity, not a placeholder');

    await p.locator('#cc-finish').click();
    await rounds(p, 12);
    await rangeKeyboard(p, 11);
    await rangeLock(p).click();
    await go(p, 'evidence');
    await fieldReasoning(p).fill(TEXT.fieldRise);
    await beginHabitat(p);
    await matchHabitat(p, await requireAvailableAnimal(p), 'click');
    await go(p, 'explain');
    await (await explainQuestion(p, 'claim')).fill(TEXT.claim);
    await p.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: neighbor, value: adjacent });
    const saved = await p.evaluate(all => Object.fromEntries(all.map(key => [key, localStorage.getItem(key)])), keys);
    check(Object.values(saved).every(text => typeof text === 'string' && text.length > 10),
      'all four dashboard records have real work created via the activity');

    await p.goto(url);
    const savedSummary = await progress.textContent();
    check(/12 of 12.*baseline rounds/i.test(savedSummary) &&
      /1 of 7 responses written/i.test(savedSummary) &&
      ['Range', 'Habitat', 'Field'].every(tool => savedSummary.includes(tool + ' work saved')) && await reset.isEnabled() &&
      /Continue activity/.test(await open.textContent()),
      'dashboard reads existing carrying progress and offers a local continuation and restart');
    await Promise.all([p.waitForURL('**/' + FILE), open.press('Enter')]);
    await currentExplain(p).waitFor({ state: 'visible' });
    check(await (await explainQuestion(p, 'claim')).inputValue() === TEXT.claim,
      'Continue resumes the saved Explain page and response rather than starting over');
    await p.goto(url);
    await reset.press('Enter');
    const erase = p.locator('#confirm-openscied-clear');
    const phrase = p.locator('#openscied-erase-confirmation');
    check(/Restart Carrying Capacity/.test(await p.locator('#clear-openscied-title').textContent()) &&
      await phrase.evaluate(el => document.activeElement === el) && await erase.isDisabled(),
      'the focused scoped restart asks for typed confirmation before erasing anything');
    const copyPromise = p.waitForEvent('download');
    await p.locator('#backup-before-openscied-clear').click();
    const copy = await copyPromise;
    const json = JSON.parse(await fs.readFile(await copy.path(), 'utf8'));
    check(json.format === 'openscied-saved-work-v2' && json.scope === 'activity' &&
      sameList(Object.keys(json.work).sort(), [...keys].sort()) &&
      keys.every(key => isDeepStrictEqual(json.work[key], JSON.parse(saved[key]))) && json.responses?.carrying?.claim === TEXT.claim,
      'scoped v2 backup includes all four complete carrying records and readable writing, but not neighboring activities');
    await p.locator('#cancel-openscied-clear').click();
    check(await p.evaluate(snapshot => Object.entries(snapshot).every(([k, v]) => localStorage.getItem(k) === v), saved),
      'cancel leaves every carrying saved-work record untouched');
    await reset.click();
    await phrase.fill('erase');
    check(await erase.isDisabled(), 'an inexact confirmation cannot erase local work');
    await phrase.fill('ERASE');
    await erase.click();
    check(await p.evaluate(({ all, other, value }) => all.every(key => localStorage.getItem(key) === null) &&
      localStorage.getItem(other) === value, { all: keys, other: neighbor, value: adjacent }) &&
      /not started/i.test(await progress.textContent()) && await reset.isDisabled(),
      'confirmed scoped restart deletes every carrying record but leaves the Migration record intact');
  });
}

async function checkDesktopRangeLayout(p, label) {
  const geometry = await p.evaluate(() => {
    const grid = document.querySelector('#cc-run .cc-lab');
    const station = grid.querySelector('.cc-station');
    const chartPanel = grid.querySelector('.cc-analysis');
    const chart = chartPanel.querySelector('#cc-chart');
    const prediction = document.querySelector('#cc-prediction');
    const section = document.querySelector('#cc-range-section');
    const worksheet = document.querySelector('#cc-range-app');
    const dims = el => el.getBoundingClientRect().toJSON();
    const visibleLast = panel => [...panel.children].filter(el => el.getClientRects().length > 0).at(-1);
    return {
      grid: dims(grid), station: dims(station), chartPanel: dims(chartPanel), chart: dims(chart),
      stationEnd: dims(visibleLast(station)), chartEnd: dims(visibleLast(chartPanel)), section: dims(section),
      prediction: dims(prediction), follows: grid.nextElementSibling === section,
      nested: section.contains(worksheet), predictsAtBoard: station.contains(prediction)
    };
  });
  const { grid, station, chartPanel, chart, stationEnd, chartEnd, section, prediction, follows, nested, predictsAtBoard } = geometry;
  check(follows && nested && predictsAtBoard && prediction.height > 24 &&
    Math.abs(section.left - grid.left) <= 2 && Math.abs(section.right - grid.right) <= 2,
  label + ': prediction is usable at the board, and the worksheet opens the next full-width row');
  const clearance = section.top - Math.max(station.bottom, chartPanel.bottom);
  check(clearance >= -1 && clearance <= 56 && chart.top - chartPanel.top <= 135 &&
    station.bottom - stationEnd.bottom <= 48 && chartPanel.bottom - chartEnd.bottom <= 48,
  label + ': chart is near the top of its panel and the worksheet follows both panels without empty filler ' +
    JSON.stringify({ clearance, chartTop: chart.top - chartPanel.top, boardBottom: station.bottom - stationEnd.bottom,
      chartBottom: chartPanel.bottom - chartEnd.bottom }));
}

async function visualSweep(browser, url) {
  for (const cfg of viewportCases) {
    await withPage(browser, cfg, async p => {
      await readiness(p, url, cfg.dark ? 'dark' : 'light');
      check(await fit(p, '#cc-board') && await fit(p, '#cc-next'), cfg.name + ': starting scene and round control fit horizontally');
      check(await p.evaluate(stacked => {
        const board = document.querySelector('#cc-run .cc-station').getBoundingClientRect();
        const evidence = document.querySelector('#cc-run .cc-analysis').getBoundingClientRect();
        return stacked ? evidence.top >= board.bottom - 1 :
          evidence.left >= board.right - 1 && Math.abs(evidence.top - board.top) <= 2;
      }, cfg.width <= 768), cfg.name + ': scene and simulated chart reflow without overlap');
      if (cfg.width === 1366) {
        await checkDesktopRangeLayout(p, cfg.name + ': before rounds');
        check(await p.locator('#cc-range-jump').isHidden(), cfg.name + ': no worksheet jump until a trial is complete');
      }
      await shot(p, cfg.name + '-setup');
      const next = p.locator('#cc-next');
      if (cfg.touch) await next.tap();
      else await next.click();
      await rounds(p, 1);
      check(await fit(p, '#cc-board') && await p.locator('#cc-outcome').isVisible(), cfg.name + ': first round scene and outcome are visible');
      await p.locator('#cc-board').scrollIntoViewIfNeeded();
      await shot(p, cfg.name + '-round-01');
      await p.locator('#cc-finish').click();
      await rounds(p, 12);
      check(await fit(p, '#cc-board') && await p.locator('#cc-compare').isVisible(), cfg.name + ': completed round scene fits and comparison unlocks');
      await p.locator('#cc-board').scrollIntoViewIfNeeded();
      await shot(p, cfg.name + '-round-12');
      if (cfg.width === 1366) {
        await checkDesktopRangeLayout(p, cfg.name + ': completed trial');
        const rangeJump = p.locator('#cc-range-jump');
        check(await rangeJump.evaluate(el => document.activeElement === el), cfg.name + ': finishing places focus on the estimate shortcut');
        await rangeJump.press('Enter');
        check(await p.locator('#cc-range-title').evaluate(el => {
          const r = el.getBoundingClientRect();
          return document.activeElement === el && r.top >= -1 && r.bottom <= innerHeight;
        }), cfg.name + ': Enter on the shortcut scrolls to and focuses the full-width worksheet heading');
        const topPanels = () => p.evaluate(() => ['#cc-board', '#cc-chart', '#cc-range-section'].map(selector => {
          const { left, top, width, height } = document.querySelector(selector).getBoundingClientRect();
          return [left + scrollX, top + scrollY, width, ...(selector === '#cc-range-section' ? [] : [height])];
        }));
        const beforeTable = await topPanels();
        const table = p.locator('#cc-range-section #cc-table');
        await table.locator('summary').click();
        await p.locator('#cc-history tbody tr').last().waitFor({ state: 'visible' });
        const afterTable = await topPanels();
        check(beforeTable.every((rect, index) => rect.every((value, i) => Math.abs(value - afterTable[index][i]) <= 2)),
          cfg.name + ': opening the full 12-row data table does not resize or reposition the board or primary chart');
        await table.locator('summary').click();
        await shot(p, cfg.name + '-full-width-worksheet', true);
      }
      if (cfg.width === 390) {
        check(await fit(p, '#cc-range-plot'), cfg.name + ': estimation worksheet graph fits horizontally');
        await rangeKeyboard(p, 11);
        await rangeLock(p).click();
        check(await confirmedBand(p, 7, 15), cfg.name + ': worksheet confirms the same simulated range');
        await shot(p, cfg.name + '-range-baseline', true);
      }
      if (cfg.width === 390 || cfg.width === 1366) await axeAudit(p, cfg.name + ' Run');
      await go(p, 'evidence');
      check(await fit(p, '#cc-field-chart[role="img"]'), cfg.name + ': published evidence plot stays on screen horizontally');
      await p.locator('#cc-field-chart').scrollIntoViewIfNeeded();
      await shot(p, cfg.name + '-evidence', true);
      if (cfg.width === 390 || cfg.width === 1366) await axeAudit(p, cfg.name + ' evidence');
      if (cfg.width === 390 || cfg.width === 1366) {
        await go(p, 'explain');
        await compactExplain(p, cfg.name + ' Explain', cfg.width === 390 ? 540 : 430);
        if (cfg.touch) {
          await explainNext(p).tap();
          check(await explainPicker(p).inputValue() === 'shortage-rule' &&
            await p.locator('#cc-shortage-rule').isVisible() && await p.locator('#cc-claim').isHidden(),
            'touch moves to a single new question without revealing the other prompts');
          if (!(await modelRound(p).isVisible())) {
            await p.locator('#cc-explain details[data-cc-evidence="model"] summary').tap();
          }
          await modelRound(p).selectOption('8');
          check(await fit(p, '#cc-explain-round-data') && await currentExplain(p).isVisible() &&
            sameList(await readExplainRound(p), [15, 5, 5, 2, 10, 7]),
            '390px phone opens and reads exact model data beside the shortage question without horizontal overflow');
          await shot(p, cfg.name + '-explain-model-evidence', true);
          await explainNext(p).tap();
          check(await explainPicker(p).inputValue() === 'long-run' &&
            await lateEvidence(p, 'baseline').first().isVisible() &&
            await fit(p, '#cc-writing-late') &&
            sameList(await readLateEvidence(p, 'baseline'), [[7, 15], [8, 7], [9, 10], [10, 15], [11, 7], [12, 10]]),
            'the phone long-run prompt opens its own baseline observations without returning to Run');
          await explainNext(p).tap();
          check(await explainPicker(p).inputValue() === 'migration-claim' && await fit(p, '#cc-writing-field-data'),
            'the phone migration prompt shows its published field table within the page width');
          await axeAudit(p, cfg.name + ' Explain');
        }
        await shot(p, cfg.name + '-explain-compact', true);
      }
      await habitatVisual(p, cfg);
    });
  }
}

async function companionHeaders(browser, base) {
  for (const cfg of viewportCases) {
    await withPage(browser, { ...cfg, name: cfg.name + '-Unit-1-headers' }, async p => {
      for (const [page, title, asset] of [
        ['migration', 'Migration Map Explorer', 'migration-explorer-preview.svg'],
        ['serengeti', 'Serengeti Board Game', 'openscied-serengeti-preview.svg']
      ]) {
        const response = await p.goto(base + 'openscied-b1-' + page + '.html');
        assert.ok(response?.ok(), page + ' companion activity loads');
        const hero = p.locator('.b1-hero--' + page);
        const heroHeading = hero.getByRole('heading', { level: 1, name: title, exact: true });
        await heroHeading.waitFor({ state: 'visible' });
        const art = hero.locator('.b1-hero-art');
        check(await art.getAttribute('aria-hidden') === 'true' && await art.evaluate(async (el, filename) => {
          const declared = getComputedStyle(el).backgroundImage;
          if (!declared.includes('/assets/' + filename)) return false;
          const image = new Image();
          image.src = new URL('assets/' + filename, document.baseURI).href;
          await image.decode();
          const rect = el.getBoundingClientRect();
          return image.naturalWidth === 960 && image.naturalHeight === 600 && rect.width > 140 && rect.height > 70;
        }, asset), cfg.name + ' ' + page + ': original decorative hero image is loaded and displayed');
        check(await fit(p, '.b1-hero--' + page) && await heroHeading.evaluate(el => {
          const h = el.getBoundingClientRect(), hero = el.closest('.b1-hero').getBoundingClientRect();
          const summary = el.nextElementSibling.getBoundingClientRect();
          return h.left >= hero.left && h.right <= hero.right && h.top >= hero.top && h.bottom <= hero.bottom &&
            summary.bottom < hero.bottom && hero.bottom < innerHeight * 0.5;
        }), cfg.name + ' ' + page + ': accessible heading and lead fit inside a compact banner');
        await shot(p, cfg.name + '-' + page + '-header');
      }
    });
  }
}

const RANGE = '#cc-range-app';
const RANGE_NOTE = 'The lower-grass trial repeated smaller highs, so the herd fluctuated around a lower estimate.';
const rangePlot = p => p.locator('#cc-range-plot');
const rangeLock = p => p.locator('#cc-range-lock');
const rangeSlider = p => p.locator('#cc-range-slider');
const rangeFeedback = p => p.locator('#cc-range-estimate-feedback');

async function dragRangeLine(p, value) {
  const plot = rangePlot(p);
  await plot.scrollIntoViewIfNeeded();
  const { start, end } = await plot.evaluate((svg, n) => {
    const line = svg.querySelector('#cc-range-line');
    const x = (Number(line.getAttribute('x1')) + Number(line.getAttribute('x2'))) / 2;
    const y = Number(line.getAttribute('y1'));
    const top = Number(svg.dataset.yTop), bottom = Number(svg.dataset.yBottom), max = Number(svg.dataset.yMax);
    const screen = (a, b) => {
      const p = new DOMPoint(a, b).matrixTransform(svg.getScreenCTM());
      return { x: p.x, y: p.y };
    };
    return { start: screen(x, y), end: screen(x, top + (1 - n / max) * (bottom - top)) };
  }, value);
  const { width, height } = p.viewportSize();
  assert.ok([start, end].every(pt => pt.x >= 0 && pt.x < width && pt.y >= 0 && pt.y < height),
    `Range drag endpoints are on the visible worksheet SVG: ${JSON.stringify({ start, end })}`);
  await dragPointer(p, start, end);
  const renderedAtValue = await plot.evaluate((svg, n) => {
    const y = Number(svg.querySelector('#cc-range-line').getAttribute('y1'));
    const top = Number(svg.dataset.yTop), bottom = Number(svg.dataset.yBottom), max = Number(svg.dataset.yMax);
    return Math.abs(y - (top + (1 - n / max) * (bottom - top))) < 0.2;
  }, value);
  check(renderedAtValue && Number(await rangeSlider(p).inputValue()) === value &&
    new RegExp(`\\b${value}\\b`).test(await p.locator('#cc-range-line-value').textContent()),
  'pointer moves the horizontal SVG estimate and updates its accessible value to ' + value);
}

async function rangeKeyboard(p, value) {
  const slider = rangeSlider(p);
  const min = Number(await slider.getAttribute('min'));
  const step = Number(await slider.getAttribute('step') || 1);
  const presses = (value - min) / step;
  assert.ok(Number.isInteger(presses) && presses >= 0 && presses < 50, 'The target estimate must be reachable on the range input.');
  await slider.focus();
  await p.keyboard.press('Home');
  for (let i = 0; i < presses; i++) await p.keyboard.press('ArrowRight');
  check(Number(await slider.inputValue()) === value, 'keyboard positions the horizontal estimate at ' + value);
}

const includesRange = (copy, low, high) => new RegExp(`\\b${low}\\s*(?:[–—−-]|to)\\s*${high}\\b`).test(copy);
const confirmedBand = async (p, low, high) => {
  const band = p.locator('#cc-range-confirmed');
  return (await rangeFeedback(p).getAttribute('data-range-state')) === 'correct' &&
    includesRange(await rangeFeedback(p).textContent(), low, high) &&
    (await band.getAttribute('data-low')) === String(low) && (await band.getAttribute('data-high')) === String(high) &&
    await band.isVisible() && await p.locator('#cc-range-accepted-band').isVisible();
};

async function rangeRunEvidence(p, trial, estimate, low, high) {
  await p.locator('#cc-range-trial').selectOption(trial);
  check(Number(await rangeSlider(p).inputValue()) === estimate &&
    await confirmedBand(p, low, high), trial + ' restores its independent locked estimate and confirmed range');
}

const fieldInterval = p => p.locator('#cc-interval');
const fieldRate = p => p.locator('#cc-rate-answer');
const fieldFeedback = p => p.locator('#cc-rate-feedback');
const fieldReasoning = p => p.locator('#cc-field-reasoning');
const signAgnosticMagnitude = (s, amount) => s.replaceAll(',', '').includes(String(amount));
const correctedSignedRate = (s, rate) =>
  new RegExp(rate < 0 ? `[-−]\\s*${Math.abs(rate)}\\b` : `\\b${rate}\\b`).test(s.replaceAll(',', ''));

async function fieldRateStudy(p) {
  const interval = fieldInterval(p);
  const answer = fieldRate(p);
  const feedback = fieldFeedback(p);
  const reason = fieldReasoning(p);
  const plot = p.locator('#cc-field-chart[role="img"]');
  const observations = await plot.locator('[data-field-year]').evaluateAll(points => Object.fromEntries(
    points.map(point => [Number(point.dataset.fieldYear), Number(point.dataset.population)])));
  check(Object.keys(observations).length === 20 &&
    [1961, 1977, 1978, 1994, 1999, 2012].every(y => Number.isInteger(observations[y])) &&
    observations[1977] === 1400000 && [1995, 1996, 1997, 1998, 2004].every(y => !(y in observations)),
  'classroom scatter retains 20 supplied estimates and never invents missing years');
  check(await plot.locator('.cc-field-gap').isVisible() &&
    await plot.locator('polyline, #cc-field-secant').count() === 0 &&
    !(await p.locator('#cc-field-show-secant').isChecked()),
    'the drought-era gap is marked and the default chart does not connect estimates');
  await p.locator('#cc-field-show-secant').check();
  await plot.locator('#cc-field-secant').waitFor({ state: 'visible' });
  await interval.selectOption('1994-1999');
  check(await plot.locator('#cc-field-secant').count() === 0 &&
    await p.locator('#cc-field-show-secant').count() === 0 && await answer.count() === 0,
    'the missing-data task suppresses the endpoint line and never asks for an invented drought rate');
  const gapClaim = p.locator('#cc-field-gap-choice');
  await gapClaim.selectOption('1998');
  await p.locator('#cc-rate-check').click();
  check(await feedback.getAttribute('data-field-state') === 'incorrect',
    'an unsupported exact year of recovery is rejected');
  await gapClaim.selectOption('by-1999');
  await p.locator('#cc-rate-check').click();
  check(await feedback.getAttribute('data-field-state') === 'correct' &&
    /1999/.test(await feedback.textContent()) && /cannot show when/i.test(await feedback.textContent()),
    'only recovery by the next available plotted year is supported');
  if (await p.locator('#cc-field-details').evaluate(el => el.open)) await p.locator('#cc-field-details summary').click();
  await shot(p, '1366-light-field-gap-checked', true);
  await interval.selectOption('1977-1978');
  if (await p.locator('#cc-field-show-secant').isChecked()) await p.locator('#cc-field-show-secant').uncheck();
  check(await answer.inputValue() === '' && await feedback.getAttribute('data-field-state') === 'unchecked' &&
      await p.locator('#cc-rate-hint').isHidden() &&
      !signAgnosticMagnitude(await feedback.textContent() || '', 151066),
    'switching to an untouched interval reveals no answer before a student calculates it');
  await answer.fill('151066');
  await answer.press('Enter');
  check(await feedback.getAttribute('data-field-state') === 'incorrect' &&
    /sign|declin|decreas|subtract|less|negative/i.test(await feedback.textContent()),
  'the correct magnitude with a positive sign is rejected with a useful direction hint');
  await answer.fill('-151066');
  await p.locator('#cc-rate-check').click();
  check(await feedback.getAttribute('data-field-state') === 'correct' &&
    correctedSignedRate(await feedback.textContent(), -151066) &&
    /per year|\/year/i.test(await feedback.textContent()),
  'the signed 1977–78 field rate is accepted and shown in wildebeest per year');
  await reason.fill(TEXT.fieldFall);
  await shot(p, '1366-light-field-rate-checked', true);
  await interval.selectOption('1961-1977');
  check(await answer.inputValue() === '' &&
    await feedback.getAttribute('data-field-state') !== 'correct' &&
    !signAgnosticMagnitude(await feedback.textContent() || '', 71039),
  'the rise starts independently without revealing its result or carrying over feedback');
  await answer.fill('71039');
  await p.locator('#cc-rate-check').press('Enter');
  check(await feedback.getAttribute('data-field-state') === 'correct' && correctedSignedRate(await feedback.textContent(), 71040),
    'the rounded early increase is accepted from the classroom handout endpoints');
  await reason.fill(TEXT.fieldRise);
  await interval.selectOption('1977-1978');
  check(await answer.inputValue() === '-151066' && await reason.inputValue() === TEXT.fieldFall,
    'the two signed calculations do not overwrite each other when switching intervals');
  await p.reload();
  await p.locator('.cc-nav [data-cc-go="evidence"][aria-current="page"]').waitFor({ state: 'visible' });
  check(await interval.inputValue() === '1977-1978' &&
    await answer.inputValue() === '-151066' && await reason.inputValue() === TEXT.fieldFall,
    'the selected interval, signed work and interpretation survive reload');
  await interval.selectOption('1961-1977');
  check(await answer.inputValue() === '71039' && await reason.inputValue() === TEXT.fieldRise,
    'reload also retains the independent early increase and its interpretation');
}

async function followWorkflow(browser, url) {
  await withPage(browser, { name: 'desktop-workflow', width: 1366, height: 900 }, async p => {
    await readiness(p, url, 'light');
    await p.locator('#cc-prediction').fill(TEXT.prediction);
    const next = p.locator('#cc-next');
    await p.locator('#cc-reset').focus();
    let reachedNext = false;
    for (let i = 0; i < 8 && !reachedNext; i++) {
      await p.keyboard.press('Tab');
      reachedNext = await next.evaluate(el => document.activeElement === el);
    }
    check(reachedNext, 'round control is reachable in sequential keyboard navigation after the prediction moves');
    await p.keyboard.press('Enter');
    await rounds(p, 1);
    const firstOutcome = (await p.locator('#cc-outcome').textContent()).trim();
    check(firstOutcome.length > 10, 'keyboard starts a round and reveals a plain-language outcome');
    const firstPrediction=await p.locator('#cc-round-one-prediction').textContent();
    check(firstPrediction.includes('from 2 to 3 wildebeest')&&firstPrediction.includes(TEXT.prediction)&&firstPrediction.includes('2 of 2 wildebeest found grass (18 grass units were available), and 1 calf was added')&&firstPrediction.includes('less than one grass unit per wildebeest'),
      'the opening result puts the actual prediction beside the first observed population change and its limit');
    await p.reload();
    await rounds(p, 1);
    check(await p.locator('#cc-prediction').inputValue() === TEXT.prediction &&
      (await p.locator('#cc-outcome').textContent()).trim() === firstOutcome,
    'first round and prediction survive reload without changing the result');
    await next.press('Space');
    await rounds(p, 2);
    const history = p.locator('#cc-history tbody');
    const openHistory = async () => {
      await go(p, 'run');
      const details = p.locator('#cc-table');
      if (!(await details.evaluate(el => el.open))) await details.locator('summary').click();
      await history.waitFor({ state: 'visible' });
      return history.locator('tr').evaluateAll(rows => rows.map(row =>
        [...row.querySelectorAll('td,th')].map(cell => Number(cell.textContent.trim()))));
    };
    const early = await openHistory();
    check(early.length === 2 && early.every((row, index) => row.length === 7 && row[0] === index + 1),
      'simulated evidence table captures both early rounds');
    check(early.every(([, start, grass, survived, births, deaths, end]) =>
      survived === Math.min(start, grass) && births === Math.floor(survived / 2) &&
      deaths === start - survived && end === survived + births),
    'early simulated UI counts honor the feeding, survival and reproduction rules');
    check(await fit(p, '#cc-chart svg[role="img"]'), 'simulated run chart is available as well as its table');

    await p.locator('#cc-finish').click();
    await rounds(p, 12);
    const baseline = await openHistory();
    check(baseline.length === 12, 'simulated evidence retains the complete baseline trial');
    await rangePlot(p).waitFor({ state: 'visible' });
    check(await rangeLock(p).isDisabled() && await rangePlot(p).locator('.cc-range-late').isVisible() &&
      await rangePlot(p).locator('.cc-range-point').count() === 13,
    'worksheet shows all rounds, highlights the late window, and requires a mark before locking');
    await dragRangeLine(p, 15);
    await rangeLock(p).click();
    check(await rangeFeedback(p).getAttribute('data-range-state') === 'incorrect' &&
      /middle|center|try again/i.test(await rangeFeedback(p).textContent()) &&
      await p.locator('#cc-range-accepted-band').isHidden(),
    'an estimate at the high peak gets actionable retry feedback');
    await dragRangeLine(p, 10);
    await rangeLock(p).click();
    check(await confirmedBand(p, 7, 15) && /within 1 wildebeest/i.test(await rangeFeedback(p).textContent()),
      'an estimate one wildebeest off-center is accepted and the allowed margin is explained');
    await dragRangeLine(p, 11);
    await rangeLock(p).click();
    check(await confirmedBand(p, 7, 15), 'baseline accepts a central estimate of 11 and explains the repeated 7–15 band');
    await shot(p, '1366-light-range-baseline', true);
    await p.locator('#cc-grass').selectOption('50');
    await p.locator('#cc-compare').click();
    await rounds(p, 0);
    await next.click();
    await rounds(p, 1);
    await p.locator('#cc-finish').click();
    await rounds(p, 12);
    const compared = await openHistory();
    await p.locator('#cc-range-trial').selectOption('comparison');
    check(await fit(p, '#cc-range-plot'), 'comparison worksheet plot fits horizontally');
    await rangeKeyboard(p, 8);
    await rangeLock(p).press('Enter');
    check(await confirmedBand(p, 7, 9), '50% grass comparison accepts estimated 8 and explains the repeated 7–9 band');
    const exact=p.locator('#cc-range-number');
    await exact.fill('7.5');
    check(await p.locator('#cc-range-slider').inputValue()==='7.5'&&
      /7\.5/.test(await p.locator('#cc-range-line-value').textContent()),
      'typing a half-step synchronizes the slider and graph without clicking or dragging a track');
    await exact.fill('8');
    await rangeLock(p).click();
    check(await confirmedBand(p, 7, 9), 'the typed estimate uses the same lock and evidence band');
    await p.locator('#cc-range-estimate').fill(RANGE_NOTE);
    await shot(p, '1366-light-range-comparison', true);
    check(compared.length === 12 && compared[0][1] === baseline[0][1] &&
      compared[0][2] === Math.floor(baseline[0][2] / 2) &&
      compared.some((row, i) => row[6] !== baseline[i][6]),
    'comparison keeps the starting herd, halves food availability, and changes a population result');
    await p.locator('#cc-view-baseline').click();
    check(JSON.stringify(await openHistory()) === JSON.stringify(baseline),
      'comparison leaves the complete baseline intact');
    await p.locator('#cc-view-comparison').click();

    const checkFood = p.locator('#cc-check-food');
    await checkFood.locator('input[name="cc-check-food"][value="herd"]').check();
    await p.locator('#cc-check-answer').click();
    const first = (await p.locator('#cc-feedback').textContent()).trim();
    check(await p.locator('#cc-feedback').isVisible() && first.length > 10, 'an alternate food claim gets visible written feedback');
    await checkFood.locator('input[name="cc-check-food"][value="grass"]').check();
    await p.locator('#cc-check-answer').click();
    check((await p.locator('#cc-feedback').textContent()).trim() !== first,
      'rechecking changes the written feedback');
    await go(p, 'evidence');
    await p.locator('#cc-field-details summary').click();
    check(await fit(p, '#cc-field-chart[role="img"]') && await p.locator('#cc-field-data').isVisible(),
      'published evidence has a distinct chart and data presentation');
    await p.locator('input[name="cc-check-field"][value="yes"]').check();
    await p.locator('#cc-check-field-answer').click();
    check(/counts alone/.test(await p.locator('#cc-field-feedback').textContent()),
      'a claim that the graph proves its cause gets corrective feedback');
    await p.locator('input[name="cc-check-field"][value="no"]').check();
    await p.locator('#cc-check-field-answer').click();
    check(/separate evidence/.test(await p.locator('#cc-field-feedback').textContent()),
      'the evidence check explains why the graph alone does not establish a cause');
    await fieldRateStudy(p);
    await go(p, 'explain');
    await compactExplain(p, 'desktop Explain', 430);
    const picker = explainPicker(p), prevPrompt = explainPrev(p), nextPrompt = explainNext(p);
    const questionPos = p.locator('#cc-explain-position');
    check((await p.locator('#cc-writing-prediction').textContent()).includes(TEXT.prediction) &&
      /revise about your prediction/i.test(await p.locator('#cc-hint-claim').textContent()),
      'Explain brings the student’s actual prediction beside the first response without adding a required question');
    const chosenEvidence = () => p.locator('#cc-explain details[data-cc-evidence][open]')
      .evaluateAll(details => details.map(el => el.dataset.ccEvidence));
    check(await picker.inputValue() === 'claim' && await prevPrompt.isDisabled() &&
      /Required question 1 of 5/.test(await questionPos.textContent()),
      'the first Explain question opens by default and Previous does not wrap');
    await nextPrompt.press('Enter');
    check(await picker.inputValue() === 'shortage-rule' && await p.locator('#cc-shortage-rule').isVisible() &&
      await p.locator('#cc-claim').isHidden() && await nextPrompt.evaluate(el => document.activeElement === el) &&
      /Required question 2 of 5/.test(await questionPos.textContent()),
      'Enter on Next displays just question 2 and keeps the working control focused');
    await (await explainQuestion(p, 'shortage-rule')).fill(TEXT.shortage);
    await readModelEvidenceBesidePrompt(p);
    await shot(p, '1366-light-explain-model-evidence', true);
    await prevPrompt.press('Space');
    check(await picker.inputValue() === 'claim' && await prevPrompt.isDisabled() &&
      await picker.evaluate(el => document.activeElement === el),
      'Space on Previous returns to the first question and moves focus away from the disabled button');
    for (const [key, writing] of Object.entries(EXPLAIN_WRITING).filter(([key]) => key !== 'limit')) {
      await (await explainQuestion(p, key)).fill(writing);
      if (key === 'long-run') {
        check(await lateEvidence(p, 'baseline').first().isVisible() &&
          await lateEvidence(p, 'comparison').first().isVisible() &&
          sameList(await readLateEvidence(p, 'baseline'), [[7, 15], [8, 7], [9, 10], [10, 15], [11, 7], [12, 10]]) &&
          sameList(await readLateEvidence(p, 'comparison'), [[7, 7], [8, 9], [9, 7], [10, 9], [11, 7], [12, 9]]),
          'the long-run response is supported by both actual late-round sequences next to the prompt');
      }
    }
    check((await chosenEvidence()).includes('field') && !(await chosenEvidence()).includes('habitat'),
      'the migration question brings field evidence forward without expanding the optional habitat group');
    const shownField = (await publishedEvidence(p).innerText()).replaceAll(',', '');
    check(await publishedEvidence(p).isVisible() &&
      ['1961', '1977', '263362', '1400000'].every(value => shownField.includes(value)) &&
      await currentExplain(p).isVisible(),
      'the field disclosure beside the migration prompt shows exact published endpoints without leaving Explain');
    const fullField = publishedEvidence(p).locator('details');
    check(await fullField.locator('table').isHidden(), 'the complete field table is available without expanding the default view');
    await fullField.locator('summary').click();
    const fieldYears = await fullField.locator('tbody th').evaluateAll(rows => rows.map(row => Number(row.textContent.trim())));
    check(await fullField.locator('table').isVisible() && fieldYears.length === 20 && fieldYears.includes(1994) &&
      fieldYears.includes(1999) && [1995, 1996, 1997, 1998].every(year => !fieldYears.includes(year)),
      'the prompt can disclose all 20 exact estimates while keeping absent drought-era years absent');
    await picker.press('End');
    check(await picker.inputValue() === 'habitat-claim' && await nextPrompt.isDisabled() &&
      await p.locator('#cc-habitat-claim').isVisible() && /Optional habitat question/.test(await questionPos.textContent()),
      'native keyboard selection reaches the optional habitat question last and Next does not wrap');
    await prevPrompt.press('Enter');
    check(await picker.inputValue() === 'limit' && await p.locator('#cc-limit').isVisible() &&
      /Required question 5 of 5/.test(await questionPos.textContent()) && /Optional question/.test(await nextPrompt.textContent()),
      'the last required question makes the optional next step clear');
    await (await explainQuestion(p, 'limit')).fill(TEXT.limit);
    check(/5 of 5 required responses/i.test(await p.locator('#cc-explain-progress').textContent()),
      'progress recognizes all five required responses while the optional habitat answer remains blank');
    await go(p, 'run');
    check(await p.locator('#cc-prediction').inputValue() === TEXT.prediction, 'switching sections preserves student work');
    const records=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage)
      .filter(k=>/aplab:openscied(-|:)b1-carrying-capacity/.test(k)).map(k=>[k,localStorage.getItem(k)])));
    const beforeReplay=await records();
    await p.locator('#cc-replay-grass').selectOption('75');
    await p.locator('#cc-replay').click();
    check(/Replay.*75%/.test(await p.locator('#cc-scenario').textContent()), 'the alternate practice setting is visible on the board');
    await rounds(p, 0);
    await next.click();
    await rounds(p, 1);
    check(JSON.stringify(await records())===JSON.stringify(beforeReplay),
      'replaying a comparison leaves both recorded runs, responses and estimates byte-for-byte unchanged');
    await p.locator('#cc-stop-replay').click();
    await rounds(p, 12);
    check(JSON.stringify(await openHistory())===JSON.stringify(compared), 'closing replay restores the recorded comparison');
    await go(p, 'explain');
    await axeAudit(p, 'desktop Explain');
    await shot(p, '1366-light-explain', true);

    await p.reload();
    await p.locator('.cc-nav [data-cc-go="explain"][aria-current="page"]').waitFor({ state: 'visible' });
    check(await explainPicker(p).inputValue() === 'limit' && await p.locator('#cc-limit').isVisible(),
      'reload goes directly to the saved Explain question');
    await explainQuestion(p, 'shortage-rule');
    check(await modelTrial(p).inputValue() === 'comparison' && await modelRound(p).inputValue() === '8' &&
      sameList(await readExplainRound(p), [7, 6, 6, 3, 1, 9]),
      'the selected explaining evidence trial and round resume beside the shortage response');
    check(await explainMatches(p, EXPLAIN_WRITING),
    'the active prompt and all five required responses survive reload');
    check(await p.locator('#cc-writing-evidence').textContent().then(s => /baseline/i.test(s) && /50% grass comparison/i.test(s)),
      'both complete trials remain available beside the restored writing');
    const restoredField = await p.locator('#cc-writing-field').textContent();
    check(restoredField.includes(TEXT.fieldRise) && restoredField.includes(TEXT.fieldFall),
      'reloading directly into Explain brings both field interpretations alongside the writing');
    const restoredRanges = await p.locator('#cc-writing-range').textContent();
    check(restoredRanges.includes(RANGE_NOTE) && includesRange(restoredRanges, 7, 15) && includesRange(restoredRanges, 7, 9),
      'reloading directly into Explain restores both ranges and the student’s reasoning');
    await go(p, 'run');
    await rangeRunEvidence(p, 'baseline', 11, 7, 15);
    await rangeRunEvidence(p, 'comparison', 8, 7, 9);
    check(await p.locator('#cc-range-estimate').inputValue() === RANGE_NOTE, 'range reasoning also returns to the worksheet on reload');
    await go(p, 'explain');
    await p.locator('#cc-other-downloads > summary').click();
    const downloadPromise = p.waitForEvent('download');
    await p.locator('#cc-download').click();
    const download = await downloadPromise;
    check(download.suggestedFilename() === 'carrying-capacity-investigation.txt', 'download has the investigation filename');
    const report = normalizeReport(await fs.readFile(await download.path(), 'utf8'));
    check(report.includes(TEXT.prediction) && report.includes(TEXT.claim) && /simulat|model/i.test(report),
      'download contains student work and discloses the modeled evidence');
    check(/grass/i.test(report) && /50\s*%/.test(report), 'download includes the selected lower-grass comparison');
    check(Object.values(EXPLAIN_WRITING).every(writing => report.includes(writing)),
      'download includes all five required responses, not only the selected prompt');
    const fieldSection = report.split('Field evidence (classroom estimates, not simulated)\n')[1]
      ?.split('How did grass availability affect the herd in your model?')[0] || '';
    const fieldRecords = fieldSection.split('\n\n');
    check(fieldRecords.some(entry => /^1977\s*[–—-]\s*1978/.test(entry) &&
      correctedSignedRate(entry, -151066) && entry.includes(TEXT.fieldFall) && /source check: supported/i.test(entry)) &&
      fieldRecords.some(entry => /^1961\s*[–—-]\s*1977/.test(entry) &&
        correctedSignedRate(entry, 71039) && entry.includes(TEXT.fieldRise) && /source check: supported/i.test(entry)),
    'download preserves both checked signed field rates with their interval and each student interpretation');
    const rangeSection = report.split('Estimated fluctuation range (SIMULATED)\n')[1]?.split('Habitat challenge (SIMULATED)')[0] || '';
    const baselineLine = rangeSection.split(String.fromCharCode(10)).find(line => /Baseline.*estimate 11 wildebeest/.test(line)) || '';
    const reducedLine = rangeSection.split(String.fromCharCode(10)).find(line => /Comparison.*estimate 8 wildebeest/.test(line)) || '';
    check(includesRange(baselineLine, 7, 15) && includesRange(reducedLine, 7, 9) && rangeSection.includes(RANGE_NOTE),
      'real download ties each locked estimate to its own late range and includes the student’s reasoning');

    const copy = p.locator('#cc-copy');
    await copy.focus();
    await copy.press('Enter');
    const reportDialog = p.locator('#cc-report');
    await reportDialog.waitFor({ state: 'visible' });
    check(normalizeReport(await reportDialog.locator('#cc-report-text').inputValue()) === report,
      'copyable investigation agrees with the downloaded file');
    await p.keyboard.press('Escape');
    await reportDialog.waitFor({ state: 'hidden' });
    check(await copy.evaluate(el => document.activeElement === el), 'Escape restores focus after previewing report');

    await go(p, 'run');
    const reset = p.locator('#cc-reset');
    await reset.click();
    await p.locator('#cc-reset-confirm').waitFor({ state: 'visible' });
    await p.keyboard.press('Escape');
    await p.locator('#cc-reset-confirm').waitFor({ state: 'hidden' });
    await go(p, 'explain');
    check(await explainMatches(p, EXPLAIN_WRITING),
    'canceling reset does not erase any of the Lesson 5 writing');
    await go(p, 'run');
    await reset.click();
    await p.locator('#cc-reset-confirm').click();
    await go(p, 'run');
    await rounds(p, 0);
    check(await p.locator('#cc-prediction').inputValue() === '', 'confirmed reset starts a fresh trial');
    check(await rangePlot(p).isHidden(), 'master reset hides the range worksheet until late rounds are available again');
    await p.locator('#cc-finish').click();
    await rounds(p, 12);
    check(await rangeLock(p).isDisabled() && await p.locator('#cc-range-estimate').inputValue() === '',
      'rerunning the same baseline after reset does not resurrect the estimate or its note');
    await go(p, 'evidence');
    await fieldInterval(p).selectOption('1977-1978');
    check(await fieldRate(p).inputValue() === '' && await fieldReasoning(p).inputValue() === '',
      'master reset also clears prior field calculations and interpretations');
    await go(p, 'explain');
    check(await explainPicker(p).inputValue() === 'claim' &&
      /0 of 5 required responses/i.test(await p.locator('#cc-explain-progress').textContent()) &&
      await explainMatches(p, Object.fromEntries(Object.keys(EXPLAIN_WRITING).map(key => [key, '']))),
    'master reset clears all core Explain responses, progress, and the last prompt selection');
  });
}

async function followComparisonReplacement(browser,url){
  await withPage(browser,{name:'comparison-replacement',width:390,height:844,dark:true},async p=>{
    await readiness(p,url,'dark');
    const key='aplab:openscied-b1-carrying-capacity:run-v1';
    const read=()=>p.evaluate(k=>localStorage.getItem(k),key);
    await p.locator('#cc-prediction').fill('I expect the herd to grow.');
    await p.locator('#cc-finish').click();await rounds(p,12);
    await p.locator('#cc-compare').click();
    await p.locator('#cc-finish').click();await rounds(p,12);
    await p.locator('#cc-range-trial').selectOption('comparison');
    await dragRangeLine(p,8);await rangeLock(p).click();
    const estimate=p.locator('[data-range-summary="comparison"]');
    check(/8 wildebeest/.test(await estimate.textContent()),'comparison contains an old locked estimate');
    const before=await read();
    await p.locator('#cc-replace-comparison').click();
    await p.locator('#cc-replace-grass').selectOption('75');
    await p.getByRole('button',{name:'Keep saved comparison'}).click();
    check(await read()===before,'cancel leaves the recorded run untouched');
    await p.locator('#cc-replay-grass').selectOption('75');
    await p.locator('#cc-replay').click();await p.locator('#cc-finish').click();await rounds(p,12);
    check(await read()===before,'finishing practice still does not alter the recorded run');
    await p.locator('#cc-adopt-replay').click();
    await p.getByRole('button',{name:'Save practice as comparison'}).click();
    await p.reload();
    check(/Comparison.*75%/.test(await p.locator('#cc-scenario').textContent()),'explicit adoption persists the 75% trial on reload');
    await p.locator('#cc-replace-comparison').click();
    await p.locator('#cc-replace-grass').selectOption('50');
    await p.getByRole('button',{name:'Restart comparison only'}).click();await rounds(p,0);
    await p.locator('#cc-finish').click();await rounds(p,12);
    await p.locator('#cc-range-trial').selectOption('comparison');
    check(await rangeLock(p).isDisabled()&&!/8 wildebeest/.test(await estimate.textContent()),'rerunning 50% does not restore old plotted marks');
    const saved=JSON.parse(await read()),old=JSON.parse(before);
    check(saved.comparisonRevision===2&&JSON.stringify(saved.baseline)===JSON.stringify(old.baseline)&&
      JSON.stringify(saved.answers)===JSON.stringify(old.answers),'replacement preserves the baseline and student writing');
  });
}

(async () => {
  const server = await serve();
  let browser;
  try {
    browser = await chromium.launch(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {});
    const url = server.url + FILE;
    await companionHeaders(browser, server.url);
    await visualSweep(browser, url);
    await followWorkflow(browser, url);
    await followComparisonReplacement(browser, url);
    await followHabitatWorkflow(browser, url);
    await followAdequateHabitat(browser, url);
    await dashboardRelease(browser, server.url);
    console.log(`carrying-capacity-browser: ${checks} checks passed`);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
