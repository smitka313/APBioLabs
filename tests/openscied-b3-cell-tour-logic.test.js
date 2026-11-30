/* Cell Tour content and scoring: answer keys point at real content, the science is right for an animal cell,
   scoring and completion are right, and saved data is cleaned rather than trusted.
   Run: node --test tests/openscied-b3-cell-tour-logic.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../openscied-b3-cell-tour-logic.js');

test('every answer key points at real content, with no duplicate ids', () => {
  for (const list of [L.ORGANELLES, L.TOKENS, L.NOTICES, L.WONDERS, L.CELLS, L.STAINS, L.EVIDENCE, L.CLAIMS, L.FIND, L.WHATIF, L.READY]) {
    const ids = list.map(x => x.id); assert.equal(new Set(ids).size, ids.length);
  }
  for (const f of L.FIND) assert.ok(L.byId[f.answer], f.id);
  for (const e of L.EVIDENCE) { assert.ok(L.CELLS.some(c => c.id === e.answer)); assert.ok(L.STAINS.some(s => s.id === e.stain)); }
  for (const c of L.CLAIMS) assert.ok(c.answer >= 0 && c.answer < c.options.length, c.id);
  for (const w of L.WHATIF) assert.ok(w.answer >= 0 && w.answer < w.options.length && L.byId[w.part], w.id);
  for (const r of L.READY) { assert.ok(r.options.includes(r.answer)); for (const o of r.options) assert.ok(L.byId[o], o); }
  for (const t of L.TOKENS) for (const z of t.accept) assert.ok(L.ZONES.some(x => x.id === z), t.id);
});

test('animal-cell model: plant-only parts belong outside, and each organelle has the right place', () => {
  assert.deepEqual(L.TOKENS.filter(t => t.accept.includes('none')).map(t => t.id).sort(), ['cell-wall', 'central-vacuole', 'chloroplast']);
  assert.deepEqual(L.tokenById.nucleus.accept, ['center']);
  assert.deepEqual(L.tokenById.membrane.accept, ['edge']);
  assert.ok(L.tokenById['rough-er'].accept.includes('near'));
  assert.ok(L.tokenById.centrosome.accept.includes('near'));
  assert.ok(L.tokenById.mitochondrion.accept.includes('cyto') && !L.tokenById.mitochondrion.accept.includes('center'));
  assert.deepEqual(L.UNIT3.slice().sort(), ['centrosome', 'cytoskeleton', 'golgi', 'membrane', 'mitochondrion', 'nucleus', 'ribosome', 'rough-er']);
});

test('the scrape heals: the gap only shrinks and closes on the last day; dividing rises then falls', () => {
  const d = L.SCRAPE_DAYS;
  for (let i = 1; i < d.length; i++) assert.ok(d[i].gap < d[i - 1].gap, 'gap shrinks on day ' + i);
  assert.equal(d.at(-1).gap, 0);
  assert.equal(d[0].dividing, 0);
  assert.ok(Math.max(...d.map(x => x.dividing)) > d.at(-1).dividing, 'division slows once the gap closes');
});

test('microscope data match the claims: most ER in pancreas, most mitochondria in muscle, spindle only when dividing', () => {
  const most = stain => Object.entries(L.SIGNAL).sort((a, b) => b[1][stain] - a[1][stain])[0][0];
  assert.equal(most('er'), 'pancreas'); assert.equal(most('mito'), 'muscle'); assert.equal(most('tubule'), 'dividing');
  for (const e of L.EVIDENCE) assert.equal(most(e.stain), e.answer, e.id + ' answer matches the stain signal');
  assert.match(L.OBSERVE.dividing.tubule, /spindle/); assert.doesNotMatch(L.OBSERVE.muscle.tubule, /spindle/);
});

test('what-if outcomes are the accurate ones', () => {
  const ans = Object.fromEntries(L.WHATIF.map(w => [w.id, w.options[w.answer]]));
  assert.match(ans.ribosome, /No new proteins/); assert.match(ans.centrosome, /unevenly/);
  assert.match(ans.mitochondrion, /ATP/); assert.match(ans.receptor, /keeps dividing/);
});

test('scores and steps: a full save is complete; protein order starts fully scrambled', () => {
  assert.equal(L.orderPlaced(L.START_ORDER), 0);
  const right = Object.fromEntries(L.TOKENS.map(t => [t.id, t.accept[0]]));
  assert.equal(L.modelScore(right), 11);
  assert.equal(L.modelScore({ nucleus: 'cyto', chloroplast: 'cyto' }), 0);
  const s = L.fresh();
  assert.equal(L.progress(s).started, false);
  Object.assign(s, { daysSeen: [0, 1, 2, 3, 4], notices: ['n1', 'n2'], wonders: ['w1'], initialModel: { ...right, nucleus: 'cyto' }, initialDone: true, confidence: 2,
    seen: { pancreas: ['dna', 'er', 'mito', 'tubule'], muscle: ['dna', 'er', 'mito', 'tubule'], dividing: ['dna', 'er', 'mito', 'tubule'] }, evidence: Object.fromEntries(L.EVIDENCE.map(e => [e.id, e.answer])),
    claims: Object.fromEntries(L.CLAIMS.map(c => [c.id, c.answer])), explored: L.UNIT3.slice(), find: Object.fromEntries(L.FIND.map(f => [f.id, { tries: 1, found: true }])),
    whatif: Object.fromEntries(L.WHATIF.map(w => [w.id, { prediction: 0, ran: true }])), order: L.CORRECT_ORDER.slice(), orderChecked: true,
    revisedModel: right, revisedDone: true, answered: { w1: 'now' }, ready: Object.fromEntries(L.READY.map(r => [r.id, r.answer])), reflection: 'The nucleus, because DNA mutations matter.' });
  const p = L.progress(s);
  assert.equal(p.count, 7); assert.equal(p.complete, true);
  assert.equal(L.modelScore(s.initialModel), 10);
  assert.equal(L.whatifRight(s.whatif), 2, 'two of the four answers are option 0');
  const full = s.seen;
  s.seen = Object.fromEntries(L.CELLS.map(c => [c.id, ['er', 'mito', 'tubule']]));
  assert.equal(L.stepsDone(s).investigate, false, 'the chromosome question also needs the DNA stain on every cell');
  s.seen = full; assert.equal(L.stepsDone(s).investigate, true);
  s.seen = { pancreas: ['bright'] };
  assert.equal(L.stepsDone(s).investigate, false, 'looking without a stain does not count');
  s.ownQuestion = 'Why do scabs itch?';
  assert.equal(L.stepsDone(s).revise, false, 'a new own question must also be marked at the end');
});

test('saved data is cleaned: bad values are dropped and a model only counts as done when complete', () => {
  const s = L.clean({ v: 1, step: 'nowhere', scrapeDay: 9, daysSeen: [3, 77], notices: ['n1', 'x'], wonders: 'w1', ownQuestion: 'q'.repeat(300),
    initialModel: { nucleus: 'center', bogus: 'edge', golgi: 'moon' }, initialDone: true, confidence: 7,
    seen: { pancreas: ['er', 'uv'], liver: ['dna'] }, evidence: { e1: 'liver', e2: 'muscle' }, claims: { c1: 5, c2: 1 },
    whatif: { ribosome: { prediction: 9, ran: true }, receptor: { prediction: 1, ran: true } }, order: ['p1', 'p1', 'p2', 'p3', 'p4', 'p5'], orderChecked: true,
    answered: { w1: 'now', w9: 'still', own: 'maybe' }, reflection: 7, lastVisitedAt: 'x' });
  assert.equal(s.step, 'phenomenon'); assert.equal(s.scrapeDay, 0); assert.deepEqual(s.daysSeen, [0, 3]);
  assert.deepEqual(s.notices, ['n1']); assert.deepEqual(s.wonders, []); assert.equal(s.ownQuestion.length, 160);
  assert.deepEqual(s.initialModel, { nucleus: 'center' }); assert.equal(s.initialDone, false); assert.equal(s.confidence, 0);
  assert.deepEqual(s.seen, { pancreas: ['er'] }); assert.deepEqual(s.evidence, { e2: 'muscle' }); assert.deepEqual(s.claims, { c2: 1 });
  assert.deepEqual(s.whatif, { receptor: { prediction: 1, ran: true } });
  assert.deepEqual(s.order, L.START_ORDER); assert.equal(s.orderChecked, false);
  assert.deepEqual(s.answered, { w1: 'now' }); assert.equal(s.reflection, ''); assert.equal(s.lastVisitedAt, 0);
  assert.deepEqual(L.clean(null), L.fresh()); assert.deepEqual(L.clean({ v: 2 }), L.fresh());
});

test('the parts tray is shuffled per student, repeatable, and never groups the plant-only parts', () => {
  const orders = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const o = L.trayOrder(seed);
    assert.deepEqual(o.slice().sort(), L.TOKENS.map(t => t.id).sort(), 'every part appears once');
    assert.deepEqual(L.trayOrder(seed), o, 'the same seed gives the same order');
    const at = L.PLANT_ONLY.map(id => o.indexOf(id)).sort((x, y) => x - y);
    assert.ok(at.every((v, i) => !i || v - at[i - 1] >= 3), 'plant-only parts are at least three places apart for seed ' + seed);
    orders.add(o.join());
  }
  assert.ok(orders.size > 250, 'students get different orders');
  const ends = [...orders].filter(o => L.PLANT_ONLY.every(id => o.split(',').slice(-3).includes(id))).length;
  assert.equal(ends, 0, 'the plant-only parts are never all together at the end');
});

test('the microtubule stain text does not promise a spindle in cells that are not dividing', () => {
  assert.doesNotMatch(L.STAINS.find(x => x.id === 'tubule').shows, /spindle/);
  assert.match(L.OBSERVE.dividing.tubule, /spindle/);
});

test('claim questions are full questions, and evidence questions name the stains they need', () => {
  for (const c of L.CLAIMS) { assert.match(c.q, /\?$/); assert.doesNotMatch(c.q, /…/); }
  assert.deepEqual(L.EVIDENCE.find(e => e.id === 'e3').stains, ['dna', 'tubule']);
  for (const e of L.EVIDENCE) assert.ok(e.stains.includes(e.stain));
  assert.equal(L.clean({ ...L.fresh(), signalOn: true }).signalOn, true);
  assert.equal(L.clean({ ...L.fresh(), signalOn: 'yes' }).signalOn, false);
});

test('steps unlock in order, and a step once reached stays open', () => {
  const s = L.fresh();
  assert.deepEqual(L.STEPS.map(k => L.stepUnlocked(s, k)), [true, false, false, false, false, false, false]);
  Object.assign(s, { daysSeen: [0, 1, 2, 3, 4], notices: ['n1', 'n2'], wonders: ['w1'] });
  assert.equal(L.stepUnlocked(s, 'model'), true); assert.equal(L.stepUnlocked(s, 'investigate'), false);
  s.reached = L.reachedIndex(s); s.notices = ['n1'];
  assert.equal(L.stepsDone(s).phenomenon, false); assert.equal(L.stepUnlocked(s, 'model'), true, 'undoing earlier work does not relock a reached step');
  assert.deepEqual(L.stepNeeds(s, 'phenomenon'), ['tap at least 2 things you notice (1 of 2)']);
  assert.match(L.stepNeeds(L.fresh(), 'investigate')[0], /^look at all three cells with the DNA, ER, Mitochondria and Microtubule stains$/);
  assert.equal(L.clean({ ...L.fresh(), reached: 99 }).reached, 0); assert.equal(L.clean({ ...L.fresh(), reached: 3 }).reached, 3);
});


test('revision reasoning is bounded, survives cleaning, and has an empty legacy default', () => {
  assert.equal(L.clean({ v: 1 }).revisionReason, '');
  assert.equal(L.clean({ v: 1, revisionReason: 7 }).revisionReason, '');
  assert.equal(L.clean({ v: 1, revisionReason: 'x'.repeat(601) }).revisionReason.length, 600);
  assert.equal(L.clean({ v: 1, revisionReason: 'I kept the nucleus based on the DNA stain.' }).revisionReason, 'I kept the nucleus based on the DNA stain.');
});

test('answer choices are shuffled per student and per question, repeatably, never in the authored order', () => {
  const keys = [...L.EVIDENCE.map(e => [e.id, L.CELLS.length]), ...L.CLAIMS.map(c => [c.id, c.options.length]), ...L.WHATIF.map(w => ['wi-' + w.id, w.options.length]), ...L.READY.map(r => [r.id, r.options.length])];
  const firstSlot = new Map();
  for (let seed = 1; seed <= 200; seed++) for (const [k, n] of keys) {
    const o = L.choiceOrder(seed, k, n);
    assert.deepEqual(o.slice().sort(), Array.from({ length: n }, (_, i) => i), 'a permutation');
    assert.deepEqual(L.choiceOrder(seed, k, n), o, 'same seed, same order');
    assert.ok(o.some((v, i) => v !== i), 'never the authored order');
    firstSlot.set(k + ':' + o[0], (firstSlot.get(k + ':' + o[0]) || 0) + 1);
  }
  for (const [k, n] of keys) for (let i = 0; i < n; i++) assert.ok((firstSlot.get(k + ':' + i) || 0) > 10, `each choice of ${k} is sometimes listed first`);
  assert.notDeepEqual(L.choiceOrder(5, 'c1', 3).concat(L.choiceOrder(5, 'c2', 3), L.choiceOrder(5, 'c3', 3)), [0, 1, 2, 0, 1, 2, 0, 1, 2]);
});
