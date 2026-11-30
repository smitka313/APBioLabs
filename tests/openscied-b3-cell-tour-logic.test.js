/* Cell Tour content and scoring: every answer exists, the content is accurate for an animal cell,
   scoring is right, and saved data is cleaned rather than trusted. Run: node --test tests/openscied-b3-cell-tour-logic.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../openscied-b3-cell-tour-logic.js');

test('every answer key points at a real part, with no duplicate ids', () => {
  const ids = L.ORGANELLES.map(o => o.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const m of L.MATCH) assert.ok(L.byId[m.answer], m.id);
  for (const f of L.FIND) assert.ok(L.byId[f.answer], f.id);
  for (const r of L.READY) { assert.ok(r.options.includes(r.answer), r.id); for (const o of r.options) assert.ok(L.byId[o], o); }
  for (const m of L.LABEL_MARKERS) assert.ok(L.LABEL_OPTIONS.includes(m), m);
  for (const p of L.PROTEIN_STEPS) assert.ok(L.byId[p.at], p.id);
});

test('animal-cell facts: no cell wall, chloroplast or large central vacuole; centrosomes and 8 Unit 3 parts', () => {
  const memory = Object.fromEntries(L.MEMORY.map(m => [m.id, m.animal]));
  assert.equal(memory['cell-wall'], false);
  assert.equal(memory.chloroplast, false);
  assert.equal(memory['central-vacuole'], false);
  assert.equal(memory.centrosome, true);
  assert.equal(L.ORGANELLES.some(o => /chloroplast|cell wall/i.test(o.name)), false, 'no plant-only parts are drawn');
  assert.deepEqual(L.UNIT3.slice().sort(), ['centrosome', 'cytoskeleton', 'golgi', 'membrane', 'mitochondrion', 'nucleus', 'ribosome', 'rough-er']);
  assert.match(L.byId.membrane.where, /no cell wall/i);
});

test('the protein path runs nucleus → pore → rough ER → vesicle → Golgi → membrane, and the start order is fully scrambled', () => {
  assert.deepEqual(L.PROTEIN_STEPS.map(p => p.at), ['nucleus', 'nucleus', 'rough-er', 'vesicle', 'golgi', 'membrane']);
  assert.equal(L.orderPlaced(L.START_ORDER), 0, 'no step starts in its correct place');
  assert.equal(L.orderCorrect(L.CORRECT_ORDER), true);
  assert.equal(L.orderCorrect(L.START_ORDER), false);
});

test('scores are counted against hand-checked answers', () => {
  assert.equal(L.memoryScore(['nucleus', 'membrane', 'mitochondrion', 'ribosome', 'golgi', 'er', 'centrosome']), 10);
  assert.equal(L.memoryScore([]), 3, 'leaving everything unchosen still gets the three plant-only parts right');
  assert.equal(L.memoryScore(['cell-wall']), 2);
  assert.equal(L.labelScore({ nucleus: 'nucleus', mitochondrion: 'golgi', 'rough-er': 'rough-er' }), 2);
  assert.equal(L.matchScore(Object.fromEntries(L.MATCH.map(m => [m.id, m.answer]))), 8);
  assert.equal(L.readyScore({ r1: 'nucleus', r2: 'ribosome' }), 1);
});

test('a finished save is complete; an empty save is not started', () => {
  const s = L.fresh();
  assert.equal(L.progress(s).started, false);
  Object.assign(s, { memory: ['nucleus'], memoryChecked: true, confidence: 3, firstLabelsDone: true, explored: L.UNIT3.slice(),
    match: Object.fromEntries(L.MATCH.map(m => [m.id, m.answer])), find: Object.fromEntries(L.FIND.map(f => [f.id, { tries: 1, found: true }])),
    order: L.CORRECT_ORDER.slice(), orderChecked: true, finalLabels: Object.fromEntries(L.LABEL_MARKERS.map(m => [m, m])),
    ready: Object.fromEntries(L.READY.map(r => [r.id, r.answer])), reflection: 'The nucleus, because DNA mutations matter.' });
  for (const m of L.LABEL_MARKERS) s.firstLabels[m] = m;
  const p = L.progress(s);
  assert.equal(p.count, 6); assert.equal(p.complete, true);
  s.reflection = 'short';
  assert.equal(L.progress(s).done.ready, false, 'a one-word reflection does not finish the last step');
});

test('saved data is cleaned: bad values are dropped and a checked order must really be correct', () => {
  const dirty = { v: 1, step: 'nowhere', memory: ['nucleus', 'bogus'], memoryChecked: 'yes', confidence: 9, explored: ['golgi', 42],
    match: { m1: 'ribosome', m2: 'not-a-part' }, find: { f1: { tries: 1e9, found: true }, f9: { found: true } },
    order: ['p1', 'p1', 'p2', 'p3', 'p4', 'p5'], orderChecked: true, finalLabels: { nucleus: '<script>' }, ready: { r1: 'golgi', r2: 'xx' },
    reflection: 'x'.repeat(900), lastVisitedAt: 'soon' };
  const s = L.clean(dirty);
  assert.equal(s.step, 'remember');
  assert.deepEqual(s.memory, ['nucleus']);
  assert.equal(s.memoryChecked, false);
  assert.equal(s.confidence, 0);
  assert.deepEqual(s.explored, ['golgi']);
  assert.deepEqual(s.match, { m1: 'ribosome' });
  assert.deepEqual(s.find, { f1: { tries: 99, found: true } });
  assert.deepEqual(s.order, L.START_ORDER, 'an order with a duplicate step is rejected');
  assert.equal(s.orderChecked, false);
  assert.deepEqual(s.finalLabels, {});
  assert.deepEqual(s.ready, { r1: 'golgi' });
  assert.equal(s.reflection.length, 600);
  assert.equal(s.lastVisitedAt, 0);
  assert.deepEqual(L.clean(null), L.fresh());
  assert.deepEqual(L.clean({ v: 2 }), L.fresh());
  assert.equal(L.clean({ v: 1, order: L.START_ORDER, orderChecked: true }).orderChecked, false, 'checked is dropped when the order is wrong');
});
