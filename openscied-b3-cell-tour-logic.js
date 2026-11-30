/* Cell Tour: Inside an Animal Cell — content and scoring (no DOM). Original warm-up for the start of OpenSciEd B.3.
   Model notes (also on the page under "What this activity models"):
   - The drawing is a simplified, not-to-scale animal cell. Real cells have hundreds to thousands of mitochondria
     and millions of ribosomes; the drawing shows a few of each so they can be tapped.
   - Functions are written at the level students need for Unit 3 (cell division, DNA copying, gene expression, p53).
   - Organelle sizes, shapes and positions vary between cell types; the "where" text gives the usual arrangement. */
(function (root) {
  'use strict';

  // The 13 parts students meet. unit3 = why it matters later in the unit (null when it is not a focus).
  const ORGANELLES = [
    { id: 'nucleus', name: 'Nucleus', job: 'Holds the cell’s DNA, organized into chromosomes. DNA carries the instructions for making proteins.',
      where: 'Near the middle of the cell, wrapped in a double membrane (the nuclear envelope) with small pores.',
      analogy: 'A library that keeps the master copies of the instructions.',
      unit3: 'Before a cell divides, it copies all of the DNA in the nucleus. Mistakes in that DNA (mutations) can lead to cancer.' },
    { id: 'nucleolus', name: 'Nucleolus', job: 'Makes the parts that ribosomes are built from.',
      where: 'A dense, dark region inside the nucleus.',
      analogy: 'A workshop inside the library that builds the machines that read the instructions.', unit3: null },
    { id: 'ribosome', name: 'Ribosomes', job: 'Build proteins by joining amino acids in the order set by instructions copied from DNA.',
      where: 'Free in the cytoplasm or attached to the rough ER. They are so small they look like dots.',
      analogy: 'A construction crew following a blueprint.',
      unit3: 'Ribosomes build proteins such as p53, which can stop a cell from dividing when its DNA is damaged.' },
    { id: 'rough-er', name: 'Rough endoplasmic reticulum (rough ER)', job: 'A folded membrane network covered in ribosomes. Proteins made here go to membranes or are sent out of the cell.',
      where: 'Joined to the nuclear envelope and wrapped around the nucleus.',
      analogy: 'An assembly line right beside the library.',
      unit3: 'Many receptor and signal proteins that tell a cell when to divide are built on the rough ER.' },
    { id: 'smooth-er', name: 'Smooth endoplasmic reticulum (smooth ER)', job: 'Makes lipids (fats) for membranes and helps break down some toxins.',
      where: 'A network of tubes without ribosomes, usually a little farther from the nucleus than the rough ER.',
      analogy: 'A chemical workshop.', unit3: null },
    { id: 'golgi', name: 'Golgi apparatus', job: 'Sorts, modifies, and packages proteins into vesicles that ship them where they are needed.',
      where: 'A stack of flattened sacs, usually near the nucleus and the rough ER.',
      analogy: 'A post office.',
      unit3: 'The Golgi ships receptor and signal proteins to the cell membrane, where they help control cell growth.' },
    { id: 'vesicle', name: 'Vesicles', job: 'Small membrane bubbles that carry materials around the cell or to the cell membrane.',
      where: 'Throughout the cytoplasm, especially between the Golgi and the cell membrane.',
      analogy: 'Delivery trucks.', unit3: null },
    { id: 'mitochondrion', name: 'Mitochondria', job: 'Release usable energy (ATP) from food molecules through cellular respiration.',
      where: 'Scattered through the cytoplasm. Most cells have many.',
      analogy: 'A power plant.',
      unit3: 'Mitochondria also help start programmed cell death, one way the body removes damaged cells.' },
    { id: 'lysosome', name: 'Lysosomes', job: 'Hold enzymes that break down worn-out cell parts and waste.',
      where: 'Small spheres in the cytoplasm.',
      analogy: 'A recycling center.', unit3: null },
    { id: 'centrosome', name: 'Centrosome (with centrioles)', job: 'Organizes microtubules. Before a cell divides it is copied, and the two centrosomes build the spindle that separates chromosomes.',
      where: 'Right next to the nucleus. In animal cells it holds a pair of centrioles.',
      analogy: 'Anchor posts for the ropes that pull chromosomes apart.',
      unit3: 'In cell division, spindle fibers from the centrosomes pull copied chromosomes apart. Errors here can give a new cell the wrong number of chromosomes.' },
    { id: 'cytoskeleton', name: 'Cytoskeleton', job: 'A network of protein fibers that gives the cell its shape and moves things inside it.',
      where: 'Throughout the cytoplasm.',
      analogy: 'Scaffolding and roads.',
      unit3: 'Microtubules of the cytoskeleton form the spindle that moves chromosomes during cell division.' },
    { id: 'membrane', name: 'Cell membrane', job: 'Controls what enters and leaves the cell. Its receptor proteins receive signals from other cells.',
      where: 'The outer boundary of an animal cell. Animal cells have no cell wall.',
      analogy: 'A security gate with a mailbox.',
      unit3: 'Growth signals from other cells bind to receptors in the membrane and can tell a cell to divide.' },
    { id: 'cytoplasm', name: 'Cytoplasm', job: 'The jelly-like fluid (cytosol) and everything in it, between the cell membrane and the nucleus.',
      where: 'Fills the cell outside the nucleus.',
      analogy: 'The factory floor.', unit3: null }
  ];
  const byId = Object.fromEntries(ORGANELLES.map(o => [o.id, o]));
  const UNIT3 = ORGANELLES.filter(o => o.unit3).map(o => o.id);

  // Step 1: what do you remember from middle school? true = found in animal cells.
  const MEMORY = [
    { id: 'nucleus', label: 'Nucleus', animal: true, note: 'Yes. Animal cells keep their DNA in a nucleus.' },
    { id: 'membrane', label: 'Cell membrane', animal: true, note: 'Yes. It is the outer boundary of an animal cell.' },
    { id: 'mitochondrion', label: 'Mitochondria', animal: true, note: 'Yes. Animal cells release energy in mitochondria.' },
    { id: 'ribosome', label: 'Ribosomes', animal: true, note: 'Yes. Every cell has ribosomes to build proteins.' },
    { id: 'golgi', label: 'Golgi apparatus', animal: true, note: 'Yes. It packages proteins in animal cells.' },
    { id: 'er', label: 'Endoplasmic reticulum', animal: true, note: 'Yes. Animal cells have both rough and smooth ER.' },
    { id: 'centrosome', label: 'Centrosome', animal: true, note: 'Yes. Animal cells use centrosomes with centrioles to divide.' },
    { id: 'cell-wall', label: 'Cell wall', animal: false, note: 'No. Plants, fungi and bacteria have cell walls. Animal cells do not.' },
    { id: 'chloroplast', label: 'Chloroplasts', animal: false, note: 'No. Chloroplasts are in plants and algae, for photosynthesis.' },
    { id: 'central-vacuole', label: 'Large central vacuole', animal: false, note: 'No. Plant cells have one large central vacuole. Animal cells may have small vacuoles.' }
  ];

  // Label the cell (first try in step 1, again in step 6). Each marker sits on one drawn organelle.
  const LABEL_MARKERS = ['nucleus', 'mitochondrion', 'rough-er', 'golgi', 'membrane'];
  const LABEL_OPTIONS = ['nucleus', 'mitochondrion', 'rough-er', 'golgi', 'membrane', 'chloroplast', 'cell-wall', 'lysosome'];
  const OPTION_NAMES = { chloroplast: 'Chloroplast', 'cell-wall': 'Cell wall' };
  const optionName = id => byId[id]?.name || OPTION_NAMES[id] || '';

  // Step 3: match each job with the part that does it.
  const MATCH = [
    { id: 'm1', job: 'Builds proteins from amino acids', answer: 'ribosome' },
    { id: 'm2', job: 'Stores DNA in chromosomes', answer: 'nucleus' },
    { id: 'm3', job: 'Releases usable energy (ATP) from food', answer: 'mitochondrion' },
    { id: 'm4', job: 'Packages proteins and ships them in vesicles', answer: 'golgi' },
    { id: 'm5', job: 'Controls what enters and leaves, and receives signals', answer: 'membrane' },
    { id: 'm6', job: 'Builds the spindle that separates chromosomes', answer: 'centrosome' },
    { id: 'm7', job: 'Breaks down worn-out parts and waste', answer: 'lysosome' },
    { id: 'm8', job: 'Membrane network covered in ribosomes', answer: 'rough-er' }
  ];

  // Step 4: find each part on the drawing.
  const FIND = [
    { id: 'f1', prompt: 'Where is the cell’s DNA stored?', answer: 'nucleus' },
    { id: 'f2', prompt: 'Find the membrane network covered in ribosomes, right next to the nucleus.', answer: 'rough-er' },
    { id: 'f3', prompt: 'Find the pair of centrioles that will organize cell division.', answer: 'centrosome' },
    { id: 'f4', prompt: 'Find a part that releases energy for the cell.', answer: 'mitochondrion' },
    { id: 'f5', prompt: 'Find the stack of sacs that packages proteins.', answer: 'golgi' },
    { id: 'f6', prompt: 'Find where signals from other cells are received.', answer: 'membrane' }
  ];

  // Step 5: follow a receptor protein from DNA to the cell surface. CORRECT_ORDER is the true sequence.
  const PROTEIN_STEPS = [
    { id: 'p1', text: 'DNA in the nucleus holds the instructions for the protein.', at: 'nucleus' },
    { id: 'p2', text: 'A copy of the instructions (mRNA) leaves the nucleus through a nuclear pore.', at: 'nucleus' },
    { id: 'p3', text: 'A ribosome on the rough ER reads the copy and builds the protein.', at: 'rough-er' },
    { id: 'p4', text: 'A vesicle carries the new protein from the ER to the Golgi.', at: 'vesicle' },
    { id: 'p5', text: 'The Golgi modifies the protein and packs it into a new vesicle.', at: 'golgi' },
    { id: 'p6', text: 'The vesicle joins the cell membrane and places the receptor protein on the surface.', at: 'membrane' }
  ];
  const CORRECT_ORDER = PROTEIN_STEPS.map(s => s.id);
  // A fixed, scrambled start so every student sorts the same list (no answer is in its correct place).
  const START_ORDER = ['p5', 'p3', 'p6', 'p1', 'p4', 'p2'];

  // Step 6: ready for Unit 3.
  const READY = [
    { id: 'r1', q: 'Before a cell divides, which part’s contents must be copied completely?', options: ['nucleus', 'golgi', 'lysosome', 'membrane'], answer: 'nucleus',
      why: 'The DNA in the nucleus is copied so each new cell gets a full set of instructions.' },
    { id: 'r2', q: 'Which part organizes the fibers that pull chromosomes apart?', options: ['centrosome', 'ribosome', 'smooth-er', 'nucleolus'], answer: 'centrosome',
      why: 'Centrosomes build the spindle of microtubules that separates the chromosomes.' },
    { id: 'r3', q: 'p53 is a protein that can stop a damaged cell from dividing. Which part builds it?', options: ['ribosome', 'mitochondrion', 'golgi', 'centrosome'], answer: 'ribosome',
      why: 'Every protein, including p53, is built by ribosomes.' },
    { id: 'r4', q: 'A growth signal from another cell arrives. Where is it detected first?', options: ['membrane', 'nucleolus', 'lysosome', 'smooth-er'], answer: 'membrane',
      why: 'Receptor proteins in the cell membrane receive signals from outside the cell.' }
  ];

  const STEPS = ['remember', 'explore', 'match', 'find', 'protein', 'ready'];
  const STEP_NAMES = { remember: 'What do you remember?', explore: 'Explore the cell', match: 'Match the job', find: 'Find it in the cell', protein: 'Follow a protein', ready: 'Ready for Unit 3' };

  const fresh = () => ({ v: 1, step: 'remember', memory: [], memoryChecked: false, firstLabels: {}, firstLabelsDone: false, confidence: 0,
    explored: [], match: {}, find: {}, order: START_ORDER.slice(), orderChecked: false, finalLabels: {}, ready: {}, reflection: '', lastVisitedAt: 0 });

  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  // Keep only well-formed saved values; anything unexpected is dropped, never trusted.
  function clean(x) {
    const s = fresh();
    if (!isObj(x) || x.v !== 1) return s;
    if (STEPS.includes(x.step)) s.step = x.step;
    s.memory = Array.isArray(x.memory) ? MEMORY.map(m => m.id).filter(id => x.memory.includes(id)) : [];
    s.memoryChecked = x.memoryChecked === true;
    for (const k of ['firstLabels', 'finalLabels']) if (isObj(x[k])) for (const m of LABEL_MARKERS) if (LABEL_OPTIONS.includes(x[k][m])) s[k][m] = x[k][m];
    s.firstLabelsDone = x.firstLabelsDone === true;
    s.confidence = [1, 2, 3, 4].includes(x.confidence) ? x.confidence : 0;
    s.explored = Array.isArray(x.explored) ? ORGANELLES.map(o => o.id).filter(id => x.explored.includes(id)) : [];
    if (isObj(x.match)) for (const m of MATCH) if (byId[x.match[m.id]]) s.match[m.id] = x.match[m.id];
    if (isObj(x.find)) for (const f of FIND) if (isObj(x.find[f.id])) {
      const tries = Math.max(0, Math.min(99, Number(x.find[f.id].tries) | 0));
      s.find[f.id] = { tries, found: x.find[f.id].found === true };
    }
    if (Array.isArray(x.order) && x.order.length === CORRECT_ORDER.length && CORRECT_ORDER.every(id => x.order.includes(id))) s.order = x.order.slice();
    s.orderChecked = x.orderChecked === true && orderCorrect(s.order);
    if (isObj(x.ready)) for (const r of READY) if (r.options.includes(x.ready[r.id])) s.ready[r.id] = x.ready[r.id];
    s.reflection = typeof x.reflection === 'string' ? x.reflection.slice(0, 600) : '';
    s.lastVisitedAt = Number.isFinite(x.lastVisitedAt) ? x.lastVisitedAt : 0;
    return s;
  }

  const memoryScore = sel => MEMORY.filter(m => m.animal === sel.includes(m.id)).length; // of 10
  const labelScore = labels => LABEL_MARKERS.filter(m => labels[m] === m).length;       // of 5
  const matchScore = ans => MATCH.filter(m => ans[m.id] === m.answer).length;            // of 8
  const findDone = find => FIND.filter(f => find[f.id]?.found).length;                   // of 6
  const orderCorrect = order => Array.isArray(order) && order.length === CORRECT_ORDER.length && order.every((id, i) => id === CORRECT_ORDER[i]);
  const orderPlaced = order => order.filter((id, i) => id === CORRECT_ORDER[i]).length;   // of 6
  const readyScore = ans => READY.filter(r => ans[r.id] === r.answer).length;            // of 4

  // Which steps are complete (used by the page, the report and the dashboard).
  function stepsDone(s) {
    return {
      remember: s.memoryChecked && s.firstLabelsDone && s.confidence > 0,
      explore: UNIT3.every(id => s.explored.includes(id)),
      match: matchScore(s.match) === MATCH.length,
      find: findDone(s.find) === FIND.length,
      protein: s.orderChecked && orderCorrect(s.order),
      ready: LABEL_MARKERS.every(m => s.finalLabels[m]) && READY.every(r => s.ready[r.id]) && s.reflection.trim().length >= 10
    };
  }
  function progress(s) {
    const done = stepsDone(s), n = STEPS.filter(k => done[k]).length;
    const started = n > 0 || s.memory.length > 0 || s.explored.length > 0 || Object.keys(s.match).length > 0;
    return { done, count: n, total: STEPS.length, started, complete: n === STEPS.length };
  }

  const api = { ORGANELLES, byId, UNIT3, MEMORY, LABEL_MARKERS, LABEL_OPTIONS, optionName, MATCH, FIND, PROTEIN_STEPS, CORRECT_ORDER, START_ORDER,
    READY, STEPS, STEP_NAMES, fresh, clean, memoryScore, labelScore, matchScore, findDone, orderCorrect, orderPlaced, readyScore, stepsDone, progress };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CellTourLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
