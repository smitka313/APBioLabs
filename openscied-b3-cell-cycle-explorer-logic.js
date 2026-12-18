/* Cell Cycle Explorer: the facts, the checkpoint rules, the quiz and the saved-work rules, with no page code, so they can be tested alone.
   Used by openscied-b3-cell-cycle-explorer.js (browser) and tests/openscied-b3-cell-cycle-explorer-logic.test.js (Node).

   What the model assumes (also in the page's "What this model shows" section):
   - A model cell has 4 chromosomes. A real human cell has 46. Four keeps the picture readable and matches the cell-cycle game.
   - The checkpoint numbers use the game's rules: G1 needs at least 3 nutrients, 3 proteins and 3 organelles; G2 needs all 4 chromosomes
     copied and at least 1 of each material. A real cell does not count in whole numbers. It senses size, nutrients, growth signals and DNA.
   - Every checkpoint also needs undamaged DNA, which is what p53 helps check. The game leaves damage out.
   - The M checkpoint is the spindle checkpoint: every chromosome must be lined up and attached to a spindle fiber. In the game, the
     M checkpoint double-checks the whole scorecard instead.
   - Phase lengths on the wheel are not to scale. In a real human cell G1 is longest and M is shortest, about an hour.
   - G0 is a resting state that a cell enters from G1. Some cells (mature nerve cells) stay there. Others (liver cells) can re-enter G1. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.CellCycleExplorerLogic = factory(); }(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PHASE_IDS = ['g1', 's', 'g2', 'm', 'g0'];
  const PHASES = [
    { id: 'g1', name: 'G1', title: 'Grow and gather', share: 0.4,
      does: 'The cell grows bigger. It takes in nutrients and makes proteins and organelles, the parts it needs to run.',
      see: ['The cell gets bigger.', 'Nutrients come in through the cell membrane.', 'Each of the 4 chromosomes is a single thread.'] },
    { id: 's', name: 'S', title: 'Copy the DNA', share: 0.3,
      does: 'The cell copies all of its DNA. Each chromosome becomes two identical halves that stay joined.',
      see: ['The chromosomes are copied one by one.', 'A copied chromosome has two joined halves.', 'The cell stays about the same size.'] },
    { id: 'g2', name: 'G2', title: 'Get ready to divide', share: 0.2,
      does: 'The cell grows a little more, makes more organelles and proteins, and gets ready to divide.',
      see: ['All 4 chromosomes are copied (two joined halves each).', 'There are more organelles and proteins.', 'The nucleus is still there.'] },
    { id: 'm', name: 'M', title: 'Divide', share: 0.1,
      does: 'The cell divides in four steps. The chromosomes pull apart, then the cell pinches into two new cells.',
      see: ['The nucleus breaks down.', 'Spindle fibers pull the chromosome halves apart.', 'The cell pinches into two cells.'] },
    { id: 'g0', name: 'G0', title: 'Rest and do the job', share: 0,
      does: 'The cell stops getting ready to divide and does its job in the body. Some cells stay here for life. Others can come back to G1 when the body sends a signal.',
      see: ['The cell is not copying its DNA.', 'It uses its organelles to do its job.', 'It can only come back into the cycle through G1.'] }
  ];
  const PHASE = Object.fromEntries(PHASES.map(p => [p.id, p]));

  /* The four steps of M (mitosis and cytokinesis), each owning a quarter of the M progress slider. */
  const M_STEPS = [
    { id: 'condense', name: 'Chromosomes condense', tag: 'Prophase', text: 'The chromosomes coil up tight so they can move without tangling. The nucleus breaks down.' },
    { id: 'line', name: 'Chromosomes line up', tag: 'Metaphase', text: 'Spindle fibers attach to every chromosome and line them up across the middle.' },
    { id: 'apart', name: 'Chromosomes pull apart', tag: 'Anaphase', text: 'Each chromosome splits into its two halves. The fibers pull one half to each end of the cell.' },
    { id: 'pinch', name: 'Cell pinches into two', tag: 'Telophase and cytokinesis', text: 'New nuclei form around the two sets of chromosomes. The cell pinches in the middle and becomes two cells.' }
  ];
  const mStepAt = p => M_STEPS[Number.isFinite(p) ? Math.max(0, Math.min(3, Math.floor(Math.max(0, Math.min(0.9999, p)) * 4))) : 0];

  const MAX_MATERIAL = 6, CHROMOSOMES = 4;
  const MATERIALS = [
    { id: 'nutrients', name: 'nutrients', one: 'nutrient', add: 'Add a nutrient' },
    { id: 'proteins', name: 'proteins', one: 'protein', add: 'Make a protein' },
    { id: 'organelles', name: 'organelles', one: 'organelle', add: 'Make an organelle' }
  ];

  const CHECKPOINTS = [
    { id: 'g1', name: 'G1 checkpoint', after: 'g1', next: 's',
      asks: 'Has the cell grown and gathered enough to copy its DNA? Is its DNA undamaged?',
      needs: 'At least 3 nutrients, 3 proteins and 3 organelles, and no DNA damage.',
      why: 'Copying DNA takes a lot of materials. A cell that starts without them cannot finish the copy.' },
    { id: 'g2', name: 'G2 checkpoint', after: 'g2', next: 'm',
      asks: 'Is all the DNA copied? Is the copy free of errors? Does the cell still have what it needs?',
      needs: 'All 4 chromosomes copied, at least 1 nutrient, 1 protein and 1 organelle, and no DNA damage.',
      why: 'A cell that divides with half-copied or damaged DNA would hand a broken set to its new cells.' },
    { id: 'm', name: 'M checkpoint', after: 'm', next: 'g1',
      asks: 'Is every chromosome lined up in the middle and attached to spindle fibers?',
      needs: 'All 4 chromosomes lined up and attached to spindle fibers.',
      why: 'If one chromosome is not attached, it could be left behind, and one new cell would miss a chromosome.' }
  ];
  const CHECKPOINT = Object.fromEntries(CHECKPOINTS.map(c => [c.id, c]));

  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
  const clampInt = (v, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };

  /* A cell's inventory at a checkpoint. Anything missing or out of range is cleaned, so the rules never see NaN or a negative count. */
  function cleanCell(c) {
    c = c && typeof c === 'object' ? c : {};
    return { nutrients: clampInt(c.nutrients, 0, MAX_MATERIAL), proteins: clampInt(c.proteins, 0, MAX_MATERIAL), organelles: clampInt(c.organelles, 0, MAX_MATERIAL),
      chromosomes: clampInt(c.chromosomes, 0, CHROMOSOMES), attached: clampInt(c.attached, 0, CHROMOSOMES), damaged: c.damaged === true };
  }

  /* checkGate: the rule for one checkpoint. Returns each requirement with what the cell has and needs, whether the gate opens, and
     a plain sentence for what is missing. */
  function checkGate(id, cell) {
    const c = cleanCell(cell), cp = CHECKPOINT[id];
    if (!cp) throw new Error('Unknown checkpoint: ' + id);
    const req = [];
    const mat = (m, need) => req.push({ id: m.id, label: 'At least ' + plural(need, m.one, m.name), have: c[m.id], need, ok: c[m.id] >= need, fix: (n) => 'make ' + plural(n, 'more ' + m.one, 'more ' + m.name) });
    if (id === 'g1') { MATERIALS.forEach(m => mat(m, 3)); }
    if (id === 'g2') { req.push({ id: 'chromosomes', label: 'All 4 chromosomes copied', have: c.chromosomes, need: CHROMOSOMES, ok: c.chromosomes >= CHROMOSOMES, fix: (n) => 'copy ' + plural(n, 'more chromosome', 'more chromosomes') }); MATERIALS.forEach(m => mat(m, 1)); }
    if (id === 'm') { req.push({ id: 'attached', label: 'All 4 chromosomes attached to spindle fibers', have: c.attached, need: CHROMOSOMES, ok: c.attached >= CHROMOSOMES, fix: (n) => 'attach ' + plural(n, 'more chromosome', 'more chromosomes') }); }
    if (id !== 'm') req.push({ id: 'dna', label: 'DNA is undamaged', have: c.damaged ? 0 : 1, need: 1, ok: !c.damaged, fix: () => 'repair the DNA damage' });
    const missing = req.filter(r => !r.ok).map(r => r.fix(r.need - r.have));
    const pass = missing.length === 0;
    const message = pass ? 'The ' + cp.name + ' opens. The cell moves on.'
      : 'The ' + cp.name + ' holds the cell. It needs to ' + (missing.length > 1 ? missing.slice(0, -1).join(', ') + ' and ' + missing[missing.length - 1] : missing[0]) + '.';
    return { id, pass, requirements: req, missing, message };
  }

  /* A starting cell for the checkpoint lab. It is never already passing, so a student always meets a hold first. */
  function startCell(id, rng) {
    const r = typeof rng === 'function' ? rng : Math.random, int = (a, b) => a + Math.floor(r() * (b - a + 1));
    let c;
    do {
      if (id === 'g1') c = { nutrients: int(0, 4), proteins: int(0, 4), organelles: int(0, 4), chromosomes: 0, attached: 0, damaged: false };
      else if (id === 'g2') c = { nutrients: int(0, 2), proteins: int(0, 2), organelles: int(0, 2), chromosomes: int(1, 3), attached: 0, damaged: false };
      else c = { nutrients: 2, proteins: 3, organelles: 4, chromosomes: CHROMOSOMES, attached: int(0, 1), damaged: false };
    } while (checkGate(id, c).pass);
    return c;
  }

  /* ---------- seeded randomness for the quiz ---------- */
  function mulberry(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(list, rng) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const PHASE_OPTIONS = ['g1', 's', 'g2', 'm'].map(id => ({ id, text: PHASE[id].name + ': ' + PHASE[id].title }));

  /* makeQuiz: the same 11 questions for a given seed, in the same order, with the options shuffled the same way each time. */
  function makeQuiz(seed) {
    const rng = mulberry(seed), int = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const q = [];
    const mc = (id, prompt, right, wrong, explain, hint, extra) => {
      const opts = shuffle([{ id: 'right', text: right }].concat(wrong.map((t, i) => ({ id: 'w' + i, text: t }))), rng);
      q.push(Object.assign({ id, type: 'mc', prompt, options: opts, answer: 'right', explain, hint }, extra || {}));
    };
    q.push({ id: 'order', type: 'order', prompt: 'Put the four phases of the cell cycle in order. Tap the one that comes first.', options: shuffle(['g1', 's', 'g2', 'm'].map(id => ({ id, text: PHASE[id].name + ': ' + PHASE[id].title })), rng),
      answer: ['g1', 's', 'g2', 'm'], explain: 'The order is G1 (grow and gather), S (copy DNA), G2 (get ready), then M (divide). Then the two new cells start again at G1.', hint: 'A cell has to grow before it copies its DNA, and it has to copy its DNA before it divides.' });
    const pic = (id, phase, p, right, explain, hint, state) => q.push({ id, type: 'picture', prompt: 'Which phase is this cell in?', picture: Object.assign({ phase, p }, state || {}), options: PHASE_OPTIONS.map(o => Object.assign({}, o)), answer: right, explain, hint });
    pic('pic-g1', 'g1', 0.35, 'g1', 'Each chromosome is a single thread and the cell is still growing. That is G1.', 'Look at the chromosomes. Have they been copied yet?');
    pic('pic-s', 's', 0.5, 's', 'Some chromosomes have two joined halves and some do not yet. The cell is copying its DNA. That is S phase.', 'Some chromosomes look different from the others. What is the cell doing to them?');
    pic('pic-g2', 'g2', 0.6, 'g2', 'All four chromosomes have two joined halves and the nucleus is still there. The DNA is copied and the cell is getting ready. That is G2.', 'Every chromosome has two halves. Is the nucleus still there?');
    pic('pic-m', 'm', 0.4, 'm', 'The nucleus is gone and the chromosomes are lined up across the middle with spindle fibers attached. That is M phase (mitosis).', 'The nucleus has broken down. What are the fibers doing?');
    // Scenario: a cell at the G1 checkpoint, short of exactly one material, so there is one clear reason it is held.
    const short = MATERIALS[int(0, 2)], g1 = { nutrients: int(3, 6), proteins: int(3, 6), organelles: int(3, 6), chromosomes: 0, attached: 0, damaged: false };
    g1[short.id] = int(0, 2);
    const g1r = checkGate('g1', g1);
    const g1Cell = 'has ' + plural(g1.nutrients, 'nutrient') + ', ' + plural(g1.proteins, 'protein') + ' and ' + plural(g1.organelles, 'organelle') + ', and its DNA is undamaged';
    mc('cp-g1', 'A cell reaches the G1 checkpoint. It ' + g1Cell + '. What happens?', 'It is held. It needs to ' + g1r.missing[0] + '.',
      ['It passes and starts copying its DNA.', 'It is held until its DNA is copied.', 'It passes because it has some of everything.'],
      'The G1 checkpoint needs at least 3 of each material. This cell has only ' + plural(g1[short.id], short.one, short.name) + ', so it waits and keeps gathering. DNA is copied later, in S phase, after this checkpoint.',
      'Count each material. The G1 checkpoint needs at least 3 of each.', { gate: 'g1' });
    const g2c = int(1, 3), g2 = { nutrients: int(1, 3), proteins: int(1, 3), organelles: int(1, 3), chromosomes: g2c, attached: 0, damaged: false }, g2r = checkGate('g2', g2);
    mc('cp-g2', 'A cell reaches the G2 checkpoint. It has copied ' + g2c + ' of its 4 chromosomes. It has at least 1 of every material. What happens?', 'It is held. It needs to ' + g2r.missing[0] + '.',
      ['It passes because it has the materials.', 'It is held until it makes more proteins.', 'It passes and starts S phase.'],
      'The G2 checkpoint needs all 4 chromosomes copied. Materials alone are not enough. The cell waits until the copy is finished.', 'What does the G2 checkpoint check about the DNA?', { gate: 'g2' });
    mc('cp-m', 'What does the M checkpoint check before the chromosomes are pulled apart?', 'That every chromosome is lined up and attached to spindle fibers.',
      ['That the cell has grown to double its size.', 'That the cell has made enough nutrients.', 'That the nucleus has reformed.'],
      'If a chromosome is not attached, it could be left behind. Then one new cell would be missing a chromosome. So the cell waits until all of them are attached.', 'The fibers pull the chromosomes. What must be true before they pull?');
    mc('why', 'A cell reaches a checkpoint and its DNA is damaged. Why is it good that the cell stops?', 'The cell can repair the damage, or stop dividing, before it passes broken DNA to new cells.',
      ['Stopping makes the damage spread faster.', 'The new cells will fix the damage themselves.', 'Damaged DNA does not matter once the cell has divided.'],
      'Checkpoints give the cell time to fix problems. p53 helps with this. If the damage is too severe, the cell may stop dividing for good or self-destruct. Either way the damaged DNA is not passed on.', 'Think about what the new cells would receive.');
    mc('g0-nerve', 'A mature nerve cell does not divide. Which phase is it in?', 'G0, a resting phase where the cell does its job.',
      ['G1, getting ready to copy its DNA.', 'S, copying its DNA slowly.', 'M, stuck partway through dividing.'],
      'Cells that have left the cycle are in G0. A mature nerve cell stays there for life, doing its job of sending signals.', 'This cell is not preparing to divide at all.');
    mc('g0-back', 'A liver cell is resting in G0 when the body is injured and needs more liver cells. Which is true?', 'The cell can get a signal, return to G1 and start the cycle again.',
      ['G0 cells can never divide again.', 'The cell jumps straight to M and divides.', 'The cell goes back to S and copies its DNA first.'],
      'Many G0 cells can re-enter the cycle at G1 when they get the right signal. Then they must pass the checkpoints like any other cell.', 'Which phase does a resting cell come back into?');
    return q;
  }

  /* checkAnswer: the answer to one question. For "order", a student's list must match exactly. */
  function checkAnswer(question, answer) {
    if (!question) return false;
    if (question.type === 'order') return Array.isArray(answer) && answer.length === question.answer.length && answer.every((v, i) => v === question.answer[i]);
    return answer === question.answer;
  }

  /* ---------- saved work ---------- */
  const QUIZ_IDS = ['order', 'pic-g1', 'pic-s', 'pic-g2', 'pic-m', 'cp-g1', 'cp-g2', 'cp-m', 'why', 'g0-nerve', 'g0-back'];
  const GATE_IDS = CHECKPOINTS.map(c => c.id);
  const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const count = v => Number.isFinite(v) && v > 0 ? Math.min(99, Math.floor(v)) : 0;

  function fresh() { return clean(null); }
  function clean(raw) {
    const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const s = { v: 1, seed: Number.isInteger(r.seed) && r.seed > 0 ? r.seed : 0, viewed: {}, gates: {}, g0: { sent: r.g0 && r.g0.sent === true, back: r.g0 && r.g0.back === true, cells: {} }, quiz: {}, explain: text(r.explain, 900), lastVisitedAt: Number.isFinite(r.lastVisitedAt) && r.lastVisitedAt > 0 ? r.lastVisitedAt : 0 };
    for (const id of PHASE_IDS) if (r.viewed && r.viewed[id] === true) s.viewed[id] = true;
    for (const id of GATE_IDS) { const g = r.gates && r.gates[id] || {}; s.gates[id] = { passed: g.passed === true, held: count(g.held) }; }
    for (const id of ['nerve', 'liver', 'skin']) if (r.g0 && r.g0.cells && r.g0.cells[id] === true) s.g0.cells[id] = true;
    for (const id of QUIZ_IDS) { const a = r.quiz && r.quiz[id]; if (a && typeof a === 'object') s.quiz[id] = { done: a.done === true, tries: count(a.tries), first: a.first === true && a.done === true }; }
    return s;
  }

  const written = v => typeof v === 'string' && v.trim().length > 0;
  /* progress: five parts, each worth the same on the dashboard. */
  function progress(s) {
    const viewed = PHASE_IDS.filter(id => s.viewed[id]).length, gates = GATE_IDS.filter(id => s.gates[id].passed).length;
    const g0 = s.g0.sent && s.g0.back, g0cells = Object.keys(s.g0.cells).length;
    const quizDone = QUIZ_IDS.filter(id => s.quiz[id] && s.quiz[id].done).length, first = QUIZ_IDS.filter(id => s.quiz[id] && s.quiz[id].first).length;
    const parts = { phases: viewed === PHASE_IDS.length, gates: gates === GATE_IDS.length, g0: g0 && g0cells === 3, quiz: quizDone === QUIZ_IDS.length, explained: written(s.explain) };
    const done = Object.values(parts).filter(Boolean).length;
    return { viewed, viewedTotal: PHASE_IDS.length, gates, gatesTotal: GATE_IDS.length, g0, g0cells, quizDone, quizTotal: QUIZ_IDS.length, first, explained: parts.explained, parts, done, total: 5, complete: done === 5 };
  }

  return { PHASES, PHASE, PHASE_IDS, M_STEPS, mStepAt, MATERIALS, MAX_MATERIAL, CHROMOSOMES, CHECKPOINTS, CHECKPOINT, GATE_IDS, QUIZ_IDS, cleanCell, checkGate, startCell, mulberry, shuffle, makeQuiz, checkAnswer, fresh, clean, progress };
}));
