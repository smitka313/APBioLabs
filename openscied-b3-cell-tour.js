/* Cell Tour: Inside an Animal Cell. Seven steps in an OpenSciEd-style arc: a phenomenon (a healing scrape) and a
   question board, an initial model, a microscope investigation, explore and find, what-if changes, a protein path,
   and a revised model. One SVG cell, drawn from the geometry below, is shared by Explore, Find and Follow a protein;
   labels, rings, the zoom view and the route read the same geometry, so they point at what is drawn. Other scenes
   live in openscied-b3-cell-tour-scenes.js. All work saves in this browser (aplab:openscied:b3-cell-tour:v1). */
(() => {
  'use strict';
  const L = window.CellTourLogic, api = window.OpenSciEdSaveSession, KEY = 'aplab:openscied:b3-cell-tour:v1';
  const NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById('ct-' + id);
  const say = t => { $('status').textContent = ''; requestAnimationFrame(() => { $('status').textContent = t; }); };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, attrs = {}, text) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };
  const sv = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const name = id => L.optionName(id);

  /* ---------- saved work ---------- */
  // Teacher preview (?preview=teacher, linked from the teacher guide): every step is open, nothing is read from or
  // written to this browser's saved work, and the report is off, so a preview never mixes with a student's work.
  const preview = new URLSearchParams(location.search).get('preview') === 'teacher';
  const open = k => preview || L.stepUnlocked(s, k);
  let s = L.fresh(), session = null, recovery = false;
  if (!preview) try {
    session = api.open(localStorage, 'b3-cell-tour', [KEY], undefined, { routeMetadata: ['step', 'lastVisitedAt'] });
    const raw = session.read(KEY);
    if (raw !== null) s = L.clean(JSON.parse(raw));
  } catch (_) { recovery = true; }
  const student = api?.reportIdentity?.(session, [KEY], () => window.Lab?.identity?.get?.() ?? null) ?? (() => null);
  const savable = () => !recovery && !!session?.check(KEY).ok;
  function save() {
    s.lastVisitedAt = Date.now();
    s.reached = L.reachedIndex(s); // remember the furthest step opened
    const p = L.progress(s);
    const out = { ...s, doneSteps: L.STEPS.filter(k => p.done[k]) }; // read by the dashboard
    const r = !preview && !recovery && session?.write(KEY, JSON.stringify(out));
    $('save').textContent = preview ? 'Teacher preview: nothing is saved, and reports are off.'
      : r?.ok ? 'Progress stays in this browser unless you choose to download a report.'
      : 'This tab can’t save over work on this device. Use Preview report to keep a copy.';
    if (r?.ok) student();
    renderSteps();
    return !!r?.ok;
  }

  /* ---------- cell geometry (viewBox 800 × 520) ---------- */
  const C = { cx: 400, cy: 260, rx: 368, ry: 238 };              // cell membrane
  const N = { cx: 350, cy: 250, r: 98 };                         // nucleus
  const onMembrane = deg => { const a = deg * Math.PI / 180; return { x: C.cx + C.rx * Math.cos(a), y: C.cy + C.ry * Math.sin(a) }; };
  const MITO = [{ x: 168, y: 170, rot: 24 }, { x: 612, y: 140, rot: -16 }, { x: 548, y: 428, rot: 12 }, { x: 196, y: 398, rot: -30 }];
  const LYSO = [{ x: 282, y: 108, r: 13 }, { x: 676, y: 380, r: 12 }, { x: 128, y: 284, r: 11 }];
  const GOLGI = { x: 608, y: 270 };
  const VES = [{ x: 664, y: 214, r: 9 }, { x: 690, y: 262, r: 8 }, { x: 676, y: 318, r: 9 }, { x: 560, y: 220, r: 7 }, { x: 556, y: 326, r: 7 }];
  const CENTRO = { x: 470, y: 384 };
  const FREE_RIBO = [[250, 160], [262, 172], [244, 182], [520, 120], [532, 130], [512, 136], [430, 440], [442, 452], [418, 456], [300, 452], [700, 200], [92, 230]];
  const RECEPTORS = [-150, -100, -60, -20, 30, 75, 120, 165].map(onMembrane);
  // A point on the curved microtubule from the centrosome toward (x, y), at fraction t along it.
  function fiberPoint(x, y, t) {
    const tx = CENTRO.x + (x - CENTRO.x) * .82, ty = CENTRO.y + (y - CENTRO.y) * .82, mx = (CENTRO.x + tx) / 2 + 18, my = (CENTRO.y + ty) / 2 - 14, u = 1 - t;
    return { x: u * u * CENTRO.x + 2 * u * t * mx + t * t * tx, y: u * u * CENTRO.y + 2 * u * t * my + t * t * ty };
  }
  // Each part: where its ring sits (for highlight, zoom and find feedback) and its anchor point for labels.
  const SHAPE = {
    nucleus: { x: N.cx - 30, y: N.cy + 40, ring: { x: N.cx, y: N.cy, rx: N.r + 6, ry: N.r + 6 } },
    nucleolus: { x: N.cx + 22, y: N.cy - 16, ring: { x: N.cx + 22, y: N.cy - 16, rx: 32, ry: 32 } },
    ribosome: { x: 256, y: 172, ring: { x: 254, y: 172, rx: 30, ry: 30 } },
    'rough-er': { x: N.cx + 128, y: N.cy - 40, ring: { x: N.cx + 112, y: N.cy - 10, rx: 62, ry: 120 } },
    'smooth-er': { x: 300, y: 418, ring: { x: 300, y: 412, rx: 74, ry: 40 } },
    golgi: { x: GOLGI.x, y: GOLGI.y, ring: { x: GOLGI.x, y: GOLGI.y, rx: 42, ry: 62 } },
    vesicle: { x: 690, y: 262, ring: { x: 668, y: 266, rx: 42, ry: 70 } },
    mitochondrion: { x: MITO[1].x, y: MITO[1].y, ring: { x: MITO[1].x, y: MITO[1].y, rx: 50, ry: 34 } },
    lysosome: { x: LYSO[1].x, y: LYSO[1].y, ring: { x: LYSO[1].x, y: LYSO[1].y, rx: 26, ry: 26 } },
    centrosome: { x: CENTRO.x, y: CENTRO.y, ring: { x: CENTRO.x, y: CENTRO.y, rx: 30, ry: 30 } },
    // The cytoskeleton's ring is the aster of microtubules around the centrosome; the label anchor sits on one fiber.
    cytoskeleton: { ...fiberPoint(90, 470, .55), ring: { x: CENTRO.x - 40, y: CENTRO.y + 10, rx: 110, ry: 70 } },
    membrane: { ...onMembrane(-118), ring: { ...onMembrane(-118), rx: 40, ry: 26 } },
    // The cytoplasm close-up frames open cytosol with free ribosomes, a mitochondrion and fibers: the fluid and what floats in it.
    cytoplasm: { x: 206, y: 214, ring: { x: 196, y: 196, rx: 70, ry: 52 } }
  };

  const svg = $('cell');
  function drawCell() {
    const defs = sv('defs');
    defs.innerHTML = `
      <radialGradient id="ct-cyto" cx=".42" cy=".36" r=".78"><stop offset="0" stop-color="#fff6e6"/><stop offset=".7" stop-color="#f4dcbd"/><stop offset="1" stop-color="#e4bf95"/></radialGradient>
      <radialGradient id="ct-nuc" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#e2d6f4"/><stop offset=".75" stop-color="#b39ddc"/><stop offset="1" stop-color="#8c72c0"/></radialGradient>
      <radialGradient id="ct-mito" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#f6b08d"/><stop offset="1" stop-color="#cf6a43"/></radialGradient>
      <radialGradient id="ct-lyso" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fbe58f"/><stop offset="1" stop-color="#c8a43a"/></radialGradient>
      <radialGradient id="ct-ves" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d4f1ec"/><stop offset="1" stop-color="#7cc0b3"/></radialGradient>`;
    svg.append(defs);
    const layer = id => { const g = sv('g', { id: 'ct-layer-' + id }); svg.append(g); return g; };
    const parts = layer('parts');
    const part = id => {
      const g = sv('g', { class: 'ct-part', 'data-id': id, id: 'ct-g-' + id, 'aria-label': name(id) });
      parts.append(g); return g;
    };
    // Cytoplasm (bottom layer; tapping empty space selects it).
    const cyto = part('cytoplasm');
    cyto.append(sv('ellipse', { cx: C.cx, cy: C.cy, rx: C.rx - 6, ry: C.ry - 6, fill: 'url(#ct-cyto)', class: 'ct-hit-fill' }));
    // Cytosol texture: the cytoplasm is crowded with dissolved proteins and small molecules (faint specks).
    for (let i = 0, a = 7; i < 700; i++) {
      a = (a * 16807) % 2147483647; const u = a / 2147483647; a = (a * 16807) % 2147483647; const v = a / 2147483647;
      const t = u * Math.PI * 2, d = Math.sqrt(v) * .93;
      cyto.append(sv('circle', { cx: (C.cx + Math.cos(t) * d * (C.rx - 10)).toFixed(1), cy: (C.cy + Math.sin(t) * d * (C.ry - 10)).toFixed(1), r: i % 3 ? .8 : 1.3, fill: '#b48a62', opacity: .3 }));
    }
    // Cytoskeleton: microtubules radiating from the centrosome.
    const sk = part('cytoskeleton');
    [[90, 470], [250, 500], [700, 460], [760, 300], [140, 120], [640, 60], [300, 40], [80, 360]].forEach(([x, y]) => {
      const tx = CENTRO.x + (x - CENTRO.x) * .82, ty = CENTRO.y + (y - CENTRO.y) * .82;
      const d = `M${CENTRO.x} ${CENTRO.y}Q${(CENTRO.x + tx) / 2 + 18} ${(CENTRO.y + ty) / 2 - 14} ${tx} ${ty}`;
      sk.append(sv('path', { d, fill: 'none', stroke: '#a8794f', 'stroke-width': 2.2, opacity: .8, 'stroke-linecap': 'round' }));
      sk.append(sv('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 16, class: 'ct-hit-stroke' }));
    });
    // Smooth ER: branching tubes without ribosomes.
    const ser = part('smooth-er');
    ['M236 404q24-24 50-4t52 2 44-14', 'M244 430q30-14 60 2t58-6', 'M262 386q-10 18 6 30m70-22q8 20-6 36'].forEach(d => {
      ser.append(sv('path', { d, fill: 'none', stroke: '#4d9a83', 'stroke-width': 9, 'stroke-linecap': 'round', opacity: .9 }));
      ser.append(sv('path', { d, fill: 'none', stroke: '#bde7d6', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    });
    ser.append(sv('ellipse', { cx: 300, cy: 412, rx: 74, ry: 38, fill: 'transparent', class: 'ct-hit-fill' }));
    // Rough ER: membrane sheets wrapped around the right side of the nucleus, studded with ribosomes.
    const rer = part('rough-er');
    for (let i = 0; i < 4; i++) {
      const r = N.r + 16 + i * 14, a0 = -62 + i * 4, a1 = 58 - i * 4;
      const p = a => ({ x: N.cx + r * Math.cos(a * Math.PI / 180), y: N.cy + r * Math.sin(a * Math.PI / 180) });
      const A = p(a0), B = p(a1);
      const d = `M${A.x.toFixed(1)} ${A.y.toFixed(1)}A${r} ${r} 0 0 1 ${B.x.toFixed(1)} ${B.y.toFixed(1)}`;
      rer.append(sv('path', { d, fill: 'none', stroke: '#3f8a9c', 'stroke-width': 8, 'stroke-linecap': 'round' }));
      rer.append(sv('path', { d, fill: 'none', stroke: '#b8e2ea', 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
      for (let a = a0 + 4; a < a1; a += 9) { const q = p(a), o = (i % 2 ? 1 : -1) * 5.5; rer.append(sv('circle', { cx: (q.x + o * Math.cos(a * Math.PI / 180)).toFixed(1), cy: (q.y + o * Math.sin(a * Math.PI / 180)).toFixed(1), r: 2.4, fill: '#283a6b' })); }
    }
    rer.append(sv('ellipse', { cx: N.cx + 112, cy: N.cy - 10, rx: 52, ry: 112, fill: 'transparent', class: 'ct-hit-fill' }));
    // Nucleus: double envelope with pores, chromatin, and the nucleolus (its own part).
    const nuc = part('nucleus');
    nuc.append(sv('circle', { cx: N.cx, cy: N.cy, r: N.r, fill: 'url(#ct-nuc)', stroke: '#4c3784', 'stroke-width': 4 }));
    nuc.append(sv('circle', { cx: N.cx, cy: N.cy, r: N.r - 6, fill: 'none', stroke: '#6d55a8', 'stroke-width': 1.5 }));
    for (let a = 0; a < 360; a += 30) { const t = a * Math.PI / 180; nuc.append(sv('circle', { cx: N.cx + (N.r - 3) * Math.cos(t), cy: N.cy + (N.r - 3) * Math.sin(t), r: 3.5, fill: '#efe7fb' })); }
    ['M300 220q12-16 26-2t26-6', 'M296 268q18 10 30-4t24 8', 'M332 300q10-14 24-4', 'M384 290q12 8 22-6', 'M312 190q8 12 22 6'].forEach(d =>
      nuc.append(sv('path', { d, fill: 'none', stroke: '#5d4699', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .8 })));
    const nucleolus = part('nucleolus');
    nucleolus.append(sv('circle', { cx: N.cx + 22, cy: N.cy - 16, r: 24, fill: '#4a3480', stroke: '#2e1f58', 'stroke-width': 2 }));
    nucleolus.append(sv('circle', { cx: N.cx + 16, cy: N.cy - 22, r: 7, fill: '#7b64b6', opacity: .7 }));
    // Golgi: curved stacked sacs with budding vesicles.
    const golgi = part('golgi');
    for (let i = 0; i < 5; i++) {
      const x = GOLGI.x - 22 + i * 10, h = 50 - Math.abs(i - 2) * 6;
      golgi.append(sv('path', { d: `M${x} ${GOLGI.y - h}q22 ${h} 0 ${h * 2}`, fill: 'none', stroke: '#c0556f', 'stroke-width': 7, 'stroke-linecap': 'round' }));
      golgi.append(sv('path', { d: `M${x} ${GOLGI.y - h}q22 ${h} 0 ${h * 2}`, fill: 'none', stroke: '#f4c2cd', 'stroke-width': 2, 'stroke-linecap': 'round' }));
    }
    golgi.append(sv('ellipse', { cx: GOLGI.x, cy: GOLGI.y, rx: 36, ry: 58, fill: 'transparent', class: 'ct-hit-fill' }));
    // Vesicles.
    const ves = part('vesicle');
    VES.forEach(v => ves.append(sv('circle', { cx: v.x, cy: v.y, r: v.r, fill: 'url(#ct-ves)', stroke: '#3d8072', 'stroke-width': 1.6 })));
    ves.append(sv('ellipse', { cx: 668, cy: 266, rx: 34, ry: 66, fill: 'transparent', class: 'ct-hit-fill' }));
    // Mitochondria: outer membrane with folded cristae.
    const mito = part('mitochondrion');
    MITO.forEach(m => {
      const g = sv('g', { transform: `translate(${m.x} ${m.y}) rotate(${m.rot})` });
      g.append(sv('ellipse', { cx: 0, cy: 0, rx: 40, ry: 19, fill: 'url(#ct-mito)', stroke: '#8a3518', 'stroke-width': 2.5 }));
      g.append(sv('path', { d: 'M-30 0q4-12 8 0t8 0 8 0 8 0 8 0 8 0 8 0', fill: 'none', stroke: '#8a3518', 'stroke-width': 2 }));
      g.append(sv('ellipse', { cx: 0, cy: 0, rx: 44, ry: 24, fill: 'transparent', class: 'ct-hit-fill' }));
      mito.append(g);
    });
    // Lysosomes.
    const lyso = part('lysosome');
    LYSO.forEach(l => {
      lyso.append(sv('circle', { cx: l.x, cy: l.y, r: l.r, fill: 'url(#ct-lyso)', stroke: '#86681a', 'stroke-width': 1.8 }));
      for (let i = 0; i < 4; i++) lyso.append(sv('circle', { cx: l.x - 4 + (i % 2) * 7, cy: l.y - 3 + (i > 1 ? 6 : 0), r: 1.6, fill: '#86681a' }));
      lyso.append(sv('circle', { cx: l.x, cy: l.y, r: 30, fill: 'transparent', class: 'ct-hit-fill' }));
    });
    // Centrosome: two centrioles at right angles.
    const cen = part('centrosome');
    cen.append(sv('circle', { cx: CENTRO.x, cy: CENTRO.y, r: 20, fill: '#efdcc2', opacity: .8 }));
    cen.append(sv('rect', { x: CENTRO.x - 15, y: CENTRO.y - 6, width: 22, height: 10, rx: 3, fill: '#55606f', stroke: '#2c333d', 'stroke-width': 1.5 }));
    cen.append(sv('rect', { x: CENTRO.x + 2, y: CENTRO.y - 14, width: 10, height: 22, rx: 3, fill: '#6b7686', stroke: '#2c333d', 'stroke-width': 1.5 }));
    cen.append(sv('circle', { cx: CENTRO.x, cy: CENTRO.y, r: 32, fill: 'transparent', class: 'ct-hit-fill' }));
    // Free ribosomes (tiny dots) with one cluster carrying the tap area.
    const rib = part('ribosome');
    FREE_RIBO.forEach(([x, y]) => rib.append(sv('circle', { cx: x, cy: y, r: 3.2, fill: '#283a6b' })));
    rib.append(sv('circle', { cx: 254, cy: 172, r: 32, fill: 'transparent', class: 'ct-hit-fill' }));
    // Cell membrane: a phospholipid bilayer drawn as two lines, with receptor proteins.
    const mem = part('membrane');
    mem.append(sv('ellipse', { cx: C.cx, cy: C.cy, rx: C.rx, ry: C.ry, fill: 'none', stroke: '#9a6235', 'stroke-width': 9 }));
    mem.append(sv('ellipse', { cx: C.cx, cy: C.cy, rx: C.rx, ry: C.ry, fill: 'none', stroke: '#f2d2a9', 'stroke-width': 2.5 }));
    RECEPTORS.forEach(p => {
      const ang = Math.atan2((p.y - C.cy) / C.ry, (p.x - C.cx) / C.rx) * 180 / Math.PI + 90;
      mem.append(sv('path', { d: 'M0 6v-12m0 0l-6-7m6 7l6-7', transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${ang.toFixed(1)})`, fill: 'none', stroke: '#2f6f5e', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    });
    mem.append(sv('ellipse', { cx: C.cx, cy: C.cy, rx: C.rx, ry: C.ry, fill: 'none', stroke: 'transparent', 'stroke-width': 26, class: 'ct-hit-stroke' }));
    // Overlay layers drawn on top: highlight ring, labels, markers and the protein route.
    layer('route'); layer('ring'); layer('markers'); layer('label');
  }

  /* ---------- shared stage: modes ---------- */
  let mode = 'explore', selected = null, findIndex = 0;
  const stage = $('stage');
  const partEls = () => [...svg.querySelectorAll('.ct-part')];
  function placeStage(step) {
    const slot = document.querySelector(`#${step} .ct-stage-slot`);
    if (!slot) { stage.hidden = true; return; }
    stage.hidden = false;
    if (stage.parentElement !== slot) slot.append(stage);
    mode = step === 'explore' ? exploreSub : slot.dataset.stageMode;   // Explore holds both explore and find
    const interactive = mode === 'explore' || mode === 'find';
    // Interactive: the drawing is a group of buttons. Otherwise it is a single image with no controls inside.
    svg.setAttribute('role', interactive ? 'group' : 'img');
    partEls().forEach(g => {
      if (interactive) { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.removeAttribute('aria-hidden'); }
      else { g.removeAttribute('tabindex'); g.removeAttribute('role'); g.setAttribute('aria-hidden', 'true'); }
    });
    stage.classList.toggle('is-interactive', interactive);
    drawOverlays();
  }
  const clear = id => document.getElementById('ct-layer-' + id).replaceChildren();
  function ringFor(id, cls) {
    const r = SHAPE[id].ring;
    return sv('ellipse', { cx: r.x, cy: r.y, rx: r.rx, ry: r.ry, class: 'ct-ring ' + (cls || ''), fill: 'none' });
  }
  // A label box with a leader line from the label to the part's anchor point (with a dot on the anchor).
  function labelFor(id, text) {
    const a = SHAPE[id], g = sv('g', { class: 'ct-label' });
    const dx = a.x - C.cx, dy = a.y - C.cy, len = Math.hypot(dx, dy) || 1;
    let lx = a.x + dx / len * 90, ly = a.y + dy / len * 70;
    lx = Math.max(90, Math.min(710, lx)); ly = Math.max(26, Math.min(496, ly));
    g.append(sv('line', { x1: a.x, y1: a.y, x2: lx, y2: ly, class: 'ct-leader' }));
    g.append(sv('circle', { cx: a.x, cy: a.y, r: 4.5, class: 'ct-anchor' }));
    const t = sv('text', { x: lx, y: ly + 8, 'text-anchor': 'middle', class: 'ct-label-text' }); t.textContent = text;
    g.append(t); document.getElementById('ct-layer-label').append(g);
    const b = t.getBBox(), pad = 7;
    const bg = sv('rect', { x: b.x - pad, y: b.y - pad / 2 - 1, width: b.width + pad * 2, height: b.height + pad + 2, rx: 7, class: 'ct-label-box' });
    g.insertBefore(bg, t);
  }
  function drawOverlays() {
    ['ring', 'markers', 'label', 'route'].forEach(clear);
    partEls().forEach(g => g.classList.remove('is-selected', 'is-found'));
    let text = '';
    if (mode === 'explore') {
      if (selected) { document.getElementById('ct-layer-ring').append(ringFor(selected)); labelFor(selected, short(selected)); document.getElementById('ct-g-' + selected).classList.add('is-selected'); }
      text = (selected ? 'Selected: ' + name(selected) + '. ' : 'No part selected. ') + exploredText();
    } else if (mode === 'find') {
      L.FIND.forEach(f => { if (s.find[f.id]?.found) document.getElementById('ct-g-' + f.answer).classList.add('is-found'); });
      const f = L.FIND[findIndex];
      if (f && s.find[f.id]?.found) { document.getElementById('ct-layer-ring').append(ringFor(f.answer, 'is-good')); labelFor(f.answer, '✓ ' + short(f.answer)); }
      text = f ? 'Prompt: ' + f.prompt : 'All parts found.';
    } else if (mode === 'protein') {
      drawRoute();
      text = s.orderChecked ? 'The route of a receptor protein is drawn with six numbered stops: nucleus, nuclear pore, rough ER, vesicle, Golgi, and cell membrane.' : 'Put the steps in order to see the protein’s route on the cell.';
    }
    $('cell-text').textContent = text;
    $('cell-desc').textContent = text;
  }
  const short = id => ({ 'rough-er': 'Rough ER', 'smooth-er': 'Smooth ER', centrosome: 'Centrosome', golgi: 'Golgi apparatus' })[id] || name(id);
  const exploredText = () => `${L.UNIT3.filter(id => s.explored.includes(id)).length} of ${L.UNIT3.length} Unit 3 parts opened.`;

  /* ---------- explore ---------- */
  function select(id) {
    if (!L.byId[id]) return;
    selected = id;
    if (!s.explored.includes(id)) { s.explored.push(id); save(); }
    const o = L.byId[id];
    $('info-empty').hidden = true; $('info-body').hidden = false;
    $('info-name').textContent = o.name;
    $('info-tag').hidden = !o.unit3;
    $('info-job').textContent = o.job; $('info-where').textContent = o.where; $('info-analogy').textContent = o.analogy;
    $('info-unit3').hidden = !o.unit3; $('info-unit3').textContent = o.unit3 ? 'Unit 3 link: ' + o.unit3 : '';
    // Zoom: the same drawing, magnified around this part.
    const r = SHAPE[id].ring, w = Math.max(r.rx, r.ry * 1.45) * 2.3, h = w / 1.45;
    const z = $('zoom'); z.setAttribute('viewBox', `${(r.x - w / 2).toFixed(1)} ${(r.y - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
    z.replaceChildren(sv('use', { href: '#ct-layer-parts' }));
    renderPartList(); renderPartsProgress(); drawOverlays();
    say(o.name + '. ' + o.job + ' ' + exploredText());
  }
  function renderPartList() {
    const host = $('part-list'); host.replaceChildren();
    L.ORGANELLES.forEach(o => {
      const b = el('button', { type: 'button', class: 'ct-part-btn', 'data-id': o.id, 'aria-pressed': String(selected === o.id) });
      b.append(el('span', { class: 'ct-part-name' }, short(o.id)));
      if (o.unit3) b.append(el('span', { class: 'ct-star', 'aria-label': 'Unit 3' }, '★'));
      if (s.explored.includes(o.id)) b.append(el('span', { class: 'ct-seen', 'aria-label': 'opened' }, '✓'));
      b.addEventListener('click', () => select(o.id));
      host.append(b);
    });
  }

  /* ---------- find ---------- */
  function renderFind() {
    const done = L.findDone(s.find);
    const f = L.FIND[Math.min(findIndex, L.FIND.length - 1)];
    $('find-count').textContent = done === L.FIND.length ? `✓ All ${L.FIND.length} questions answered. Part 2 is done.` : `Question ${Math.min(findIndex + 1, L.FIND.length)} of ${L.FIND.length} · ${done} answered`;
    $('find-prompt').textContent = f.prompt;
    const found = s.find[f.id]?.found;
    $('find-next').hidden = !found || findIndex >= L.FIND.length - 1;
    if (!found) $('find-result').textContent = '';
    else $('find-result').textContent = '✓ Yes: ' + name(f.answer) + '. ' + L.byId[f.answer].where;
    $('find-result').className = 'ct-feedback' + (found ? ' is-good' : '');
    renderPartsProgress(); drawOverlays();
  }
  function tryFind(id) {
    const f = L.FIND[findIndex]; if (!f || s.find[f.id]?.found) return;
    const rec = s.find[f.id] || { tries: 0, found: false };
    rec.tries += 1;
    if (id === f.answer) {
      rec.found = true; s.find[f.id] = rec; save();
      say('Correct. ' + name(f.answer) + '. ' + (L.findDone(s.find) === L.FIND.length ? 'All six questions answered. Part 2 is done.' : 'Choose Next question.'));
    } else {
      s.find[f.id] = rec; save();
      $('find-result').textContent = '✗ That is the ' + short(id) + '. ' + hintFor(f.answer);
      $('find-result').className = 'ct-feedback is-bad';
      say('Not quite. That is the ' + short(id) + '. ' + hintFor(f.answer));
      return drawOverlays();
    }
    renderFind();
    if (!$('find-next').hidden) $('find-next').focus({ preventScroll: true });
  }
  const hintFor = id => 'Hint: ' + L.byId[id].where;

  /* ---------- tap / keyboard on the drawing ---------- */
  function partFromEvent(e) { const g = e.target.closest?.('.ct-part'); return g ? g.dataset.id : null; }
  svg.addEventListener('click', e => {
    const id = partFromEvent(e); if (!id) return;
    if (mode === 'explore') select(id); else if (mode === 'find') tryFind(id);
  });
  svg.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const id = partFromEvent(e); if (!id) return;
    e.preventDefault();
    if (mode === 'explore') select(id); else if (mode === 'find') tryFind(id);
  });
  // Keyboard focus: draw a ring around the focused part (CSS outlines on SVG groups are not reliable everywhere).
  svg.addEventListener('focusin', e => {
    const id = partFromEvent(e); if (!id || (mode !== 'explore' && mode !== 'find')) return;
    drawOverlays(); document.getElementById('ct-layer-ring').append(ringFor(id, 'is-focus'));
    $('cell-text').textContent = 'Focused: ' + name(id) + '. Press Enter to ' + (mode === 'find' ? 'choose it.' : 'open it.');
  });
  svg.addEventListener('focusout', () => { if (mode === 'explore' || mode === 'find') drawOverlays(); });
  $('find-next').addEventListener('click', () => { findIndex = Math.min(findIndex + 1, L.FIND.length - 1); renderFind(); $('find-prompt').focus?.(); say('Question ' + (findIndex + 1) + ': ' + L.FIND[findIndex].prompt); });


  /* ---------- explore / find sub-modes (one step) ---------- */
  // Both parts are required. Each tab shows its progress, and finishing Part 1 offers a large button to Part 2.
  let exploreSub = 'explore';
  function renderPartsProgress() {
    const n = L.UNIT3.filter(id => s.explored.includes(id)).length, f = L.findDone(s.find);
    const e1 = n === L.UNIT3.length, e2 = f === L.FIND.length;
    $('tab-explore-p').textContent = (e1 ? '✓ ' : '') + `${n} of ${L.UNIT3.length} ★ parts opened`;
    $('tab-find-p').textContent = (e2 ? '✓ ' : '') + `${f} of ${L.FIND.length} answered` + (e2 ? '' : ' · required');
    document.querySelector('#ct-explore-mode [data-sub=explore]').classList.toggle('is-done', e1);
    document.querySelector('#ct-explore-mode [data-sub=find]').classList.toggle('is-done', e2);
    $('go-find').hidden = !(exploreSub === 'explore' && e1 && !e2);
  }
  function setSub(sub, announce) {
    exploreSub = sub;
    document.querySelectorAll('#ct-explore-mode [data-sub]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.sub === sub)));
    $('find-box').hidden = sub !== 'find';
    placeStage('explore');
    if (sub === 'find') { const next = L.FIND.findIndex(f => !s.find[f.id]?.found); findIndex = next < 0 ? L.FIND.length - 1 : next; renderFind(); if (announce) say('Part 2, Find the parts. Question ' + (findIndex + 1) + ': ' + L.FIND[findIndex].prompt); }
    else if (announce) say('Part 1, Explore the parts. Tap any part of the cell or pick it from the list.');
    renderPartsProgress();
  }
  document.querySelectorAll('#ct-explore-mode [data-sub]').forEach(b => b.addEventListener('click', () => setSub(b.dataset.sub, true)));
  $('go-find-btn').addEventListener('click', () => { setSub('find', true); $('find-box').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('find-prompt').focus({ preventScroll: true }); });

  /* ---------- 1. phenomenon ---------- */
  const SC = window.CellTourScenes;
  let playTimer = 0;
  function renderScrape() {
    const d = s.scrapeDay, day = L.SCRAPE_DAYS[d];
    SC.scrape($('scrape'), d);
    $('day').value = String(d); $('day-out').textContent = String(day.day);
    $('scrape-text').textContent = day.note + ` ${day.dividing} cell${day.dividing === 1 ? ' is' : 's are'} dividing in view.`;
    $('day-prev').disabled = d === 0; $('day-next').disabled = d === L.SCRAPE_DAYS.length - 1;
    const seen = s.daysSeen.length, all = L.SCRAPE_DAYS.length;
    $('days-seen').textContent = seen < all ? `Days viewed: ${seen} of ${all}. Look at every day.` : 'You have viewed every day.';
  }
  function setDay(d) {
    d = Math.max(0, Math.min(L.SCRAPE_DAYS.length - 1, d));
    s.scrapeDay = d; if (!s.daysSeen.includes(d)) s.daysSeen = [...s.daysSeen, d].sort((a, b) => a - b);
    save(); renderScrape();
  }
  $('day').addEventListener('input', () => setDay(Number($('day').value)));
  $('day-prev').addEventListener('click', () => { setDay(s.scrapeDay - 1); say($('scrape-text').textContent); });
  $('day-next').addEventListener('click', () => { setDay(s.scrapeDay + 1); say($('scrape-text').textContent); });
  $('day-play').addEventListener('click', () => {
    clearInterval(playTimer);
    if (reduced()) { for (let i = 0; i < L.SCRAPE_DAYS.length; i++) setDay(i); say('Showing day 4. Every day is now viewed; use the slider to look back.'); return; }
    setDay(0);
    playTimer = setInterval(() => { if (s.scrapeDay >= L.SCRAPE_DAYS.length - 1) { clearInterval(playTimer); say($('scrape-text').textContent); return; } setDay(s.scrapeDay + 1); }, 1100);
  });
  function chipGroup(hostId, list, key, after) {
    const host = $(hostId); host.replaceChildren();
    list.forEach((c, i) => {
      const on = s[key].includes(c.id), b = el('button', { type: 'button', class: 'ct-chip', 'aria-pressed': String(on) }, c.text);
      b.addEventListener('click', () => { s[key] = on ? s[key].filter(x => x !== c.id) : [...s[key], c.id]; save(); chipGroup(hostId, list, key, after); host.children[i].focus(); after?.(); });
      host.append(b);
    });
  }
  function renderBoard() {
    const host = $('board'); host.replaceChildren();
    const qs = L.myQuestions(s);
    if (!qs.length) host.append(el('li', { class: 'ct-note ct-note--empty' }, 'No questions yet. Tap a wonder card or write your own.'));
    qs.forEach((q, i) => host.append(el('li', { class: 'ct-note', style: `--tilt:${(i % 3) - 1}deg` }, q.text)));
  }
  const own = $('own'); own.value = s.ownQuestion;
  // Save only when the text changed: leaving the box must not redraw the step buttons in the middle of a click.
  const takeOwn = () => { const v = own.value.slice(0, 160); if (v === s.ownQuestion) return; s.ownQuestion = v; save(); renderBoard(); };
  own.addEventListener('input', takeOwn); own.addEventListener('change', takeOwn);
  own.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); takeOwn(); if (s.ownQuestion.trim()) say('Added to your question board: ' + s.ownQuestion.trim()); } });

  /* ---------- 2 and 7. model builder (drag, or tap a part then a place) ---------- */
  const builders = {};
  function mountBuilder(host) {
    const key = host.dataset.model;
    host.replaceChildren();
    const tray = el('div', { class: 'ct-tray', id: key === 'initialModel' ? 'ct-tray' : 'ct-tray-revised', role: 'group', 'aria-label': 'Cell parts to place' });
    const art = el('div', { class: 'ct-model-art' });
    const svgM = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgM.setAttribute('viewBox', '0 0 640 400'); svgM.setAttribute('class', 'ct-model-svg'); svgM.setAttribute('role', 'group');
    svgM.setAttribute('aria-label', 'Your cell model. Choose a part, then a place.');
    art.append(svgM);
    const desc = el('p', { class: 'ct-cell-desc', 'aria-live': 'off' });
    const msg = el('p', { class: 'ct-feedback ct-builder-msg' });   // visible feedback for taps that cannot act yet
    host.append(tray, art, desc, msg);
    const b = builders[key] = { key, tray, svg: svgM, desc, msg, selected: null, check: false };
    svgM.addEventListener('click', e => { const z = e.target.closest?.('[data-zone]'); if (z) place(b, z.dataset.zone); });
    svgM.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const z = e.target.closest?.('[data-zone]'); if (z) { e.preventDefault(); place(b, z.dataset.zone); } });
    renderBuilder(b);
    // Switch between the wide and phone layouts when the drawing's width crosses 560 px.
    new ResizeObserver(() => { const c = art.clientWidth > 0 && art.clientWidth < 560; if (c !== b.compact) renderBuilder(b); }).observe(art);
  }
  // The tray order is shuffled per student (Dataset ID) and stays the same after a reload.
  const SEED = window.Lab?.identity?.seed?.seed ?? 0;
  const trayIds = L.trayOrder(SEED);
  // Answer choices appear in a per-student shuffled order (see L.choiceOrder); `i` is always the original index.
  const shuffled = (key, list) => L.choiceOrder(SEED, key, list.length).map(i => [list[i], i]);
  function renderBuilder(b) {
    const m = s[b.key];
    b.compact = b.svg.parentElement.clientWidth > 0 && b.svg.parentElement.clientWidth < 560;
    SC.model(b.svg, m, { check: b.check, target: b.selected ? 'any' : null, compact: b.compact });
    b.svg.classList.toggle('has-pick', !!b.selected);
    b.tray.replaceChildren();
    trayIds.map(id => L.tokenById[id]).forEach(t => {
      const z = m[t.id], btn = el('button', { type: 'button', class: 'ct-token' + (z ? ' is-placed' : ''), 'aria-pressed': String(b.selected === t.id), 'data-token': t.id,
        'aria-label': t.name + (z ? ', placed: ' + L.ZONES.find(x => x.id === z).name : ', not placed yet') });
      btn.innerHTML = SC.iconSvg(t.id); btn.append(el('span', {}, t.name));
      if (z) btn.append(el('span', { class: 'ct-token-where', 'aria-hidden': 'true' }, '✓ placed'));
      btn.addEventListener('click', () => { b.selected = b.selected === t.id ? null : t.id; renderBuilder(b); b.tray.querySelector(`[data-token="${t.id}"]`)?.focus(); if (b.selected) say(t.name + ' chosen. Now tap a place in the cell, or the box for parts that are not in an animal cell.'); });
      btn.addEventListener('pointerdown', e => startDrag(b, t.id, e));
      b.tray.append(btn);
    });
    const n = L.modelPlaced(m);
    b.desc.textContent = `${n} of ${L.TOKENS.length} parts placed. ` + L.ZONES.map(z => { const ids = L.TOKENS.filter(t => m[t.id] === z.id).map(t => t.name); return ids.length ? z.name + ': ' + ids.join(', ') + '.' : ''; }).filter(Boolean).join(' ');
  }
  function place(b, zone) {
    if (!b.selected) return warn(b.msg, 'Choose a part from the row above first, then tap a place.');
    const t = L.tokenById[b.selected];
    s[b.key] = { ...s[b.key], [t.id]: zone };
    // Changing a saved or checked model undoes the save/check, so say so where the student is looking.
    b.msg.textContent = ''; b.msg.className = 'ct-feedback ct-builder-msg';
    if (b.key === 'initialModel') { if (s.initialDone) { $('initial-result').textContent = 'You changed your model. Select Save my first model again.'; $('initial-result').className = 'ct-feedback is-bad'; } s.initialDone = false; }
    if (b.key === 'revisedModel') { if (s.revisedDone) { b.msg.textContent = 'You moved a part. Select Check my revised model again.'; b.msg.className = 'ct-feedback ct-builder-msg is-bad'; } s.revisedDone = false; b.check = false; $('compare').hidden = true; $('revision-note').hidden = true; }
    b.selected = null; save(); renderBuilder(b);
    say(`${t.name} placed: ${L.ZONES.find(z => z.id === zone).name}. ${L.modelPlaced(s[b.key])} of ${L.TOKENS.length} placed.`);
  }
  // Pointer drag from the tray onto the drawing (touch and mouse). A short tap still selects.
  function startDrag(b, id, e) {
    if (e.button && e.button !== 0) return;
    const start = { x: e.clientX, y: e.clientY }; let ghost = null;
    const move = ev => {
      if (!ghost && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 8) return;
      if (!ghost) { ghost = el('div', { class: 'ct-ghost', 'aria-hidden': 'true' }); ghost.innerHTML = SC.iconSvg(id); document.body.append(ghost); b.selected = id; }
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; ev.preventDefault();
    };
    const up = ev => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (!ghost) return;
      ghost.remove();
      const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('[data-zone]');
      if (hit && b.svg.contains(hit)) place(b, hit.dataset.zone); else { b.selected = null; renderBuilder(b); }
    };
    addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  $('initial-save').addEventListener('click', () => {
    const n = L.modelPlaced(s.initialModel);
    if (n < L.TOKENS.length) return warn($('initial-result'), `Place all ${L.TOKENS.length} parts first (${n} so far). Your best guess is fine.`);
    s.initialDone = true; save();
    $('initial-result').textContent = '✓ First model saved. You will compare it with your revised model at the end.'; $('initial-result').className = 'ct-feedback is-good';
    say($('initial-result').textContent);
  });
  // Visible feedback (not only a screen-reader announcement) when a button cannot act yet.
  function warn(node, text) { node.textContent = '✗ ' + text; node.className = node.className.replace(/\s*is-(good|bad)/g, '') + ' is-bad'; say(text); }
  function renderConfidence() {
    const host = $('confidence'); host.replaceChildren();
    const st = $('confidence-need'); st.textContent = s.confidence ? '✓ Saved.' : 'Required: pick one.'; st.className = 'ct-required' + (s.confidence ? ' is-done' : '');
    ['Not sure', 'A little', 'Mostly', 'Very sure'].forEach((t, i) => {
      const v = i + 1, b = el('button', { type: 'button', role: 'radio', class: 'ct-conf', 'aria-checked': String(s.confidence === v), tabindex: s.confidence === v || (!s.confidence && v === 1) ? '0' : '-1' }, t);
      b.addEventListener('click', () => { s.confidence = v; save(); renderConfidence(); host.children[i].focus(); });
      b.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); host.children[(i + k + 4) % 4].click(); });
      host.append(b);
    });
  }

  /* ---------- 3. microscope investigation ---------- */
  let microCell = 'pancreas', microStain = 'bright';
  function seg(hostId, list, current, onPick) {
    const host = $(hostId); host.replaceChildren();
    list.forEach(x => { const b = el('button', { type: 'button', class: 'btn btn--sm', 'aria-pressed': String(x.id === current) }, x.name); b.addEventListener('click', () => onPick(x.id)); host.append(b); });
  }
  function renderMicro() {
    seg('cell-pick', L.CELLS, microCell, id => { microCell = id; renderMicro(); say(L.CELLS.find(c => c.id === id).name + ': ' + L.CELLS.find(c => c.id === id).role); });
    seg('stain-pick', L.STAINS, microStain, id => { microStain = id; renderMicro(); say($('micro-text').textContent); });
    SC.micro($('micro'), microCell, microStain);
    const seen = s.seen[microCell] || [];
    if (!seen.includes(microStain)) { s.seen = { ...s.seen, [microCell]: [...seen, microStain] }; save(); }
    const cell = L.CELLS.find(c => c.id === microCell), stain = L.STAINS.find(x => x.id === microStain);
    $('micro-text').textContent = `${cell.name}. ${cell.role} ${microStain === 'bright' ? stain.shows : stain.shows + ' ' + L.OBSERVE[microCell][microStain]}`;
    renderObs(); renderEvidence();
  }
  function renderObs() {
    const t = $('obs'); t.replaceChildren();
    const head = el('tr'); head.append(el('th', { scope: 'col' }, 'Stain'));
    L.CELLS.forEach(c => head.append(el('th', { scope: 'col' }, c.name)));
    const thead = el('thead'); thead.append(head); t.append(thead);
    const body = el('tbody');
    L.STAINS.filter(x => x.id !== 'bright').forEach(x => {
      const tr = el('tr'); tr.append(el('th', { scope: 'row' }, x.name));
      L.CELLS.forEach(c => tr.append(el('td', {}, (s.seen[c.id] || []).includes(x.id) ? L.OBSERVE[c.id][x.id] : '—')));
      body.append(tr);
    });
    t.append(body);
    $('seen-count').textContent = 'Cells looked at with each stain: ' + L.STAINS.filter(x => x.id !== 'bright').map(x => `${x.name.replace(' stain', '')} ${L.CELLS.filter(c => (s.seen[c.id] || []).includes(x.id)).length} of ${L.CELLS.length}`).join(' · ') + '.';
  }
  function renderEvidence() {
    const host = $('evidence'); host.replaceChildren();
    L.EVIDENCE.forEach(e => {
      const fs = el('fieldset', { class: 'ct-q' }); fs.append(el('legend', {}, e.q));
      const fb = el('p', { class: 'ct-feedback' }), stainName = L.STAINS.find(x => x.id === e.stain).name;
      const need = e.stains.map(st => ({ name: L.STAINS.find(x => x.id === st).name, looked: L.CELLS.filter(c => (s.seen[c.id] || []).includes(st)).length }));
      const open = need.every(n => n.looked === L.CELLS.length);
      if (!open) { fs.disabled = true; fs.append(el('p', { class: 'ct-hint' }, `🔒 First look at all three cells with the ${need.map(n => n.name).join(' and the ')} (${need.length === 1 ? `${need[0].looked} of ${L.CELLS.length} so far` : need.map(n => `${n.name.replace(' stain', '')}: ${n.looked} of ${L.CELLS.length}`).join(', ')}).`)); }
      shuffled(e.id, L.CELLS).forEach(([c]) => {
        const id = `ct-${e.id}-${c.id}`, lab = el('label', { class: 'ct-q-opt', for: id }), inp = el('input', { type: 'radio', name: 'ct-' + e.id, id, value: c.id });
        if (s.evidence[e.id] === c.id) inp.checked = true;
        inp.addEventListener('change', () => { s.evidence[e.id] = c.id; save(); show(); renderClaims(); say(fb.textContent); });
        lab.append(inp, document.createTextNode(' ' + c.name)); fs.append(lab);
      });
      const show = () => {
        const a = s.evidence[e.id]; if (!a || !open) { fb.textContent = ''; return; }
        const ok = a === e.answer, stain = L.STAINS.find(x => x.id === e.stain).name;
        fb.textContent = ok ? '✓ Yes. ' + L.OBSERVE[e.answer][e.stain] : `✗ Look again with the ${stain} on each cell.`;
        fb.className = 'ct-feedback ' + (ok ? 'is-good' : 'is-bad');
      };
      show(); fs.append(fb); host.append(fs);
    });
  }
  function renderClaims() {
    const host = $('claims'); host.replaceChildren();
    L.CLAIMS.forEach((c, ci) => {
      const fs = el('fieldset', { class: 'ct-q' }); fs.append(el('legend', {}, c.q));
      // Each claim uses the evidence above it, so it opens once that evidence question is answered correctly.
      const ev = L.EVIDENCE[ci], ready = s.evidence[ev.id] === ev.answer;
      if (!ready) { fs.disabled = true; fs.append(el('p', { class: 'ct-hint' }, `🔒 Answer “${ev.q}” correctly first.`)); }
      const fb = el('p', { class: 'ct-feedback' });
      shuffled(c.id, c.options).forEach(([o, i]) => {
        const id = `ct-${c.id}-${i}`, lab = el('label', { class: 'ct-q-opt', for: id }), inp = el('input', { type: 'radio', name: 'ct-' + c.id, id, value: String(i) });
        if (s.claims[c.id] === i) inp.checked = true;
        inp.addEventListener('change', () => { s.claims[c.id] = i; save(); show(); say(fb.textContent); });
        lab.append(inp, document.createTextNode(' ' + o)); fs.append(lab);
      });
      const show = () => { const a = s.claims[c.id]; if (a === undefined || !ready) { fb.textContent = ''; return; } const ok = a === c.answer; fb.textContent = ok ? '✓ That matches the evidence.' : '✗ Check that against what the stain showed.'; fb.className = 'ct-feedback ' + (ok ? 'is-good' : 'is-bad'); };
      show(); fs.append(fb); host.append(fs);
    });
  }

  /* ---------- 5. what if? ---------- */
  let simPick = L.WHATIF[0].id, simFrame = 0, simRun = null;
  /* Background primers: growth signals (before What if?) and protein making (before the protein path). */
  let makeFrame = 0;
  function renderSignal() {
    const text = SC.signalPrimer($('signal-svg'), s.signalOn);
    $('signal-text').textContent = text;
    const b = $('signal-toggle'); b.setAttribute('aria-pressed', String(s.signalOn)); b.textContent = 'Growth signal: ' + (s.signalOn ? 'On' : 'Off');
    return text;
  }
  $('signal-toggle').addEventListener('click', () => { s.signalOn = !s.signalOn; save(); say(renderSignal()); });
  function renderMake() {
    const n = SC.PROTEIN_FRAMES.length, f = SC.PROTEIN_FRAMES[makeFrame];
    SC.proteinPrimer($('make-svg'), makeFrame);
    $('make-count').textContent = `${makeFrame + 1} of ${n} · ${f.title}`;
    $('make-text').textContent = f.text;
    $('make-prev').disabled = makeFrame === 0; $('make-next').disabled = makeFrame === n - 1;
  }
  $('make-prev').addEventListener('click', () => { makeFrame = Math.max(0, makeFrame - 1); renderMake(); say($('make-count').textContent + '. ' + $('make-text').textContent); });
  $('make-next').addEventListener('click', () => { makeFrame = Math.min(SC.PROTEIN_FRAMES.length - 1, makeFrame + 1); renderMake(); say($('make-count').textContent + '. ' + $('make-text').textContent); });
  function renderWhatIf() {
    const host = $('whatif-pick'); host.replaceChildren();
    L.WHATIF.forEach(w => {
      const ran = s.whatif[w.id]?.ran, b = el('button', { type: 'button', class: 'btn btn--sm', 'aria-pressed': String(w.id === simPick) });
      b.append(document.createTextNode(w.label)); if (ran) b.append(el('span', { class: 'ct-seen', 'aria-label': ' (run)' }, ' ✓'));
      b.addEventListener('click', () => {
        if (w.id === simPick) return;
        const prior = finishWhatIf(false);
        simPick = w.id; renderWhatIf(); host.children[L.WHATIF.indexOf(w)]?.focus();
        say([prior, w.label + '. Make a prediction, then run it.'].filter(Boolean).join(' '));
      });
      host.append(b);
    });
    const w = L.WHATIF.find(x => x.id === simPick), rec = s.whatif[w.id];
    const fs = $('whatif-q'); fs.disabled = false; fs.replaceChildren(el('legend', {}, 'Predict: ' + w.label + '. What happens?'));
    shuffled('wi-' + w.id, w.options).forEach(([o, i]) => {
      const id = `ct-wi-${w.id}-${i}`, lab = el('label', { class: 'ct-q-opt', for: id }), inp = el('input', { type: 'radio', name: 'ct-wi-' + w.id, id, value: String(i) });
      if (rec?.prediction === i) inp.checked = true;
      if (rec?.ran) inp.disabled = true;
      inp.addEventListener('change', () => { s.whatif = { ...s.whatif, [w.id]: { prediction: i, ran: false } }; save(); $('whatif-result').textContent = ''; });
      lab.append(inp, document.createTextNode(' ' + o)); fs.append(lab);
    });
    $('whatif-run').removeAttribute('aria-disabled');
    $('whatif-run').textContent = rec?.ran ? 'Run it again' : 'Run it';
    $('sim-text').textContent = SC.sim($('sim'), w.id, rec?.ran ? 1 : -1);
    showWhatIfResult();
    $('whatif-count').textContent = `Changes tested: ${L.whatifRan(s.whatif)} of ${L.WHATIF.length}.`;
  }
  function showWhatIfResult() {
    const w = L.WHATIF.find(x => x.id === simPick), rec = s.whatif[w.id];
    if (!rec?.ran) { $('whatif-result').textContent = ''; return; }
    const ok = rec.prediction === w.answer;
    $('whatif-result').textContent = (ok ? '✓ Your prediction matched. ' : '✗ Not what you predicted. ') + w.result;
    $('whatif-result').className = 'ct-feedback ' + (ok ? 'is-good' : 'is-bad');
  }
  // The model outcome is deterministic. If a student leaves early, finish the trial
  // without the remaining frames so their prediction and result are not lost.
  function finishWhatIf(render = true) {
    if (!simRun) return '';
    const { w, prediction } = simRun;
    simRun = null;
    cancelAnimationFrame(simFrame);
    s.whatif = { ...s.whatif, [w.id]: { prediction, ran: true } };
    const saved = save();
    const message = preview ? 'Trial complete in preview.' : saved ? w.label + ': result saved.' : 'Result available in this tab. It could not be saved to this browser.';
    if (render) {
      renderWhatIf();
      say(message + ' ' + $('whatif-result').textContent);
    }
    return message;
  }
  addEventListener('pagehide', () => finishWhatIf(false));
  $('whatif-run').addEventListener('click', () => {
    if (simRun) return;
    const w = L.WHATIF.find(x => x.id === simPick), rec = s.whatif[w.id];
    if (!rec || rec.prediction === undefined) return warn($('whatif-result'), 'Choose a prediction above first, then select Run it.');
    simRun = { w, prediction: rec.prediction };
    if (reduced()) return finishWhatIf();
    const run = $('whatif-run');
    run.textContent = 'Running…'; run.setAttribute('aria-disabled', 'true');
    $('whatif-q').disabled = true;
    $('whatif-result').textContent = 'Running… This trial counts when the result is ready.';
    $('whatif-result').className = 'ct-feedback';
    say('Trial running.');
    const t0 = performance.now(), dur = 4200;
    const tick = now => { const t = Math.min(1, (now - t0) / dur); $('sim-text').textContent = SC.sim($('sim'), w.id, t); if (t < 1) simFrame = requestAnimationFrame(tick); else finishWhatIf(); };
    simFrame = requestAnimationFrame(tick);
  });
  /* ---------- protein ---------- */
  function renderOrder() {
    const host = $('order'); host.replaceChildren();
    s.order.forEach((sid, i) => {
      const st = L.PROTEIN_STEPS.find(p => p.id === sid), li = el('li', { class: 'ct-order-row' + (s.orderChecked ? ' is-locked' : '') });
      const grip = el('span', { class: 'ct-grip', 'aria-hidden': 'true', title: 'Drag to move' });
      grip.innerHTML = '<svg viewBox="0 0 12 18" focusable="false"><g fill="currentColor"><circle cx="3" cy="3" r="1.7"/><circle cx="9" cy="3" r="1.7"/><circle cx="3" cy="9" r="1.7"/><circle cx="9" cy="9" r="1.7"/><circle cx="3" cy="15" r="1.7"/><circle cx="9" cy="15" r="1.7"/></g></svg>';
      li.append(grip, el('span', { class: 'ct-order-n', 'aria-hidden': 'true' }, String(i + 1)), el('span', { class: 'ct-order-text' }, st.text));
      li.addEventListener('pointerdown', e => startOrderDrag(e, li, i, st.text));
      if (s.orderChecked) li.append(el('span', { class: 'ct-chip-mark is-good', 'aria-label': 'in the right place' }, '✓'));
      const up = el('button', { type: 'button', class: 'btn btn--sm', 'aria-label': `Move up: ${st.text}` }, '↑');
      const down = el('button', { type: 'button', class: 'btn btn--sm', 'aria-label': `Move down: ${st.text}` }, '↓');
      up.disabled = i === 0 || s.orderChecked; down.disabled = i === s.order.length - 1 || s.orderChecked;
      const move = (k, which) => { const o = s.order.slice(); [o[i], o[i + k]] = [o[i + k], o[i]]; s.order = o; save(); renderOrder(); $('order-result').textContent = ''; const buttons = host.children[i + k]?.querySelectorAll('button'); (buttons?.[which]?.disabled ? buttons?.[1 - which] : buttons?.[which])?.focus(); say(`Moved to position ${i + k + 1}.`); };
      up.addEventListener('click', () => move(-1, 0)); down.addEventListener('click', () => move(1, 1));
      li.append(up, down); host.append(li);
    });
    $('order-check').hidden = s.orderChecked;
    host.classList.toggle('is-locked', s.orderChecked);
    if (s.orderChecked) { $('order-result').textContent = '✓ That is the path. The route is drawn on the cell below.'; $('order-result').className = 'ct-feedback is-good'; }
  }
  // Drag to reorder. Mouse or pen: drag anywhere on a row. Touch: drag by the grip, so the page still scrolls.
  // The other rows slide to show where the step will land. The ↑ and ↓ buttons do the same from the keyboard.
  function startOrderDrag(e, li, i, text) {
    if (s.orderChecked || (e.button && e.button !== 0) || e.target.closest('button')) return;
    if (e.pointerType === 'touch' && !e.target.closest('.ct-grip')) return;
    const host = $('order'), rows = [...host.children], rects = rows.map(r => r.getBoundingClientRect());
    const gap = rects.length > 1 ? rects[1].top - rects[0].bottom : 0, step = rects[i].height + gap; // rows can differ in height on phones
    const startY = e.clientY; let target = i, moved = false;
    const onMove = ev => {
      const dy = ev.clientY - startY;
      if (!moved && Math.abs(dy) < 6) return;
      if (!moved) { moved = true; li.classList.add('is-dragging'); host.classList.add('is-sorting'); }
      ev.preventDefault();
      const lo = rects[0].top - rects[i].top, hi = rects[rects.length - 1].top - rects[i].top, y = Math.max(lo - 12, Math.min(hi + 12, dy));
      li.style.transform = `translateY(${y}px)`;
      const mid = rects[i].top + rects[i].height / 2 + y;
      target = rects.filter((r, k) => k !== i && r.top + r.height / 2 < mid).length;
      rows.forEach((r, k) => {
        if (k === i) return;
        const shift = i < target && k > i && k <= target ? -step : target < i && k >= target && k < i ? step : 0;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    const onUp = () => {
      removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp);
      rows.forEach(r => { r.style.transform = ''; }); host.classList.remove('is-sorting'); li.classList.remove('is-dragging');
      if (!moved || target === i) return;
      const o = s.order.slice(), [x] = o.splice(i, 1); o.splice(target, 0, x); s.order = o; save(); renderOrder();
      $('order-result').textContent = ''; say(`Moved “${text}” to position ${target + 1}.`);
    };
    addEventListener('pointermove', onMove, { passive: false }); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
  }
  $('order-check').addEventListener('click', () => {
    const placed = L.orderPlaced(s.order);
    if (L.orderCorrect(s.order)) { s.orderChecked = true; save(); renderOrder(); drawOverlays(); say('Correct order. The protein’s route is now drawn on the cell.'); }
    else { $('order-result').textContent = `✗ ${placed} of 6 steps are in the right place. Start from the DNA in the nucleus and end at the cell surface.`; $('order-result').className = 'ct-feedback is-bad'; say($('order-result').textContent); }
  });
  function drawRoute() {
    if (!s.orderChecked) return;
    const layer = document.getElementById('ct-layer-route');
    const pore = { x: N.cx + N.r - 2, y: N.cy - 6 }, er = SHAPE['rough-er'], v1 = { x: 560, y: 220 }, g = SHAPE.golgi, v2 = { x: 676, y: 318 }, m = onMembrane(15);
    const stops = [{ x: N.cx - 10, y: N.cy + 10 }, pore, { x: er.x, y: er.y + 30 }, v1, { x: g.x, y: g.y }, v2, m];
    const d = 'M' + stops.map(p => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join('L');
    const path = sv('path', { d, class: 'ct-route' }); layer.append(path);
    const labels = ['1', '2', '3', '4', '5', '', '6'];
    stops.forEach((p, i) => { if (!labels[i]) return; layer.append(sv('circle', { cx: p.x, cy: p.y, r: 12, class: 'ct-route-stop' })); const t = sv('text', { x: p.x, y: p.y + 5, 'text-anchor': 'middle', class: 'ct-route-n' }); t.textContent = labels[i]; layer.append(t); });
    if (!reduced()) { const len = path.getTotalLength(); path.style.strokeDasharray = len; path.style.strokeDashoffset = len; path.getBoundingClientRect(); path.style.transition = 'stroke-dashoffset 2.4s ease'; path.style.strokeDashoffset = '0'; }
  }


  /* ---------- 7. revise ---------- */
  $('revised-check').addEventListener('click', () => {
    const n = L.modelPlaced(s.revisedModel);
    if (n < L.TOKENS.length) return warn(builders.revisedModel.msg, `Place all ${L.TOKENS.length} parts first (${n} so far).`);
    s.revisedDone = true; save(); builders.revisedModel.msg.textContent = '';
    const b = builders.revisedModel; b.check = true; renderBuilder(b); renderCompare(); say($('compare').querySelector('.ct-compare-score').textContent);
  });
  function renderCompare() {
    const box = $('compare');
    $('revision-note').hidden = !s.revisedDone;
    if (!s.revisedDone) { box.hidden = true; return; }
    const first = L.modelScore(s.initialModel), now = L.modelScore(s.revisedModel), zone = id => L.ZONES.find(z => z.id === id)?.name || '—';
    box.hidden = false; box.replaceChildren();
    box.append(el('p', { class: 'ct-compare-score' }, `First model: ${first} of ${L.TOKENS.length} · Revised model: ${now} of ${L.TOKENS.length}`));
    const t = el('table', { class: 'ct-compare-table' }), head = el('tr');
    ['Part', 'First model', 'Revised model', 'Why'].forEach(h => head.append(el('th', { scope: 'col' }, h)));
    const thead = el('thead'); thead.append(head); t.append(thead); const body = el('tbody'); t.append(body);
    L.TOKENS.forEach(tok => {
      const mark = z => z ? (L.tokenRight(tok.id, z) ? '✓ ' : '✗ ') + zone(z) : '—';
      const tr = el('tr'); tr.append(el('th', { scope: 'row' }, tok.name), el('td', { 'data-label': 'First' }, mark(s.initialModel[tok.id])), el('td', { 'data-label': 'Revised' }, mark(s.revisedModel[tok.id])), el('td', { 'data-label': 'Why' }, tok.why));
      body.append(tr);
    });
    box.append(t);
  }
  // Marking each question is required to finish step 7, so the card says so, counts what is left,
  // and each note shows whether it is marked (with text, not color alone).
  function renderRevisitNeed() {
    const qs = L.myQuestions(s), n = qs.filter(q => s.answered[q.id]).length, done = qs.length > 0 && n === qs.length;
    const need = $('revisit-need');
    need.textContent = done ? `✓ All ${qs.length} questions marked.` : `Required: tap one choice on each note (${n} of ${qs.length} marked).`;
    need.classList.toggle('is-done', done);
  }
  function renderRevisit() {
    const host = $('revisit'); host.replaceChildren();
    const qs = L.myQuestions(s);
    if (!qs.length) host.append(el('li', { class: 'ct-note ct-note--empty' }, 'Your board is empty. Go back to step 1 to add a question.'));
    qs.forEach((q, i) => {
      const li = el('li', { class: 'ct-note ct-note--revisit' + (s.answered[q.id] ? ' is-marked' : ''), style: `--tilt:${(i % 3) - 1}deg` });
      const status = el('p', { class: 'ct-note-status' }, s.answered[q.id] ? '✓ Marked' : 'Not marked yet: tap one');
      li.append(el('p', {}, q.text), status);
      const g = el('div', { class: 'ct-note-choices', role: 'group', 'aria-label': 'Answer status for: ' + q.text });
      [['now', 'I can start to answer it'], ['still', 'Still wondering']].forEach(([v, label]) => {
        const b = el('button', { type: 'button', class: 'ct-note-choice', 'aria-pressed': String(s.answered[q.id] === v) }, label);
        // Update the pressed state in place, so focus stays on the button and nothing else on the page moves.
        b.addEventListener('click', () => {
          s.answered = { ...s.answered, [q.id]: v }; save();
          g.querySelectorAll('button').forEach((x, k) => x.setAttribute('aria-pressed', String(k === (v === 'now' ? 0 : 1))));
          li.classList.add('is-marked'); status.textContent = '✓ Marked';
          renderRevisitNeed(); renderSummary(); say(label + ': ' + q.text + '. ' + $('revisit-need').textContent);
        });
        g.append(b);
      });
      li.append(g); host.append(li);
    });
    renderRevisitNeed();
  }
  function renderReady() {
    const host = $('ready'); host.replaceChildren();
    L.READY.forEach((r, qi) => {
      const fs = el('fieldset', { class: 'ct-q' }); fs.append(el('legend', {}, `${qi + 1}. ${r.q}`));
      const fb = el('p', { class: 'ct-feedback' });
      shuffled(r.id, r.options).forEach(([o]) => {
        const id = `ct-${r.id}-${o}`, lab = el('label', { class: 'ct-q-opt', for: id }), inp = el('input', { type: 'radio', name: 'ct-' + r.id, id, value: o });
        if (s.ready[r.id] === o) inp.checked = true;
        inp.addEventListener('change', () => { s.ready[r.id] = o; save(); show(); say(fb.textContent); });
        lab.append(inp, document.createTextNode(' ' + short(o))); fs.append(lab);
      });
      const show = () => { const a = s.ready[r.id]; if (!a) { fb.textContent = ''; return; } const ok = a === r.answer; fb.textContent = (ok ? '✓ Yes. ' : '✗ Not quite. ') + r.why; fb.className = 'ct-feedback ' + (ok ? 'is-good' : 'is-bad'); };
      show(); fs.append(fb); host.append(fs);
    });
  }
  const revisionReason = $('revision-reason');
  revisionReason.value = s.revisionReason;
  revisionReason.addEventListener('input', () => { s.revisionReason = revisionReason.value.slice(0, 600); save(); });
  const reflection = $('reflection');
  reflection.value = s.reflection;
  reflection.addEventListener('input', () => { s.reflection = reflection.value.slice(0, 600); save(); renderSummary(); });
  function renderSummary() {
    const p = L.progress(s), left = L.STEPS.filter(k => !p.done[k]).map(k => L.STEP_NAMES[k]);
    $('summary').textContent = p.complete ? `All ${L.STEPS.length} steps are complete. Download or preview your report to hand it in.` : `${p.count} of ${L.STEPS.length} steps complete. Still to do: ${left.join(', ')}.`;
  }

  /* ---------- steps and pager ---------- */
  // Steps lock in order: each opens once the steps before it are done (see L.stepUnlocked).
  // The buttons are built once and updated in place, so a save never replaces a button in the middle of a click.
  const blocker = k => { const i = L.STEPS.indexOf(k); return L.STEPS.slice(0, i).find(x => !L.stepsDone(s)[x]) || L.STEPS[i - 1]; };
  const lockText = k => {
    const i = L.STEPS.indexOf(k), prev = blocker(k);
    return `Step ${i + 1} opens after you finish Step ${L.STEPS.indexOf(prev) + 1}, ${L.STEP_NAMES[prev]}. Still to do: ${L.stepNeeds(s, prev).join('; ')}.`;
  };
  function renderSteps() {
    const p = L.progress(s), list = $('step-list');
    if (list.children.length !== L.STEPS.length) {
      list.replaceChildren();
      L.STEPS.forEach(k => {
        const li = el('li'), b = el('button', { type: 'button', class: 'ct-step-btn', 'data-step': k });
        b.addEventListener('click', () => { if (open(k)) go(k, true); else { say(lockText(k)); showNeeds(k); } });
        li.append(b); list.append(li);
      });
    }
    L.STEPS.forEach((k, i) => {
      const b = list.children[i].firstChild, isOpen = open(k);
      b.className = 'ct-step-btn' + (p.done[k] ? ' is-done' : '') + (isOpen ? '' : ' is-locked');
      if (s.step === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      if (isOpen) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
      b.title = isOpen ? '' : lockText(k);
      b.replaceChildren(el('span', { class: 'ct-step-n', 'aria-hidden': 'true' }, p.done[k] ? '✓' : isOpen ? String(i + 1) : '🔒'), el('span', {}, L.STEP_NAMES[k]));
      if (p.done[k]) b.append(el('span', { class: 'sr-only' }, ' (done)'));
      else if (!isOpen) b.append(el('span', { class: 'sr-only' }, ' (locked)'));
    });
    $('progress').textContent = `${p.count} of ${L.STEPS.length} steps complete`;
    renderNeeds();
    renderSummary();
  }
  // Under the Next button: a checklist of what is left before the next step opens. Each item has a "Show me"
  // button that scrolls to that part of the page and highlights it. Pressing Next (or a locked step) early
  // brings the list into view, so students see exactly what is missing instead of a button that does nothing.
  function needsList(target, alert) {
    const i = L.STEPS.indexOf(target), prev = blocker(target), here = prev === s.step, hint = $('pager-hint');
    const items = L.stepNeedItems(s, prev);
    hint.replaceChildren();
    hint.classList.toggle('is-alert', !!alert);
    const nextUp = here && i === L.STEPS.indexOf(s.step) + 1;
    hint.append(el('p', { class: 'ct-needs-title' }, nextUp
      ? `To open Step ${i + 1}, finish ${items.length === 1 ? 'this' : 'these'} first:`
      : `Step ${i + 1} is locked. First finish Step ${L.STEPS.indexOf(prev) + 1}, ${L.STEP_NAMES[prev]}${here ? ' (this step)' : ''}:`));
    const ul = el('ul', { class: 'ct-needs' });
    items.forEach(x => {
      const li = el('li'); li.append(el('span', {}, x.text.charAt(0).toUpperCase() + x.text.slice(1)));
      if (here && x.go) { const b = el('button', { type: 'button', class: 'btn btn--sm ct-needs-go' }, 'Show me'); b.setAttribute('aria-label', 'Show me: ' + x.text); b.addEventListener('click', () => showMe(x.go)); li.append(b); }
      ul.append(li);
    });
    hint.append(ul);
    if (!here) { const b = el('button', { type: 'button', class: 'btn btn--primary btn--sm' }, `Go to Step ${L.STEPS.indexOf(prev) + 1}`); b.addEventListener('click', () => { go(prev, true); renderNeeds(true); }); hint.append(b); }
    hint.hidden = false;
  }
  function renderNeeds(alert) {
    const i = L.STEPS.indexOf(s.step), hint = $('pager-hint');
    if (preview || i === L.STEPS.length - 1 || L.stepsDone(s)[s.step]) { hint.hidden = true; hint.replaceChildren(); return; }
    needsList(L.STEPS[i + 1], alert);
  }
  function showNeeds(target) {
    needsList(target, true);
    const hint = $('pager-hint');
    hint.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
    hint.focus({ preventScroll: true });
  }
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showMe(id) {
    if (id === 'ct-find-tab') { setSub('find', true); id = 'ct-find-box'; }
    else if (id === 'ct-part-list' && exploreSub !== 'explore') setSub('explore', false);
    const t = document.getElementById(id); if (!t) return;
    const box = t.closest('.ct-card') || t;
    box.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
    box.classList.remove('is-flash'); void box.offsetWidth; box.classList.add('is-flash');
    setTimeout(() => box.classList.remove('is-flash'), 2400);
    const f = t.matches('button, input, textarea, select, [tabindex]') ? t : t.querySelector('button:not([disabled]), input, textarea, select, [tabindex="0"]');
    (f || t).focus?.({ preventScroll: true });
  }
  function go(step, focus) {
    if (!L.STEPS.includes(step)) step = 'phenomenon';
    if (!open(step)) { const asked = step; step = L.STEPS[L.reachedIndex(s)]; if (focus) say(lockText(asked)); }
    clearInterval(playTimer);
    const finishedTrial = finishWhatIf(false);
    if (s.step !== step) $('status').textContent = '';
    s.step = step;
    document.querySelectorAll('.ct-step').forEach(sec => { sec.hidden = sec.dataset.step !== step; });
    placeStage(step);
    if (step === 'revise') {
      if (!L.modelPlaced(s.revisedModel) && L.modelPlaced(s.initialModel)) s.revisedModel = { ...s.initialModel };
      const b = builders.revisedModel; b.check = s.revisedDone; renderBuilder(b); renderCompare(); renderRevisit();
    }
    if (step === 'whatif') renderWhatIf();
    if (step === 'investigate') renderMicro();
    const i = L.STEPS.indexOf(step);
    $('back').disabled = i === 0; $('next').hidden = i === L.STEPS.length - 1;
    save();
    if (focus) document.getElementById(step + '-title')?.focus();
    if (finishedTrial) say(finishedTrial);
    if (location.hash.slice(1) !== step) history.replaceState(null, '', '#' + step);
  }
  $('back').addEventListener('click', () => go(L.STEPS[Math.max(0, L.STEPS.indexOf(s.step) - 1)], true));
  $('next').addEventListener('click', () => {
    const next = L.STEPS[Math.min(L.STEPS.length - 1, L.STEPS.indexOf(s.step) + 1)];
    if (open(next)) go(next, true); else { say(lockText(next)); showNeeds(next); }
  });
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (L.STEPS.includes(h) && h !== s.step) go(h, true); });

  /* ---------- report ---------- */
  function collectReport() {
    const p = L.progress(s), zone = id => L.ZONES.find(z => z.id === id)?.name || '—';
    const missing = L.STEPS.filter(k => !p.done[k]).map(k => 'Finish ' + L.STEP_NAMES[k] + '.');
    return {
      title: 'Cell Tour: Inside an Animal Cell', unit: 'OpenSciEd Biology B.3 · Before Lesson 1',
      source: 'Original warm-up activity. Simplified illustrations, not microscope photos and not to scale. No measured data.',
      status: !savable() ? 'recovery' : p.complete ? 'final' : 'draft', student: student(), missing,
      keyResults: [
        { label: 'Cell model, first → revised', value: L.modelScore(s.initialModel) + ' / 11 → ' + L.modelScore(s.revisedModel) + ' / 11' },
        { label: 'Microscope evidence and claims', value: (L.evidenceScore(s.evidence) + L.claimScore(s.claims)) + ' / 6' },
        { label: 'Parts found in the cell', value: L.findDone(s.find) + ' / 6' },
        { label: 'What-if predictions that matched', value: L.whatifRight(s.whatif) + ' of ' + L.whatifRan(s.whatif) + ' run' },
        { label: 'Protein path in order', value: s.orderChecked ? 'Yes' : 'Not yet' },
        { label: 'Looking-ahead questions', value: L.readyScore(s.ready) + ' / 4' }
      ],
      sections: [
        { title: 'The healing scrape', items: [
          { type: 'text', text: 'I noticed: ' + (L.NOTICES.filter(n => s.notices.includes(n.id)).map(n => n.text).join(' ') || 'Not answered.') },
          { type: 'table', title: 'My question board', columns: ['Question', 'At the end'], rows: L.myQuestions(s).map(q => [q.text, { now: 'I can start to answer it', still: 'Still wondering' }[s.answered[q.id]] || 'Not marked']) }] },
        { title: 'My cell model', items: [{ type: 'table', title: 'First and revised models', columns: ['Part', 'First model', 'Revised model', 'Right place'],
          rows: L.TOKENS.map(t => [t.name, zone(s.initialModel[t.id]), zone(s.revisedModel[t.id]), t.accept.map(zone).join(' or ')]) },
          { type: 'text', text: 'How sure I felt about my first model: ' + ['Not answered', 'Not sure', 'A little', 'Mostly', 'Very sure'][s.confidence] + '.' },
          { type: 'text', text: 'What I moved or kept, and the evidence I used: ' + (s.revisionReason.trim() || 'Not answered.') }] },
        { title: 'Microscope evidence', items: [
          { type: 'table', title: 'My observations (simulated images)', columns: ['Stain', ...L.CELLS.map(c => c.name)],
            rows: L.STAINS.filter(x => x.id !== 'bright').map(x => [x.name, ...L.CELLS.map(c => (s.seen[c.id] || []).includes(x.id) ? L.OBSERVE[c.id][x.id] : 'Not looked at')]) },
          { type: 'table', title: 'Which cell?', columns: ['Question', 'My answer', 'Result'], rows: L.EVIDENCE.map(e => [e.q, L.CELLS.find(c => c.id === s.evidence[e.id])?.name || '—', !s.evidence[e.id] ? 'Not answered' : s.evidence[e.id] === e.answer ? 'Correct' : 'Needs review']) },
          { type: 'table', title: 'What the evidence shows', columns: ['Claim', 'My answer', 'Result'], rows: L.CLAIMS.map(c => [c.q, c.options[s.claims[c.id]] || '—', s.claims[c.id] === undefined ? 'Not answered' : s.claims[c.id] === c.answer ? 'Correct' : 'Needs review']) }] },
        { title: 'What if one part stops working?', items: [{ type: 'table', title: 'Predictions and results', columns: ['Change', 'My prediction', 'What happened'],
          rows: L.WHATIF.map(w => [w.label, w.options[s.whatif[w.id]?.prediction] || '—', s.whatif[w.id]?.ran ? w.result : 'Not run']) }] },
        { title: 'Follow a protein', items: [{ type: 'table', title: 'My order for the receptor protein', columns: ['Step', 'What happens', 'Result'],
          rows: s.order.map((id, i) => [String(i + 1), L.PROTEIN_STEPS.find(p => p.id === id).text, !s.orderChecked ? 'Not checked yet' : id === L.CORRECT_ORDER[i] ? 'Correct' : 'Needs review']) }] },
        { title: 'Ready for Unit 3', items: [{ type: 'table', title: 'Looking ahead', columns: ['Question', 'My answer', 'Result'],
          rows: L.READY.map(r => [r.q, s.ready[r.id] ? short(s.ready[r.id]) : '—', !s.ready[r.id] ? 'Not answered' : s.ready[r.id] === r.answer ? 'Correct' : 'Needs review']) },
          { type: 'text', text: 'Which part will matter most for cancer, and why: ' + (s.reflection.trim() || 'Not answered.') }] }
      ]
    };
  }
  if (preview) $('report')?.append(el('p', { class: 'ct-hint' }, 'Reports are off in teacher preview, so a preview cannot be handed in as student work.'));
  else window.OpenSciEdSubmission?.mount({ target: '#ct-report', filename: 'cell-tour', collect: collectReport });
  if (preview) { const note = el('p', { class: 'ct-preview-banner', role: 'note' }); note.append(el('strong', {}, 'Teacher preview: '), document.createTextNode('all steps open, nothing saved.')); document.querySelector('.ct-steps')?.append(note); document.documentElement.classList.add('ct-previewing'); }

  /* ---------- start ---------- */
  drawCell();
  renderScrape(); chipGroup('notices', L.NOTICES, 'notices'); chipGroup('wonders', L.WONDERS, 'wonders', renderBoard); renderBoard();
  document.querySelectorAll('.ct-builder').forEach(mountBuilder);
  renderConfidence(); renderEvidence(); renderClaims(); renderPartList(); renderPartsProgress(); renderOrder(); renderReady(); renderSignal(); renderMake();
  const requested = location.hash.slice(1);
  go(L.STEPS.includes(requested) ? requested : s.step, false);
  if (recovery) say('Saved work could not be opened in this tab. Use Preview report to keep a copy of new work.');
})();

