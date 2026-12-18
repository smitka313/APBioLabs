/* Cell Cycle Explorer. A wheel and a drawn cell (CellCycleArt) for G1, S, G2, M and G0; a Checkpoint Lab; a G0 demo; a quiz with instant feedback.
   Saved work: aplab:openscied:b3-cell-cycle-explorer:v1, in this browser only. Opening the page never starts saved work. */
(function () {
  'use strict';
  const L = window.CellCycleExplorerLogic, Art = window.CellCycleArt, api = window.OpenSciEdSaveSession, KEY = 'aplab:openscied:b3-cell-cycle-explorer:v1';
  const $ = id => document.getElementById('cce-' + id);
  const say = t => { $('status').textContent = ''; requestAnimationFrame(() => { $('status').textContent = t; }); };
  const el = (tag, attrs = {}, text) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };
  const NS = 'http://www.w3.org/2000/svg', se = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : (b || a + 's'));

  /* ---------- saved work ---------- */
  const preview = new URLSearchParams(location.search).get('preview') === 'teacher';
  let s = L.fresh(), session = null, recovery = false;
  if (!preview) try {
    session = api.open(localStorage, 'b3-cell-cycle-explorer', [KEY], undefined, { routeMetadata: ['seed', 'lastVisitedAt'] });
    const raw = session.read(KEY);
    if (raw !== null) s = L.clean(JSON.parse(raw));
  } catch (_) { recovery = true; }
  if (!s.seed) s.seed = 1 + Math.floor(Math.random() * 2147483646);   // saved with the first real action, so a reload keeps the same quiz
  const student = api?.reportIdentity?.(session, [KEY], () => window.Lab?.identity?.get?.() ?? null) ?? (() => null);
  const savable = () => !recovery && !!session?.check(KEY).ok;
  let touched = false;
  const touch = () => { touched = true; };
  function save() {
    if (!touched) return false;
    s.lastVisitedAt = Date.now();
    const r = !preview && !recovery && session?.write(KEY, JSON.stringify(s));
    $('save').textContent = preview ? 'Teacher preview: nothing is saved, and reports are off.'
      : r?.ok ? 'Progress stays in this browser unless you choose to download a report.'
      : 'This tab can’t save over work on this device. Use Preview report to keep a copy.';
    if (r?.ok) student();
    return !!r?.ok;
  }

  /* ---------- scenes: every canvas is drawn at its own size and the device pixel ratio ---------- */
  const scenes = [];
  function paint(sc, t) {
    const c = sc.canvas, r = c.getBoundingClientRect(); if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const st = sc.state(); st.t = t == null ? sc.t || 0 : t; sc.t = st.t;
    const out = Art.draw(ctx, r.width, r.height, st);
    if (sc.after) sc.after(out, st, r.width);
  }
  const visible = new Set();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { e.isIntersecting ? visible.add(e.target) : visible.delete(e.target); })) : null;
  const ro = 'ResizeObserver' in window ? new ResizeObserver(es => { for (const e of es) { const sc = scenes.find(x => x.canvas === e.target); if (sc) paint(sc); } }) : null;
  function addScene(canvas, state, after) { const sc = { canvas, state, after, t: 0 }; scenes.push(sc); io?.observe(canvas); ro?.observe(canvas); visible.add(canvas); return sc; }
  const redraw = () => scenes.forEach(sc => paint(sc));
  let last = 0;
  function loop(now) {
    if (!reduce.matches && !document.hidden && now - last > 32) { last = now; const t = now / 1000; scenes.forEach(sc => { if (sc.live !== false && visible.has(sc.canvas)) paint(sc, t); }); }
    if (playing) advance(now);
    requestAnimationFrame(loop);
  }

  /* ---------- 1. the wheel and the explorer ---------- */
  const DISP = { g1: 0.36, s: 0.26, g2: 0.22, m: 0.16 }, START = { g1: 0, s: 0.36, g2: 0.62, m: 0.84 };
  const COLOR = { g1: '#1f7a4d', s: '#1f6fb5', g2: '#7347b8', m: '#b53b08', g0: '#4b6b7d' };
  const CX = 190, CY = 200, R = 125, POD = { x: 440, y: 78, r: 38 };
  const ang = c => (-90 + c * 360) * Math.PI / 180, pt = (c, r) => [CX + r * Math.cos(ang(c)), CY + r * Math.sin(ang(c))];
  const STOPS = [['g1', 0.4], ['s', 0.5], ['g2', 0.5], ['m', 0.125], ['m', 0.375], ['m', 0.625], ['m', 0.875], ['m', 1]];
  let cur = { phase: 'g1', p: 0.4 }, playing = false, lastNow = 0, stopIdx = 0, showLabels = true;
  const cOf = c => START[c.phase] + c.p * DISP[c.phase];
  function fromC(c) { c = ((c % 1) + 1) % 1; for (const id of ['m', 'g2', 's', 'g1']) if (c >= START[id]) return { phase: id, p: Math.min(1, (c - START[id]) / DISP[id]) }; return { phase: 'g1', p: 0 }; }
  const phaseLabel = () => L.PHASE[cur.phase].name + (cur.phase === 'm' ? ' · ' + L.mStepAt(cur.p).tag.split(' and ')[0] : '');

  const wheel = $('wheel'), arcEls = {}, cpEls = {};
  function buildWheel() {
    const defs = se('defs'), mk = se('marker', { id: 'cce-arrow', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
    mk.append(se('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'currentColor' })); defs.append(mk); wheel.append(defs);
    wheel.append(se('circle', { cx: CX, cy: CY, r: R - 30, fill: 'none', stroke: 'var(--line)', 'stroke-width': 1 }));
    for (const id of ['g1', 's', 'g2', 'm']) {
      const g = se('g', { class: 'cce-arc', role: 'button', tabindex: '0', 'aria-label': L.PHASE[id].name + ': ' + L.PHASE[id].title + '. Select to see this phase.', 'data-phase': id });
      const a = pt(START[id] + 0.004, R), b = pt(START[id] + DISP[id] - 0.004, R), d = 'M' + a[0] + ' ' + a[1] + ' A' + R + ' ' + R + ' 0 0 1 ' + b[0] + ' ' + b[1];
      g.append(se('path', { d, class: 'cce-band', stroke: COLOR[id] }), se('path', { d, class: 'cce-focus', 'stroke-width': 54, fill: 'none' }));
      const mid = pt(START[id] + DISP[id] * (id === 'm' ? 0.3 : 0.5), R), t = se('text', { x: mid[0], y: mid[1] + 6, 'text-anchor': 'middle', class: 'cce-arc-label' }); t.textContent = L.PHASE[id].name; g.append(t);
      g.addEventListener('click', () => pick(id, id === 'g1' ? 0.4 : 0.5, true));
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.dispatchEvent(new Event('click')); } });
      wheel.append(g); arcEls[id] = g;
    }
    // G0 pod, with a dashed way out of G1 and a dashed way back in
    const o = pt(0.15, R + 24), p1 = [POD.x - POD.r + 2, POD.y + 14], q1 = pt(0.05, R + 24), p2 = [POD.x - 14, POD.y + POD.r - 2];
    wheel.append(se('path', { class: 'cce-flow', d: 'M' + o[0] + ' ' + o[1] + ' Q ' + (o[0] + 50) + ' ' + (o[1] - 40) + ' ' + p1[0] + ' ' + p1[1], 'marker-end': 'url(#cce-arrow)', style: 'color:var(--muted)' }));
    wheel.append(se('path', { class: 'cce-flow', d: 'M' + p2[0] + ' ' + p2[1] + ' Q ' + (q1[0] + 50) + ' ' + (q1[1] + 30) + ' ' + (q1[0] + 4) + ' ' + (q1[1] - 4), 'marker-end': 'url(#cce-arrow)', style: 'color:var(--muted)' }));
    const t1 = se('text', { x: o[0] + 42, y: o[1] - 44, class: 'cce-mute', 'font-size': 16, 'text-anchor': 'middle' }); t1.textContent = 'leaves'; wheel.append(t1);
    const t2 = se('text', { x: POD.x - 40, y: POD.y + POD.r + 36, class: 'cce-mute', 'font-size': 16, 'text-anchor': 'middle' }); t2.textContent = 'comes back at G1'; wheel.append(t2);
    const pod = se('g', { class: 'cce-pod', role: 'button', tabindex: '0', 'aria-label': 'G0: ' + L.PHASE.g0.title + '. Select to see this phase.' });
    pod.append(se('circle', { cx: POD.x, cy: POD.y, r: POD.r, class: 'cce-podc' }), se('circle', { cx: POD.x, cy: POD.y, r: POD.r + 4, class: 'cce-focus', fill: 'none' }));
    const pt0 = se('text', { x: POD.x, y: POD.y + 6, 'text-anchor': 'middle' }); pt0.textContent = 'G0'; pod.append(pt0);
    pod.addEventListener('click', () => pick('g0', 0.5, true)); pod.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pod.dispatchEvent(new Event('click')); } });
    wheel.append(pod); arcEls.g0 = pod;
    // checkpoints: red stop signs
    for (const [gate, c, n] of [['g1', 0.36, '1'], ['g2', 0.84, '2'], ['m', 0.92, '3']]) {
      const [x, y] = pt(c, R - 44), [x1, y1] = pt(c, R - 20), [x2, y2] = pt(c, R + 21); wheel.append(se('line', { x1, y1, x2, y2, stroke: '#b3261e', 'stroke-width': 4, 'stroke-linecap': 'round', 'pointer-events': 'none' })); const g = se('g', { class: 'cce-cp', role: 'button', tabindex: '0', 'aria-label': L.CHECKPOINT[gate].name + '. Select to try it in the Checkpoint Lab.' });
      const oct = (rr) => Array.from({ length: 8 }, (_, i) => (x + rr * Math.cos(Math.PI / 8 + i * Math.PI / 4)).toFixed(1) + ',' + (y + rr * Math.sin(Math.PI / 8 + i * Math.PI / 4)).toFixed(1)).join(' ');
      g.append(se('polygon', { points: oct(19), class: 'cce-stop' }), se('polygon', { points: oct(24), class: 'cce-focus' }));
      const tx = se('text', { x, y: y + 5, 'text-anchor': 'middle' }); tx.textContent = n; g.append(tx);
      g.addEventListener('click', () => goLab(gate)); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goLab(gate); } });
      wheel.append(g); cpEls[gate] = g;
    }
    const sx = 30, sy = 380, key = se('g'); const oct = Array.from({ length: 8 }, (_, i) => (sx + 9 * Math.cos(Math.PI / 8 + i * Math.PI / 4)).toFixed(1) + ',' + (sy + 9 * Math.sin(Math.PI / 8 + i * Math.PI / 4)).toFixed(1)).join(' ');
    key.append(se('polygon', { points: oct, fill: '#b3261e', stroke: '#fff', 'stroke-width': 1.5 }));
    const kt = se('text', { x: sx + 16, y: sy + 5, class: 'cce-mute', 'font-size': 16 }); kt.textContent = '1, 2, 3 = checkpoints. Select one to test it.'; key.append(kt); wheel.append(key);
    const tk = se('g', { class: 'cce-token', id: 'cce-token' }); tk.append(se('circle', { r: 14 }), se('text', { 'text-anchor': 'middle', y: 4 })); wheel.append(tk);
    const ctr = se('text', { x: CX, y: CY - 4, 'text-anchor': 'middle', class: 'cce-ink', 'font-size': 15, 'font-weight': 800, id: 'cce-wheel-centre' }), ctr2 = se('text', { x: CX, y: CY + 16, 'text-anchor': 'middle', class: 'cce-mute', 'font-size': 13, id: 'cce-wheel-centre2' });
    wheel.append(ctr, ctr2);
  }
  function drawWheel() {
    for (const id of ['g1', 's', 'g2', 'm']) { arcEls[id].classList.toggle('is-on', cur.phase === id); arcEls[id].classList.toggle('is-dim', cur.phase !== id); arcEls[id].setAttribute('aria-pressed', String(cur.phase === id)); }
    arcEls.g0.classList.toggle('is-on', cur.phase === 'g0'); arcEls.g0.setAttribute('aria-pressed', String(cur.phase === 'g0'));
    const tk = $('token'), [x, y] = cur.phase === 'g0' ? [POD.x, POD.y + POD.r + 20] : pt(cOf(cur), R + 34);
    tk.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); tk.querySelector('circle').setAttribute('fill', COLOR[cur.phase]);
    tk.querySelector('text').textContent = '';
    $('wheel-centre').textContent = 'You are here'; $('wheel-centre2').textContent = phaseLabel();
  }

  const scrub = $('scrub');
  function renderPhase() {
    const ph = L.PHASE[cur.phase], box = $('phase'); box.dataset.phase = cur.phase; box.textContent = '';
    const h = el('h3'); h.append(el('span', { class: 'cce-pill', 'data-phase': cur.phase }, ph.name), ' ' + ph.title); box.append(h, el('p', {}, ph.does));
    if (cur.phase === 's') { const n = Art.derive({ phase: 's', p: cur.p }).copied.filter(v => v >= 1).length; box.append(el('p', {}, 'Chromosomes copied so far: ' + n + ' of 4.')); }
    box.append(el('p', {}, 'What you see:')); const ul = el('ul'); ph.see.forEach(t => ul.append(el('li', {}, t))); box.append(ul);
    const ms = $('msteps'); ms.hidden = cur.phase !== 'm'; ms.textContent = '';
    if (cur.phase === 'm') {
      const now = L.mStepAt(cur.p);
      L.M_STEPS.forEach((m, i) => {
        const b = el('button', { type: 'button', class: 'cce-mstep', 'aria-pressed': String(m === now) }); b.append(el('strong', {}, (i + 1) + '. ' + m.name), el('small', {}, m.text), el('span', { class: 'cce-mtag' }, m.tag));
        b.addEventListener('click', () => pick('m', [0.125, 0.375, 0.625, 0.875][i], true)); ms.append(b);
      });
    }
    renderAhead();
    scrub.setAttribute('aria-valuetext', phaseLabel()); scrub.disabled = cur.phase === 'g0';
    if (cur.phase !== 'g0') scrub.value = Math.round(cOf(cur) * 1000);
  }
  function renderAhead() {
    const box = $('ahead'); box.textContent = '';
    const next = { g1: 'g1', s: 'g2', g2: 'g2', m: cur.p < 0.5 ? 'm' : null, g0: null }[cur.phase];
    if (next) {
      const cp = L.CHECKPOINT[next];
      box.append(el('p', {}, '🛑 Next stop: the ' + cp.name + '.'), el('p', {}, cp.asks), el('p', {}, 'To pass: ' + cp.needs));
      const b = el('button', { type: 'button', class: 'btn' }, 'Test this checkpoint in the lab'); b.addEventListener('click', () => goLab(next)); box.append(b);
    } else if (cur.phase === 'g0') box.append(el('p', {}, 'There are no checkpoints in G0. A cell that comes back to G1 has to pass them again before it divides.'));
    else box.append(el('p', {}, '✓ All three checkpoints are behind this cell. It divides into two new cells, and each one starts again at G1.'));
  }
  let phaseKey = '';
  function setCur(phase, p) {
    cur = { phase, p: Math.max(0, Math.min(1, p)) };
    const key = phase + (phase === 'm' ? L.mStepAt(cur.p).id + (cur.p < 0.5) : '') + (phase === 's' ? Art.derive({ phase: 's', p: cur.p }).copied.filter(v => v >= 1).length : '');
    if (key !== phaseKey) { phaseKey = key; renderPhase(); } else if (phase !== 'g0') { scrub.value = Math.round(cOf(cur) * 1000); scrub.setAttribute('aria-valuetext', phaseLabel()); }
    drawWheel(); redrawExplorer();
  }
  function mark(user) { if (!user) return; touch(); if (!s.viewed[cur.phase]) { s.viewed[cur.phase] = true; renderMeter(); renderEvidence(); renderSummary(); } save(); }
  function pick(phase, p, user) { setCur(phase, p); mark(user); stopIdx = nearestStop(); say(L.PHASE[phase].name + ': ' + L.PHASE[phase].title + '. ' + (phase === 'm' ? L.mStepAt(p).text : '')); }
  /* The stop closest to where the cell is now (so Next from the slider or from "two new cells" goes to the right place). */
  function nearestStop() { let best = 0, bd = 9; STOPS.forEach((x, i) => { const d = x[0] === cur.phase ? Math.abs(x[1] - cur.p) : 9; if (d < bd) { bd = d; best = i; } }); return best; }
  function stepStop(d) {
    if (cur.phase === 'g0') stopIdx = STOPS.length - 1; else stopIdx = nearestStop();
    stopIdx = (stopIdx + d + STOPS.length) % STOPS.length; const [ph, p] = STOPS[stopIdx];
    setCur(ph, p); mark(true);
    say(ph === 'm' && p === 1 ? 'Two new cells. Each one starts again in G1.' : L.PHASE[ph].name + ': ' + L.PHASE[ph].title + '. ' + (ph === 'm' ? L.mStepAt(p).text : ''));
  }
  function advance(now) {
    const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
    const prev = cur.phase; let c = cur.phase === 'g0' ? 0 : cOf(cur); c += dt / 28; const n = fromC(c); setCur(n.phase, n.p); if (n.phase !== prev) mark(true);
  }
  function redrawExplorer() { const sc = scenes[0]; if (sc) paint(sc); }
  function explorerState() { return { phase: cur.phase, p: cur.p, labels: showLabels ? labelsFor() : [], still: reduce.matches }; }
  function labelsFor() { const l = ['nucleus', 'chromosome', 'organelle', 'membrane']; if (cur.phase === 'g1') l.push('nutrient'); if (cur.phase === 'm') l.push('spindle', 'furrow'); return l; }
  function explorerAfter(out, st, w) {
    const lg = $('legend'); lg.textContent = ''; lg.hidden = w >= 620 || !out.anchors.length;
    out.anchors.forEach(a => { const li = el('li'); li.append(el('b', {}, String(a.n)), a.name); lg.append(li); });
    $('canvas').setAttribute('aria-label', Art.describe(st, L));
  }

  /* ---------- 2. Checkpoint Lab ---------- */
  const GATE_LABEL = { g1: 'G1 checkpoint', g2: 'G2 checkpoint', m: 'M checkpoint' };
  let gate = 'g1'; const lab = {}, resetN = { g1: 0, g2: 0, m: 0 };
  const startFor = g => L.startCell(g, L.mulberry(s.seed + L.GATE_IDS.indexOf(g) * 7919 + resetN[g] * 104729));
  const labCell = () => (lab[gate] = lab[gate] || startFor(gate));
  const NEXT_TXT = { g1: 'The cell moves into S phase and copies its DNA.', g2: 'The cell moves into M phase and starts to divide.', m: 'The chromosomes are pulled apart, and the cell pinches into two new cells.' };
  function renderGateTabs() {
    const box = $('gates'); box.textContent = '';
    L.CHECKPOINTS.forEach(cp => { const b = el('button', { type: 'button', class: 'cce-tab', 'aria-pressed': String(cp.id === gate) }, cp.name); if (s.gates[cp.id].passed) b.append(' ', el('span', { class: 'cce-tick', 'aria-label': 'passed' }, '✓')); b.addEventListener('click', () => { gate = cp.id; $('result').hidden = true; renderLab(); redraw(); say(cp.name + '.'); }); box.append(b); });
  }
  function labRow(label, count, max, inc, dec, incLabel, decLabel) {
    const row = el('div', { class: 'cce-row' }), minus = el('button', { type: 'button', class: 'btn', 'aria-label': decLabel }, '−'), plus = el('button', { type: 'button', class: 'btn', 'aria-label': incLabel }, '+');
    minus.disabled = count <= 0; plus.disabled = count >= max;
    minus.addEventListener('click', dec); plus.addEventListener('click', inc);
    row.append(el('span', { class: 'cce-row-name' }, label), minus, el('span', { class: 'cce-count', 'aria-live': 'off' }, String(count)), plus); return row;
  }
  function renderLab() {
    const cp = L.CHECKPOINT[gate], c = labCell(), box = $('build'); box.textContent = '';
    $('lab-title').textContent = cp.name; $('lab-asks').textContent = cp.asks;
    const change = (key, d, name) => { touch(); const max = key === 'chromosomes' || key === 'attached' ? 4 : L.MAX_MATERIAL; c[key] = Math.max(0, Math.min(max, c[key] + d)); $('result').hidden = true; renderLab(); redraw(); say(name + ': ' + c[key] + '.'); };
    if (gate === 'm') box.append(labRow('Spindle fibers attached', c.attached, 4, () => change('attached', 1, 'Attached'), () => change('attached', -1, 'Attached'), 'Attach a spindle fiber to another chromosome', 'Detach a spindle fiber from a chromosome'));
    if (gate === 'g2') box.append(labRow('Chromosomes copied', c.chromosomes, 4, () => change('chromosomes', 1, 'Copied'), () => change('chromosomes', -1, 'Copied'), 'Copy another chromosome', 'Remove a copied chromosome'));
    if (gate !== 'm') L.MATERIALS.forEach(m => box.append(labRow(m.id[0].toUpperCase() + m.id.slice(1), c[m.id], L.MAX_MATERIAL, () => change(m.id, 1, m.name), () => change(m.id, -1, m.name), m.add, 'Remove a ' + m.one)));
    if (gate !== 'm') {
      const row = el('div', { class: 'cce-row' }), b = el('button', { type: 'button', class: 'btn', 'aria-pressed': String(c.damaged) }, c.damaged ? 'Repair the DNA' : 'Damage the DNA');
      b.addEventListener('click', () => { touch(); c.damaged = !c.damaged; $('result').hidden = true; renderLab(); redraw(); say(c.damaged ? 'The DNA is damaged. p53 will notice.' : 'The DNA is repaired.'); });
      row.append(el('span', { class: 'cce-row-name' }, c.damaged ? '⚡ DNA is damaged' : 'DNA is undamaged'), b); box.append(row);
    }
    const r = L.checkGate(gate, c), ul = $('checklist'); ul.textContent = '';
    r.requirements.forEach(q => {
      const li = el('li', { 'data-ok': String(q.ok) }); li.append(el('span', { class: 'cce-mark', 'aria-hidden': 'true' }, q.ok ? '✓' : '○'), el('span', { class: 'sr-only' }, q.ok ? 'Done: ' : 'Not yet: '), el('span', {}, q.label), el('span', { class: 'cce-have' }, q.id === 'dna' ? (q.ok ? 'undamaged' : 'damaged') : q.have + ' of ' + q.need));
      ul.append(li);
    });
    $('try').textContent = 'Try the ' + cp.name;
    renderGateTabs();
  }
  function tryGate() {
    touch(); const c = labCell(), r = L.checkGate(gate, c), cp = L.CHECKPOINT[gate], box = $('result'); box.textContent = ''; box.hidden = false;
    if (r.pass) {
      s.gates[gate].passed = true; box.dataset.kind = 'pass';
      box.append(el('p', { class: 'cce-big' }, '✓ The gate opens!'), el('p', {}, NEXT_TXT[gate]), el('p', {}, 'Why it matters: ' + cp.why));
      say('The ' + cp.name + ' opens. ' + NEXT_TXT[gate]);
    } else {
      s.gates[gate].held = Math.min(99, s.gates[gate].held + 1); box.dataset.kind = 'hold';
      box.append(el('p', { class: 'cce-big' }, '✗ The cell is held.'), el('p', {}, r.message), el('p', {}, 'Fix it with the buttons, then try again.'));
      say(r.message);
    }
    renderGateTabs(); renderMeter(); renderEvidence(); renderSummary(); save();
  }

  /* ---------- 3. G0 ---------- */
  const TYPES = [
    { id: 'nerve', name: 'Nerve cell', note: 'Sends signals around the body.', in: 'The nerve cell leaves the cycle and rests in G0. It is doing its job of sending signals.', out: 'Nothing happens. A mature nerve cell has left the cycle for good. It stays in G0 and keeps working.', back: false },
    { id: 'liver', name: 'Liver cell', note: 'Cleans the blood and stores energy.', in: 'The liver cell leaves the cycle and rests in G0. It cleans blood and stores energy.', out: 'The body is injured and sends a signal. The liver cell comes back into the cycle at G1. It must pass the G1 checkpoint before it copies its DNA.', back: true },
    { id: 'skin', name: 'Skin basal cell', note: 'Replaces skin that wears off.', in: 'The skin cell leaves the cycle for a short rest in G0.', out: 'Skin loses cells all the time, so the signal comes quickly. The cell comes back into the cycle at G1 and divides often.', back: true }
  ];
  let g0Type = 'nerve'; const g0In = { nerve: false, liver: false, skin: false };
  function renderG0() {
    const box = $('cells'); box.textContent = '';
    TYPES.forEach(t => { const b = el('button', { type: 'button', class: 'cce-cell', 'aria-pressed': String(t.id === g0Type) }); b.append(el('strong', {}, t.name + (s.g0.cells[t.id] ? ' ✓' : '')), el('small', {}, t.note)); b.addEventListener('click', () => { g0Type = t.id; $('g0result').hidden = true; renderG0(); redraw(); say(t.name + ' selected.'); }); box.append(b); });
    const inG0 = g0In[g0Type]; $('g0-in').disabled = inG0; $('g0-out').disabled = !inG0;
    $('g0state').textContent = inG0 ? 'This cell is in G0 (resting).' : 'This cell is in G1 (in the cycle).';
  }
  $('g0-in').addEventListener('click', () => { touch(); const t = TYPES.find(x => x.id === g0Type); g0In[g0Type] = true; s.g0.sent = true; show(t.in); renderG0(); redraw(); renderMeter(); renderEvidence(); renderSummary(); save(); });
  $('g0-out').addEventListener('click', () => {
    touch(); const t = TYPES.find(x => x.id === g0Type); s.g0.cells[t.id] = true; if (t.back) { s.g0.back = true; g0In[t.id] = false; }
    show(t.out); renderG0(); redraw(); renderMeter(); renderEvidence(); renderSummary(); save();
  });
  function show(text) { const b = $('g0result'); b.hidden = false; b.dataset.kind = 'info'; b.textContent = ''; b.append(el('p', {}, text)); say(text); }

  /* ---------- 4. quiz ---------- */
  const quiz = L.makeQuiz(s.seed); let tr = { wrong: new Set(), seq: [], fb: null, tries: 0 }, viewQ = null;
  const doneQ = id => !!(s.quiz[id] && s.quiz[id].done);
  const firstOpen = () => quiz.findIndex(q => !doneQ(q.id));
  let quizScene = null;
  function renderQuiz() {
    const box = $('quiz'); box.textContent = ''; scenes.splice(3); quizScene = null;
    const idx = viewQ != null ? viewQ : firstOpen(), p = L.progress(s);
    if (idx < 0 || idx >= quiz.length) return renderQuizDone(box, p);
    const q = quiz[idx], pips = el('ol', { class: 'cce-pips', 'aria-label': 'Question ' + (idx + 1) + ' of ' + quiz.length });
    quiz.forEach((x, i) => { const li = el('li', { class: 'cce-pip', 'data-state': doneQ(x.id) ? 'done' : i === idx ? 'now' : 'todo', 'aria-label': 'Question ' + (i + 1) + (doneQ(x.id) ? ', done' : i === idx ? ', current' : '') }, doneQ(x.id) ? '✓' : String(i + 1)); pips.append(li); });
    box.append(pips, el('p', { class: 'cce-q', id: 'cce-q-text', tabindex: '-1' }, q.prompt));
    if (q.type === 'picture') {
      const cv = el('canvas', { class: 'cce-canvas cce-q-canvas', role: 'img', 'aria-label': 'A model cell. Work out the phase from the picture.' }); box.append(cv);
      quizScene = addScene(cv, () => Object.assign({ labels: [], still: true }, q.picture)); quizScene.live = false; requestAnimationFrame(() => paint(quizScene, 0));
    }
    const opts = el('div', { class: 'cce-opts', role: 'group', 'aria-label': 'Answers' }); box.append(opts);
    const fb = el('div', { class: 'cce-fb', role: 'group', 'aria-label': 'Feedback' }); fb.hidden = !tr.fb; box.append(fb);
    const next = el('button', { type: 'button', class: 'btn btn--primary' }, idx === quiz.length - 1 || quiz.slice(idx + 1).every(x => doneQ(x.id)) ? 'See your results →' : 'Next question →'); next.hidden = true; box.append(next);
    next.addEventListener('click', () => { viewQ = null; tr = { wrong: new Set(), seq: [], fb: null, tries: 0 }; renderQuiz(); $('q-text')?.focus(); });
    const showFb = (kind, lines) => { fb.hidden = false; fb.dataset.kind = kind; fb.textContent = ''; lines.forEach(t => fb.append(el('p', {}, t))); };
    const right = () => {
      const first = tr.tries === 0; s.quiz[q.id] = { done: true, tries: tr.tries, first }; touch();
      showFb('right', [(first ? '✓ Correct on the first try! ' : '✓ Correct! ') + q.explain]); next.hidden = false; next.focus();
      say('Correct. ' + q.explain); renderMeter(); renderEvidence(); renderSummary(); save();
      opts.querySelectorAll('button').forEach(b => { b.disabled = true; });
    };
    const wrong = () => { tr.tries++; showFb('wrong', ['✗ Not quite. Hint: ' + q.hint, 'Try again.']); say('Not quite. Hint: ' + q.hint); };
    if (q.type === 'order') {
      const seq = el('ol', { class: 'cce-seq', 'aria-label': 'Your order so far' }); box.insertBefore(seq, opts);
      const drawSeq = () => { seq.textContent = ''; tr.seq.forEach(id => seq.append(el('li', {}, '✓ ' + q.options.find(o => o.id === id).text.split(':')[0]))); };
      q.options.forEach(o => {
        const b = el('button', { type: 'button', class: 'cce-opt' }); b.append(el('span', { class: 'cce-g', 'aria-hidden': 'true' }, '○'), o.text);
        b.addEventListener('click', () => {
          if (tr.seq.includes(o.id)) return;
          if (o.id === q.answer[tr.seq.length]) { tr.seq.push(o.id); b.disabled = true; b.dataset.state = 'right'; b.firstChild.textContent = '✓'; drawSeq(); if (tr.seq.length === q.answer.length) right(); else say('Right. What comes next?'); }
          else { b.classList.remove('cce-shake'); void b.offsetWidth; b.classList.add('cce-shake'); wrong(); }
        });
        opts.append(b);
      });
      const reset = el('button', { type: 'button', class: 'btn' }, 'Start over'); reset.addEventListener('click', () => { tr.seq = []; tr.fb = null; renderQuiz(); }); box.append(reset);
      drawSeq();
    } else {
      q.options.forEach(o => {
        const b = el('button', { type: 'button', class: 'cce-opt' }); b.append(el('span', { class: 'cce-g', 'aria-hidden': 'true' }, '○'), o.text);
        if (tr.wrong.has(o.id)) { b.dataset.state = 'wrong'; b.disabled = true; b.firstChild.textContent = '✗'; }
        b.addEventListener('click', () => {
          if (o.id === q.answer) { b.dataset.state = 'right'; b.firstChild.textContent = '✓'; right(); }
          else { tr.wrong.add(o.id); b.dataset.state = 'wrong'; b.disabled = true; b.firstChild.textContent = '✗'; b.classList.add('cce-shake'); wrong(); }
        });
        opts.append(b);
      });
    }
  }
  function renderQuizDone(box, p) {
    const d = el('div', { class: 'cce-done' });
    d.append(el('div', { class: 'cce-trophy', 'aria-hidden': 'true' }, '🏆'), el('h3', { tabindex: '-1', id: 'cce-done-h' }, 'Round complete!'), el('p', {}, 'You got ' + p.first + ' of ' + p.quizTotal + ' right on the first try.'),
      el('p', {}, p.first === p.quizTotal ? 'A perfect round. You are ready for the cell cycle game.' : p.first >= 8 ? 'Strong work. You are ready for the cell cycle game.' : 'Good effort. Look back at the model above, then try the game.'));
    const ul = el('ul', { class: 'cce-review' }); quiz.forEach((q, i) => { const a = s.quiz[q.id] || {}, li = el('li'); li.append(el('span', {}, a.first ? '★' : '✓'), el('span', {}, (i + 1) + '. ' + q.prompt.replace(/ It has .*$/, '') + (a.first ? ' (first try)' : ' (' + plural(a.tries + 1, 'try', 'tries') + ')'))); ul.append(li); });
    d.append(ul); box.append(d);
  }

  /* ---------- progress, evidence, summary ---------- */
  function renderMeter() {
    const p = L.progress(s);
    $('meter').textContent = 'Progress: ' + p.done + ' of ' + p.total + ' parts done. Phases ' + p.viewed + '/' + p.viewedTotal + ' · Checkpoints ' + p.gates + '/' + p.gatesTotal + ' · G0 ' + p.g0cells + '/3 · Quiz ' + p.quizDone + '/' + p.quizTotal;
  }
  function renderEvidence() {
    const ul = $('ev-list'); ul.textContent = ''; const p = L.progress(s);
    const add = (h, t) => { const li = el('li'); li.append(el('strong', {}, h), el('span', {}, t)); ul.append(li); };
    L.CHECKPOINTS.forEach(cp => { const g = s.gates[cp.id]; add(cp.name + (g.passed ? ' ✓' : ''), (g.passed ? 'Passed. ' : 'Not passed yet. ') + 'Held ' + plural(g.held, 'time') + '. Needs: ' + cp.needs); });
    add('G0 cells', p.g0cells + ' of 3 cell types tried. ' + (s.g0.cells.nerve ? 'Nerve cells stay in G0. ' : '') + (s.g0.back ? 'Some G0 cells can come back at G1.' : ''));
    add('Quiz', p.quizDone + ' of ' + p.quizTotal + ' done, ' + p.first + ' right on the first try.');
  }
  function renderSummary() {
    const p = L.progress(s), left = [];
    if (!p.parts.phases) left.push('look at all five stages'); if (!p.parts.gates) left.push('pass all three checkpoints'); if (!p.parts.g0) left.push('try all three G0 cells'); if (!p.parts.quiz) left.push('finish the quiz'); if (!p.explained) left.push('write your explanation');
    $('summary').textContent = p.complete ? 'Everything is done. Preview or download your report to hand it in.' : 'Still to do: ' + left.join(', ') + '.';
  }

  /* ---------- explanation and report ---------- */
  const ta = $('explain'); ta.value = s.explain;
  ta.addEventListener('input', () => { touch(); s.explain = ta.value; renderMeter(); renderSummary(); save(); });
  ['At the ___ checkpoint, the cell checks ___. Without it, ___.', 'Checkpoints matter because a cell that divides with ___ would ___.', 'For example, if the DNA is damaged, the cell ___.'].forEach(text => {
    const b = el('button', { type: 'button', class: 'cce-starter', 'aria-label': 'Add starter: ' + text }, text);
    b.addEventListener('click', () => { ta.value = (ta.value.trim() ? ta.value.replace(/\s*$/, '') + ' ' : '') + text; ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })); say('Starter added to your answer.'); });
    $('starters').append(b);
  });
  function collectReport() {
    const p = L.progress(s), missing = [];
    if (!p.parts.phases) missing.push('Look at all five stages.'); if (!p.parts.gates) missing.push('Pass all three checkpoints.'); if (!p.parts.g0) missing.push('Try all three G0 cells.'); if (!p.parts.quiz) missing.push('Finish the quiz.'); if (!p.explained) missing.push('Write your explanation.');
    return {
      title: 'Cell Cycle Explorer', unit: 'OpenSciEd Biology B.3 · Lesson 3 warm-up',
      source: 'A simplified, simulated model with 4 chromosomes. Not real cell images or patient data.',
      status: !savable() ? 'recovery' : p.complete ? 'final' : 'draft', student: student(), missing,
      keyResults: [{ label: 'Stages viewed', value: p.viewed + ' of ' + p.viewedTotal }, { label: 'Checkpoints passed', value: p.gates + ' of ' + p.gatesTotal }, { label: 'G0 cell types tried', value: p.g0cells + ' of 3' }, { label: 'Quiz right on the first try', value: p.first + ' of ' + p.quizTotal }],
      sections: [
        { title: 'Checkpoint Lab', items: [{ type: 'table', title: 'What each checkpoint needs', columns: ['Checkpoint', 'What it needs', 'Times held', 'Passed'], rows: L.CHECKPOINTS.map(cp => [cp.name, cp.needs, String(s.gates[cp.id].held), s.gates[cp.id].passed ? 'Yes' : 'Not yet']) }] },
        { title: 'Quiz', items: [{ type: 'table', title: 'Questions', columns: ['Question', 'Result'], rows: quiz.map(q => { const a = s.quiz[q.id]; return [q.prompt, !a || !a.done ? 'Not done' : a.first ? 'Right on the first try' : 'Right after ' + plural(a.tries + 1, 'try', 'tries')]; }) }] },
        { title: 'My explanation', items: [{ type: 'text', text: s.explain.trim() || 'Not answered.' }] }
      ]
    };
  }
  if (preview) $('report').append(el('p', { class: 'cce-hint' }, 'Reports are off in teacher preview, so a preview cannot be handed in as student work.'));
  else window.OpenSciEdSubmission?.mount({ target: '#cce-report', filename: 'cell-cycle-explorer', collect: collectReport });

  /* ---------- wiring and start ---------- */
  function goLab(g) { gate = g; $('result').hidden = true; renderLab(); redraw(); document.getElementById('cce-h-lab').scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' }); say(L.CHECKPOINT[g].name + ' in the Checkpoint Lab.'); }
  $('next').addEventListener('click', () => stepStop(1)); $('back').addEventListener('click', () => stepStop(-1));
  scrub.addEventListener('input', () => { const n = fromC(scrub.value / 1000); setCur(n.phase, n.p); mark(true); });
  $('labels').addEventListener('change', e => { showLabels = e.target.checked; redraw(); });
  const playBtn = $('play');
  if (reduce.matches) { playBtn.disabled = true; $('motion-note').hidden = false; }
  playBtn.addEventListener('click', () => { playing = !playing; lastNow = performance.now(); playBtn.setAttribute('aria-pressed', String(playing)); playBtn.textContent = playing ? '❚❚ Pause' : '▶ Play'; if (cur.phase === 'g0') setCur('g1', 0); say(playing ? 'Playing the cell cycle.' : 'Paused.'); });
  $('try').addEventListener('click', tryGate);
  $('newcell').addEventListener('click', () => { touch(); resetN[gate]++; lab[gate] = startFor(gate); $('result').hidden = true; renderLab(); redraw(); say('A new cell is at the ' + L.CHECKPOINT[gate].name + '.'); });

  buildWheel();
  addScene($('canvas'), explorerState, explorerAfter);
  addScene($('lab-canvas'), () => { const c = labCell(); return { phase: gate === 'm' ? 'm' : gate, p: gate === 'm' ? 0.3 : 0.6, cell: c, gate, labels: [], still: reduce.matches, damaged: c.damaged }; }, (out, st) => $('lab-canvas').setAttribute('aria-label', Art.describe(st, L)));
  addScene($('g0-canvas'), () => g0In[g0Type] ? { phase: 'g0', p: 0.5, labels: [], still: true } : { phase: 'g1', p: 0.6, labels: [], still: true });
  renderPhase(); drawWheel(); renderLab(); renderG0(); renderQuiz(); renderMeter(); renderEvidence(); renderSummary();
  if (recovery) say('Saved work could not be opened in this tab. Use Preview report to keep a copy of new work.');
  requestAnimationFrame(() => { redraw(); requestAnimationFrame(loop); });
})();
