/* Cell Tour: Inside an Animal Cell — content and scoring (no DOM). Original warm-up for the start of OpenSciEd B.3.
   Model notes (also on the page under "What this activity models"):
   - All drawings are simplified illustrations, not micrographs, and not to scale. Real cells have hundreds to
     thousands of mitochondria and millions of ribosomes; the drawings show a few of each so they can be tapped.
   - The scrape phenomenon is a simplified time-lapse: in a healing wound, skin cells near the edge divide and
     move in to close the gap. Real healing also involves blood cells, clotting and inflammation, not drawn here.
   - Stain colors follow common fluorescence conventions (DNA blue, ER green, mitochondria red, microtubules
     yellow). Real stained cells look grainier and vary by cell type and stain.
   - "What if" outcomes are simplified, one-change thought experiments. Real cells have backup systems, and a
     single change rarely causes cancer on its own.
   - Functions are written at the level students need for Unit 3 (cell division, DNA copying, gene expression, p53). */
(function (root) {
  'use strict';

  // The 13 parts in the reference library. unit3 = why it matters later in the unit (null when not a focus).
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

  /* ---------- Step 1: phenomenon (a healing scrape) ---------- */
  // Time-lapse days and what the drawing shows on each (gap width in px of a 600-px-wide field, dividing cells).
  const SCRAPE_DAYS = [
    { day: 0, gap: 220, dividing: 0, note: 'Day 0: a fresh scrape leaves a gap with no skin cells.' },
    { day: 1, gap: 170, dividing: 4, note: 'Day 1: cells at the edges start to divide and move in.' },
    { day: 2, gap: 110, dividing: 7, note: 'Day 2: more dividing cells near the edges; the gap narrows.' },
    { day: 3, gap: 50, dividing: 6, note: 'Day 3: the edges are close together.' },
    { day: 4, gap: 0, dividing: 1, note: 'Day 4: the gap is closed and dividing slows down.' }
  ];
  const NOTICES = [
    { id: 'n1', text: 'The gap gets smaller each day.' },
    { id: 'n2', text: 'Cells near the edge of the cut are dividing.' },
    { id: 'n3', text: 'Cells far from the cut are not dividing much.' },
    { id: 'n4', text: 'Dividing cells show dark, thread-like shapes inside.' },
    { id: 'n5', text: 'Dividing slows down once the gap closes.' },
    { id: 'n6', text: 'The new cells look like the old ones.' }
  ];
  // Wonder cards start a Driving Question Board. Students can also add one question of their own.
  const WONDERS = [
    { id: 'w1', text: 'How do cells know when to start dividing?' },
    { id: 'w2', text: 'How do cells know when to stop dividing?' },
    { id: 'w3', text: 'What are the thread-like shapes inside dividing cells?' },
    { id: 'w4', text: 'Where do new cells get their instructions?' },
    { id: 'w5', text: 'What happens if cells don’t stop dividing?' },
    { id: 'w6', text: 'Which parts of a cell make division happen?' }
  ];

  /* ---------- Step 2 and 7: build a model (drag parts into zones) ---------- */
  const ZONES = [
    { id: 'center', name: 'Center of the cell' },
    { id: 'near', name: 'Next to the nucleus' },
    { id: 'cyto', name: 'Out in the cytoplasm' },
    { id: 'edge', name: 'At the outer edge' },
    { id: 'none', name: 'Not in an animal cell' }
  ];
  // accept: zones that count as right. Golgi and ribosomes also fit in the cytoplasm/next to the nucleus.
  const TOKENS = [
    { id: 'nucleus', name: 'Nucleus', accept: ['center'], why: 'The nucleus sits near the center and holds the DNA.' },
    { id: 'rough-er', name: 'Rough ER', accept: ['near'], why: 'The rough ER wraps around the nucleus, joined to its envelope.' },
    { id: 'golgi', name: 'Golgi apparatus', accept: ['near', 'cyto'], why: 'The Golgi sits near the nucleus and rough ER, out in the cytoplasm.' },
    { id: 'centrosome', name: 'Centrosome', accept: ['near'], why: 'The centrosome sits right beside the nucleus.' },
    { id: 'mitochondrion', name: 'Mitochondria', accept: ['cyto'], why: 'Mitochondria are scattered through the cytoplasm.' },
    { id: 'ribosome', name: 'Ribosomes', accept: ['cyto', 'near'], why: 'Ribosomes float in the cytoplasm or stud the rough ER beside the nucleus.' },
    { id: 'lysosome', name: 'Lysosomes', accept: ['cyto'], why: 'Lysosomes are small spheres in the cytoplasm.' },
    { id: 'membrane', name: 'Cell membrane', accept: ['edge'], why: 'The membrane is the outer boundary of an animal cell.' },
    { id: 'cell-wall', name: 'Cell wall', accept: ['none'], why: 'Plants, fungi and bacteria have cell walls; animal cells do not.' },
    { id: 'chloroplast', name: 'Chloroplast', accept: ['none'], why: 'Chloroplasts are in plants and algae, not animal cells.' },
    { id: 'central-vacuole', name: 'Large central vacuole', accept: ['none'], why: 'A large central vacuole is a plant-cell feature.' }
  ];
  const tokenById = Object.fromEntries(TOKENS.map(t => [t.id, t]));
  const tokenRight = (id, zone) => !!tokenById[id] && tokenById[id].accept.includes(zone);
  const modelScore = model => TOKENS.filter(t => tokenRight(t.id, model[t.id])).length;      // of 11
  const modelPlaced = model => TOKENS.filter(t => ZONES.some(z => z.id === model[t.id])).length;

  /* ---------- Step 3: microscope investigation ---------- */
  const CELLS = [
    { id: 'pancreas', name: 'Pancreas cell', role: 'Makes digestive enzymes (proteins) and ships them out of the cell.' },
    { id: 'muscle', name: 'Muscle cell', role: 'Contracts over and over to move the body.' },
    { id: 'dividing', name: 'Dividing skin cell', role: 'A skin cell from the edge of the healing scrape, caught while dividing.' }
  ];
  const STAINS = [
    { id: 'bright', name: 'No stain', color: null, shows: 'Outlines only. Most parts are hard to tell apart.' },
    { id: 'dna', name: 'DNA stain', color: 'blue', shows: 'Glows where there is DNA.' },
    { id: 'er', name: 'ER stain', color: 'green', shows: 'Glows on the endoplasmic reticulum.' },
    { id: 'mito', name: 'Mitochondria stain', color: 'red', shows: 'Glows on mitochondria.' },
    { id: 'tubule', name: 'Microtubule stain', color: 'yellow', shows: 'Glows on microtubules.' }
  ];
  // How strongly each stain lights up in each cell (0-3), used for drawing and for the observation notes.
  const SIGNAL = {
    pancreas: { dna: 1, er: 3, mito: 1, tubule: 1 },
    muscle: { dna: 1, er: 1, mito: 3, tubule: 1 },
    dividing: { dna: 3, er: 1, mito: 1, tubule: 3 }
  };
  const OBSERVE = {
    pancreas: { dna: 'One round nucleus near the base of the cell.', er: 'Dense, stacked ER fills most of the cell around the nucleus.', mito: 'A few mitochondria.', tubule: 'Ordinary scaffolding fibers.' },
    muscle: { dna: 'Several flat nuclei along the edge of a long cell.', er: 'A thin network of ER.', mito: 'Rows of mitochondria packed between the fibers.', tubule: 'Ordinary scaffolding fibers.' },
    dividing: { dna: 'No round nucleus: thread-like chromosomes are lined up across the middle.', er: 'A thin network of ER.', mito: 'A few mitochondria.', tubule: 'A spindle of fibers runs from two centrosomes to the chromosomes.' }
  };
  // Evidence questions (which cell?) and claims (what does the part do?).
  const EVIDENCE = [
    { id: 'e1', q: 'Which cell has the most ER?', stain: 'er', stains: ['er'], answer: 'pancreas' },
    { id: 'e2', q: 'Which cell is packed with mitochondria?', stain: 'mito', stains: ['mito'], answer: 'muscle' },
    { id: 'e3', q: 'Which cell shows lined-up chromosomes and a spindle?', stain: 'tubule', stains: ['dna', 'tubule'], answer: 'dividing' }
  ];
  const CLAIMS = [
    { id: 'c1', q: 'Pancreas cells make and ship lots of protein, and they are full of rough ER. What does this suggest the rough ER does?', options: ['It helps make and ship proteins.', 'It stores the cell’s DNA.', 'It releases usable energy.'], answer: 0 },
    { id: 'c2', q: 'Muscle cells use a lot of energy to contract, and they are packed with mitochondria. What does this suggest mitochondria do?', options: ['They build the division spindle.', 'They release usable energy (ATP).', 'They control what enters the cell.'], answer: 1 },
    { id: 'c3', q: 'Only the dividing cell has a spindle from two centrosomes. What does this suggest centrosomes do?', options: ['They package proteins for export.', 'They break down old parts.', 'They help pull copied chromosomes apart.'], answer: 2 }
  ];

  /* ---------- Step 4: find each part on the drawing ---------- */
  const FIND = [
    { id: 'f1', prompt: 'Where is the cell’s DNA stored?', answer: 'nucleus' },
    { id: 'f2', prompt: 'Find the membrane network covered in ribosomes, right next to the nucleus.', answer: 'rough-er' },
    { id: 'f3', prompt: 'Find the pair of centrioles that will organize cell division.', answer: 'centrosome' },
    { id: 'f4', prompt: 'Find a part that releases energy for the cell.', answer: 'mitochondrion' },
    { id: 'f5', prompt: 'Find the stack of sacs that packages proteins.', answer: 'golgi' },
    { id: 'f6', prompt: 'Find where signals from other cells are received.', answer: 'membrane' }
  ];

  /* ---------- Step 5: what if one part stops working? ---------- */
  const WHATIF = [
    { id: 'ribosome', label: 'Ribosomes stop working', part: 'ribosome',
      options: ['No new proteins are made.', 'The cell makes extra energy.', 'The DNA disappears from the nucleus.'], answer: 0,
      result: 'No new proteins are made. The cell can no longer replace the proteins it needs for everyday work, including the proteins needed for division.' },
    { id: 'centrosome', label: 'A centrosome isn’t copied before division', part: 'centrosome',
      options: ['Division is perfectly normal.', 'The chromosomes are split unevenly between the new cells.', 'The cell stops making ATP.'], answer: 1,
      result: 'The spindle is lopsided, so the copied chromosomes are split unevenly. One new cell gets too many chromosomes and the other too few.' },
    { id: 'mitochondrion', label: 'Mitochondria stop working', part: 'mitochondrion',
      options: ['ATP runs low and the cell’s work slows down.', 'The cell divides faster.', 'Proteins are shipped faster.'], answer: 0,
      result: 'ATP runs low, so transport and other work slow to a stop. A cell can’t keep this up for long.' },
    { id: 'receptor', label: 'A growth-signal receptor is stuck “on”', part: 'membrane',
      options: ['The cell never divides again.', 'The cell keeps dividing, even without a growth signal.', 'The cell membrane breaks open.'], answer: 1,
      result: 'The receptor tells the cell “divide” all the time, so it keeps dividing with no growth signal. This is one of the steps that can lead to cancer.' }
  ];

  /* ---------- Step 6: follow a protein ---------- */
  const PROTEIN_STEPS = [
    { id: 'p1', text: 'DNA in the nucleus holds the instructions for the protein.', at: 'nucleus' },
    { id: 'p2', text: 'A copy of the instructions (mRNA) leaves the nucleus through a nuclear pore.', at: 'nucleus' },
    { id: 'p3', text: 'A ribosome on the rough ER reads the copy and builds the protein.', at: 'rough-er' },
    { id: 'p4', text: 'A vesicle carries the new protein from the ER to the Golgi.', at: 'vesicle' },
    { id: 'p5', text: 'The Golgi modifies the protein and packs it into a new vesicle.', at: 'golgi' },
    { id: 'p6', text: 'The vesicle joins the cell membrane and places the receptor protein on the surface.', at: 'membrane' }
  ];
  const CORRECT_ORDER = PROTEIN_STEPS.map(s => s.id);
  const START_ORDER = ['p5', 'p3', 'p6', 'p1', 'p4', 'p2'];  // fixed scramble; no step starts in its correct place

  /* ---------- Step 7: looking ahead ---------- */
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

  // Order of the parts tray, shuffled per student (seeded by the Dataset ID, so it is the same after a reload).
  // Plant-only parts are at least three places apart (never side by side, nor one above the other in the
  // two-column phone tray), so the distractors do not stand out as a group.
  const PLANT_ONLY = TOKENS.filter(t => t.accept.includes('none')).map(t => t.id);
  // Order of the answer choices for one question, shuffled per student and per question (seeded by the Dataset ID
  // and the question id, so it is the same after a reload). Never the authored order, so the right answer's
  // position follows no pattern. Answers are saved by value or by original index, never by display position.
  function choiceOrder(seed, key, n) {
    let h = 2166136261;
    for (const ch of String(key)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    let a = ((Number(seed) >>> 0) ^ (h >>> 0)) >>> 0 || 1;
    const rand = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const idx = Array.from({ length: n }, (_, i) => i);
    for (let attempt = 0; attempt < 50; attempt++) {
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      if (n < 2 || idx.some((v, i) => v !== i)) return idx.slice();
    }
    return idx.reverse();
  }
  function trayOrder(seed) {
    let a = (Number(seed) >>> 0) || 1;
    const rand = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let attempt = 0; attempt < 200; attempt++) {
      const ids = TOKENS.map(t => t.id);
      for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      const at = PLANT_ONLY.map(id => ids.indexOf(id)).sort((x, y) => x - y);
      if (at.every((v, i) => !i || v - at[i - 1] > 2)) return ids;
    }
    return ['nucleus', 'cell-wall', 'rough-er', 'golgi', 'chloroplast', 'centrosome', 'mitochondrion', 'central-vacuole', 'ribosome', 'lysosome', 'membrane'].filter(id => tokenById[id]);
  }

  const STEPS = ['phenomenon', 'model', 'investigate', 'explore', 'whatif', 'protein', 'revise'];
  const STEP_NAMES = { phenomenon: 'A healing scrape', model: 'Your first model', investigate: 'Under the microscope', explore: 'Explore and find',
    whatif: 'What if?', protein: 'Follow a protein', revise: 'Revise your model' };
  const optionName = id => byId[id]?.name || tokenById[id]?.name || '';

  const fresh = () => ({ v: 1, step: 'phenomenon', scrapeDay: 0, daysSeen: [0], notices: [], wonders: [], ownQuestion: '',
    initialModel: {}, initialDone: false, confidence: 0,
    seen: {}, evidence: {}, claims: {},
    explored: [], find: {},
    whatif: {},
    order: START_ORDER.slice(), orderChecked: false,
    revisedModel: {}, revisedDone: false, revisionReason: '', answered: {}, ready: {}, reflection: '', signalOn: false, reached: 0, lastVisitedAt: 0 });

  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const pickList = (arr, allowed) => Array.isArray(arr) ? allowed.filter(id => arr.includes(id)) : [];
  const cleanModel = m => { const out = {}; if (isObj(m)) for (const t of TOKENS) if (ZONES.some(z => z.id === m[t.id])) out[t.id] = m[t.id]; return out; };
  // Keep only well-formed saved values; anything unexpected is dropped, never trusted.
  function clean(x) {
    const s = fresh();
    if (!isObj(x) || x.v !== 1) return s;
    if (STEPS.includes(x.step)) s.step = x.step;
    if (Number.isInteger(x.scrapeDay) && x.scrapeDay >= 0 && x.scrapeDay < SCRAPE_DAYS.length) s.scrapeDay = x.scrapeDay;
    s.daysSeen = Array.isArray(x.daysSeen) ? SCRAPE_DAYS.map(d => d.day).filter(d => x.daysSeen.includes(d)) : [0];
    if (!s.daysSeen.includes(0)) s.daysSeen.unshift(0);
    s.notices = pickList(x.notices, NOTICES.map(n => n.id));
    s.wonders = pickList(x.wonders, WONDERS.map(w => w.id));
    s.ownQuestion = typeof x.ownQuestion === 'string' ? x.ownQuestion.slice(0, 160) : '';
    s.initialModel = cleanModel(x.initialModel); s.initialDone = x.initialDone === true && modelPlaced(s.initialModel) === TOKENS.length;
    s.confidence = [1, 2, 3, 4].includes(x.confidence) ? x.confidence : 0;
    if (isObj(x.seen)) for (const c of CELLS) if (Array.isArray(x.seen[c.id])) s.seen[c.id] = pickList(x.seen[c.id], STAINS.map(t => t.id));
    if (isObj(x.evidence)) for (const e of EVIDENCE) if (CELLS.some(c => c.id === x.evidence[e.id])) s.evidence[e.id] = x.evidence[e.id];
    if (isObj(x.claims)) for (const c of CLAIMS) if (Number.isInteger(x.claims[c.id]) && x.claims[c.id] >= 0 && x.claims[c.id] < c.options.length) s.claims[c.id] = x.claims[c.id];
    s.explored = pickList(x.explored, ORGANELLES.map(o => o.id));
    if (isObj(x.find)) for (const f of FIND) if (isObj(x.find[f.id])) s.find[f.id] = { tries: Math.max(0, Math.min(99, Number(x.find[f.id].tries) | 0)), found: x.find[f.id].found === true };
    if (isObj(x.whatif)) for (const w of WHATIF) if (isObj(x.whatif[w.id])) {
      const p = x.whatif[w.id].prediction;
      if (Number.isInteger(p) && p >= 0 && p < w.options.length) s.whatif[w.id] = { prediction: p, ran: x.whatif[w.id].ran === true };
    }
    if (Array.isArray(x.order) && x.order.length === CORRECT_ORDER.length && CORRECT_ORDER.every(id => x.order.includes(id))) s.order = x.order.slice();
    s.orderChecked = x.orderChecked === true && orderCorrect(s.order);
    s.revisedModel = cleanModel(x.revisedModel); s.revisedDone = x.revisedDone === true && modelPlaced(s.revisedModel) === TOKENS.length;
    if (isObj(x.answered)) for (const q of [...WONDERS.map(w => w.id), 'own']) if (['now', 'still'].includes(x.answered[q])) s.answered[q] = x.answered[q];
    if (isObj(x.ready)) for (const r of READY) if (r.options.includes(x.ready[r.id])) s.ready[r.id] = x.ready[r.id];
    s.revisionReason = typeof x.revisionReason === 'string' ? x.revisionReason.slice(0, 600) : '';
    s.reflection = typeof x.reflection === 'string' ? x.reflection.slice(0, 600) : '';
    s.signalOn = x.signalOn === true;
    s.reached = Number.isInteger(x.reached) && x.reached >= 0 && x.reached < STEPS.length ? x.reached : 0;
    s.lastVisitedAt = Number.isFinite(x.lastVisitedAt) ? x.lastVisitedAt : 0;
    return s;
  }

  const findDone = find => FIND.filter(f => find[f.id]?.found).length;
  const orderCorrect = order => Array.isArray(order) && order.length === CORRECT_ORDER.length && order.every((id, i) => id === CORRECT_ORDER[i]);
  const orderPlaced = order => order.filter((id, i) => id === CORRECT_ORDER[i]).length;
  const readyScore = ans => READY.filter(r => ans[r.id] === r.answer).length;
  const evidenceScore = ev => EVIDENCE.filter(e => ev[e.id] === e.answer).length;
  const claimScore = cl => CLAIMS.filter(c => cl[c.id] === c.answer).length;
  const whatifRan = w => WHATIF.filter(x => w[x.id]?.ran).length;
  const whatifRight = w => WHATIF.filter(x => w[x.id]?.ran && w[x.id].prediction === x.answer).length;
  const cellsSeen = seen => CELLS.filter(c => (seen[c.id] || []).some(t => t !== 'bright')).length;
  // A fair comparison needs the same stain on every cell: each evidence question opens once its stain has been seen on all three.
  const stainCompared = (seen, stain) => CELLS.every(c => (seen[c.id] || []).includes(stain));
  const myQuestions = s => [...WONDERS.filter(w => s.wonders.includes(w.id)).map(w => ({ id: w.id, text: w.text })), ...(s.ownQuestion.trim() ? [{ id: 'own', text: s.ownQuestion.trim() }] : [])];

  // Which steps are complete (used by the page, the report and the dashboard).
  function stepsDone(s) {
    const qs = myQuestions(s);
    return {
      phenomenon: s.daysSeen.length === SCRAPE_DAYS.length && s.notices.length >= 2 && qs.length >= 1,
      model: s.initialDone && s.confidence > 0,
      investigate: EVIDENCE.every(e => e.stains.every(st => stainCompared(s.seen, st))) && evidenceScore(s.evidence) === EVIDENCE.length && claimScore(s.claims) === CLAIMS.length,
      explore: UNIT3.every(id => s.explored.includes(id)) && findDone(s.find) === FIND.length,
      whatif: whatifRan(s.whatif) === WHATIF.length,
      protein: s.orderChecked && orderCorrect(s.order),
      revise: s.revisedDone && qs.every(q => s.answered[q.id]) && READY.every(r => s.ready[r.id]) && s.reflection.trim().length >= 10
    };
  }
  // Step locking: a step opens once every step before it is done. The furthest step reached is remembered, so
  // going back to change earlier work never locks the student out of steps they already opened.
  function firstOpen(s) { const d = stepsDone(s), i = STEPS.findIndex(k => !d[k]); return i < 0 ? STEPS.length - 1 : i; }
  const reachedIndex = s => Math.max(Number.isInteger(s.reached) ? s.reached : 0, firstOpen(s));
  const stepUnlocked = (s, k) => STEPS.includes(k) && STEPS.indexOf(k) <= reachedIndex(s);
  // What is still needed to finish a step, in short student-facing phrases. Each item also names the page element
  // (`go`) that a "Show me" button scrolls to, so a student who presses Next early can jump straight to what is missing.
  function stepNeedItems(s, k) {
    const out = [], push = (text, go) => out.push({ text, go }), qs = myQuestions(s);
    if (k === 'phenomenon') {
      if (s.daysSeen.length < SCRAPE_DAYS.length) push(`view all ${SCRAPE_DAYS.length} days (${s.daysSeen.length} of ${SCRAPE_DAYS.length})`, 'ct-day');
      if (s.notices.length < 2) push(`tap at least 2 things you notice (${s.notices.length} of 2)`, 'ct-notices');
      if (!qs.length) push('add at least 1 question', 'ct-wonders');
    } else if (k === 'model') {
      if (!s.initialDone) push(`place all ${TOKENS.length} parts and save your first model (${modelPlaced(s.initialModel)} of ${TOKENS.length} placed)`, 'ct-tray');
      if (!s.confidence) push('choose how sure you feel', 'ct-confidence');
    } else if (k === 'investigate') {
      const missing = STAINS.filter(x => EVIDENCE.some(e => e.stains.includes(x.id)) && !stainCompared(s.seen, x.id)).map(x => x.name);
      if (missing.length) { const names = missing.map(n => n.replace(' stain', '')); push('look at all three cells with the ' + (names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names.at(-1)) + (names.length === 1 ? ' stain' : ' stains'), 'ct-stain-pick'); }
      if (evidenceScore(s.evidence) < EVIDENCE.length) push(`answer the “Which cell?” questions correctly (${evidenceScore(s.evidence)} of ${EVIDENCE.length})`, 'ct-evidence');
      if (claimScore(s.claims) < CLAIMS.length) push(`answer the “What does the evidence tell you?” questions correctly (${claimScore(s.claims)} of ${CLAIMS.length})`, 'ct-claims');
    } else if (k === 'explore') {
      const n = UNIT3.filter(id => s.explored.includes(id)).length;
      if (n < UNIT3.length) push(`open all ${UNIT3.length} ★ Unit 3 parts in Part 1 (${n} of ${UNIT3.length})`, 'ct-part-list');
      if (findDone(s.find) < FIND.length) push(`answer all ${FIND.length} questions in Part 2, Find the parts (${findDone(s.find)} of ${FIND.length})`, 'ct-find-tab');
    } else if (k === 'whatif') {
      if (whatifRan(s.whatif) < WHATIF.length) push(`run all ${WHATIF.length} changes (${whatifRan(s.whatif)} of ${WHATIF.length})`, 'ct-whatif-pick');
    } else if (k === 'protein') {
      if (!(s.orderChecked && orderCorrect(s.order))) push('put the steps in order and select Check my order', 'ct-order');
    } else if (k === 'revise') {
      if (!s.revisedDone) push('check your revised model', 'ct-revised-check');
      if (!qs.every(q => s.answered[q.id])) push('mark each question on your board', 'ct-revisit');
      if (!READY.every(r => s.ready[r.id])) push('answer the Looking ahead questions', 'ct-ready');
      if (s.reflection.trim().length < 10) push('write your answer to the last question', 'ct-reflection');
    }
    return out;
  }
  const stepNeeds = (s, k) => stepNeedItems(s, k).map(x => x.text);
  function progress(s) {
    const done = stepsDone(s), n = STEPS.filter(k => done[k]).length;
    const started = n > 0 || s.notices.length > 0 || s.wonders.length > 0 || modelPlaced(s.initialModel) > 0 || s.daysSeen.length > 1;
    return { done, count: n, total: STEPS.length, started, complete: n === STEPS.length };
  }

  const api = { ORGANELLES, byId, UNIT3, SCRAPE_DAYS, NOTICES, WONDERS, ZONES, TOKENS, PLANT_ONLY, trayOrder, choiceOrder, tokenById, tokenRight, modelScore, modelPlaced,
    CELLS, STAINS, SIGNAL, OBSERVE, EVIDENCE, CLAIMS, FIND, WHATIF, PROTEIN_STEPS, CORRECT_ORDER, START_ORDER, READY, STEPS, STEP_NAMES,
    optionName, fresh, clean, findDone, orderCorrect, orderPlaced, readyScore, evidenceScore, claimScore, whatifRan, whatifRight, cellsSeen, stainCompared,
    myQuestions, stepsDone, firstOpen, reachedIndex, stepUnlocked, stepNeeds, stepNeedItems, progress };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CellTourLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);

