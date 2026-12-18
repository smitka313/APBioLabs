/* Cell Cycle Explorer rules, checked against hand-written reference values. Run: node --test tests/openscied-b3-cell-cycle-explorer-logic.test.js */
const test = require('node:test'), assert = require('node:assert/strict');
const L = require('../openscied-b3-cell-cycle-explorer-logic.js');
const cell = (o) => Object.assign({ nutrients: 0, proteins: 0, organelles: 0, chromosomes: 0, attached: 0, damaged: false }, o);

test('G1 checkpoint: 3 of each material and undamaged DNA (game values)', () => {
  assert.equal(L.checkGate('g1', cell({ nutrients: 3, proteins: 3, organelles: 3 })).pass, true);
  assert.equal(L.checkGate('g1', cell({ nutrients: 6, proteins: 6, organelles: 6 })).pass, true);
  for (const k of ['nutrients', 'proteins', 'organelles']) {
    const c = cell({ nutrients: 3, proteins: 3, organelles: 3 }); c[k] = 2;
    const r = L.checkGate('g1', c); assert.equal(r.pass, false); assert.equal(r.missing.length, 1);
  }
  assert.equal(L.checkGate('g1', cell({ nutrients: 3, proteins: 3, organelles: 3, damaged: true })).pass, false);
  assert.match(L.checkGate('g1', cell({ nutrients: 5, proteins: 2, organelles: 4 })).message, /make 1 more protein\./);
});
test('G2 checkpoint: 4 chromosomes copied, 1 of each material, undamaged DNA', () => {
  assert.equal(L.checkGate('g2', cell({ nutrients: 1, proteins: 1, organelles: 1, chromosomes: 4 })).pass, true);
  assert.equal(L.checkGate('g2', cell({ nutrients: 1, proteins: 1, organelles: 1, chromosomes: 3 })).pass, false);
  assert.equal(L.checkGate('g2', cell({ nutrients: 0, proteins: 1, organelles: 1, chromosomes: 4 })).pass, false);
  assert.equal(L.checkGate('g2', cell({ nutrients: 1, proteins: 1, organelles: 1, chromosomes: 4, damaged: true })).pass, false);
});
test('M checkpoint: all 4 chromosomes attached', () => {
  assert.equal(L.checkGate('m', cell({ attached: 4 })).pass, true);
  assert.equal(L.checkGate('m', cell({ attached: 3 })).pass, false);
  assert.match(L.checkGate('m', cell({ attached: 3 })).message, /attach 1 more chromosome\./);
});
test('several missing items are joined with commas and "and"', () => {
  assert.match(L.checkGate('g1', cell({ nutrients: 1, proteins: 2, organelles: 0 })).message, /make 2 more nutrients, make 1 more protein and make 3 more organelles\./);
});
test('bad input never gives NaN or negatives', () => {
  for (const bad of [null, undefined, 'x', { nutrients: NaN, proteins: -4, organelles: Infinity, chromosomes: 99, attached: 'a' }]) {
    const c = L.cleanCell(bad); for (const v of Object.values(c)) if (typeof v === 'number') assert.ok(Number.isFinite(v) && v >= 0);
    for (const id of L.GATE_IDS) { const r = L.checkGate(id, bad); assert.equal(typeof r.pass, 'boolean'); r.requirements.forEach(q => assert.ok(Number.isFinite(q.have))); }
  }
  assert.throws(() => L.checkGate('nope', {}));
});
test('a starting cell never already passes', () => {
  for (const id of L.GATE_IDS) for (let seed = 1; seed <= 300; seed++) assert.equal(L.checkGate(id, L.startCell(id, L.mulberry(seed))).pass, false, id + ' seed ' + seed);
  for (const id of L.GATE_IDS) assert.equal(L.checkGate(id, L.startCell(id)).pass, false);
});
test('quiz: same seed gives the same questions; every answer is checked right', () => {
  const a = L.makeQuiz(12345), b = L.makeQuiz(12345);
  assert.deepEqual(a, b); assert.deepEqual(a.map(q => q.id), L.QUIZ_IDS); assert.equal(a.length, 11);
  assert.notDeepEqual(L.makeQuiz(1).map(q => q.options.map(o => o.id)), L.makeQuiz(2).map(q => q.options.map(o => o.id)));
  for (const q of a) {
    assert.equal(L.checkAnswer(q, q.answer), true);
    if (q.type === 'mc' || q.type === 'picture') { assert.equal(q.options.filter(o => o.id === q.answer).length, 1); q.options.filter(o => o.id !== q.answer).forEach(o => assert.equal(L.checkAnswer(q, o.id), false)); }
    assert.ok(q.explain && q.hint);
  }
  const ord = a[0]; assert.equal(L.checkAnswer(ord, ['s', 'g1', 'g2', 'm']), false); assert.equal(L.checkAnswer(ord, ['g1', 's', 'g2']), false);
  assert.equal(L.checkAnswer(null, 'x'), false);
});
test('quiz scenarios have exactly one clear reason and a right answer that matches the rules', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const q = L.makeQuiz(seed), g1 = q.find(x => x.id === 'cp-g1'), g2 = q.find(x => x.id === 'cp-g2');
    const nums = g1.prompt.match(/\d+/g).slice(1).map(Number).slice(0, 3);   // nutrients, proteins, organelles in the prompt
    assert.equal(nums.filter(n => n < 3).length, 1, 'g1 seed ' + seed);
    assert.match(g1.options.find(o => o.id === 'right').text, /^It is held\. It needs to make \d more (nutrient|protein|organelle)s?\.$/);
    const copied = Number(g2.prompt.match(/copied (\d)/)[1]); assert.ok(copied >= 1 && copied <= 3);
    assert.match(g2.options.find(o => o.id === 'right').text, new RegExp('copy ' + (4 - copied) + ' more chromosome'));
  }
});
test('clean and progress are robust and count five equal parts', () => {
  for (const bad of [null, 5, 'x', [], { quiz: 7, gates: null, g0: 'x', viewed: [] }]) { const s = L.clean(bad), p = L.progress(s); assert.equal(p.done, 0); assert.equal(p.total, 5); assert.equal(p.complete, false); }
  const s = L.fresh(); L.PHASE_IDS.forEach(id => { s.viewed[id] = true; }); L.GATE_IDS.forEach(id => { s.gates[id].passed = true; });
  s.g0.sent = s.g0.back = true; ['nerve', 'liver', 'skin'].forEach(id => { s.g0.cells[id] = true; });
  L.QUIZ_IDS.forEach((id, i) => { s.quiz[id] = { done: true, tries: i % 2, first: i % 2 === 0 }; }); s.explain = 'Because.';
  const p = L.progress(L.clean(JSON.parse(JSON.stringify(s)))); assert.equal(p.done, 5); assert.equal(p.complete, true); assert.equal(p.first, 6);
  s.explain = '   '; assert.equal(L.progress(s).done, 4);
  const o = L.clean({ quiz: { order: { done: false, tries: 3, first: true } } }); assert.equal(o.quiz.order.first, false);   // "first try" needs "done"
});
test('phases and M steps', () => {
  assert.deepEqual(L.PHASE_IDS, ['g1', 's', 'g2', 'm', 'g0']);
  assert.deepEqual([0, 0.24, 0.26, 0.5, 0.74, 0.99, 1, -1, NaN].map(p => L.mStepAt(p).id), ['condense', 'condense', 'line', 'apart', 'apart', 'pinch', 'pinch', 'condense', 'condense']);
  assert.equal(Math.round(L.PHASES.reduce((t, p) => t + p.share, 0) * 100), 100);
});
