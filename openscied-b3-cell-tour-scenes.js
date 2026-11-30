/* Cell Tour drawings (SVG, drawn in code). Every scene draws what the content module says: the number of dividing
   cells and the gap width come from SCRAPE_DAYS; the microscope shows more ER in the pancreas cell, more
   mitochondria in the muscle cell and a spindle only in the dividing cell, matching SIGNAL and OBSERVE.
   No SVG filters (glow is layered strokes), so it renders the same in Safari. */
(function (root) {
  'use strict';
  const L = root.CellTourLogic;
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
  const f1 = n => Number(n).toFixed(1);

  /* ---------- small part icons (centered on 0,0, about 40 × 28) ---------- */
  const ICON = {
    nucleus: '<circle r="13" fill="#b39ddc" stroke="#4c3784" stroke-width="2.5"/><circle cx="3" cy="-3" r="5" fill="#4a3480"/>',
    'rough-er': '<g fill="none" stroke="#3f8a9c" stroke-width="3.5" stroke-linecap="round"><path d="M-15-9q15-8 30 0"/><path d="M-15 0q15-8 30 0"/><path d="M-15 9q15-8 30 0"/></g><g fill="#283a6b"><circle cx="-9" cy="-13" r="1.8"/><circle cx="3" cy="-14" r="1.8"/><circle cx="-6" cy="-4" r="1.8"/><circle cx="8" cy="-4" r="1.8"/><circle cx="0" cy="5" r="1.8"/></g>',
    golgi: '<g fill="none" stroke="#c0556f" stroke-width="3.5" stroke-linecap="round"><path d="M-12-12q9 12 0 24"/><path d="M-5-14q10 14 0 28"/><path d="M2-12q9 12 0 24"/><path d="M9-9q7 9 0 18"/></g>',
    centrosome: '<rect x="-12" y="-4" width="16" height="8" rx="2" fill="#55606f" stroke="#2c333d"/><rect x="2" y="-11" width="8" height="16" rx="2" fill="#6b7686" stroke="#2c333d"/>',
    mitochondrion: '<ellipse rx="17" ry="9" fill="#e98a62" stroke="#8a3518" stroke-width="2"/><path d="M-11 0q2-6 4 0t4 0 4 0 4 0 4 0" fill="none" stroke="#8a3518" stroke-width="1.6"/>',
    ribosome: '<g fill="#283a6b"><circle cx="-9" cy="-4" r="3"/><circle cx="0" cy="-7" r="3"/><circle cx="9" cy="-3" r="3"/><circle cx="-4" cy="5" r="3"/><circle cx="6" cy="6" r="3"/></g>',
    lysosome: '<circle r="10" fill="#f2d468" stroke="#86681a" stroke-width="2"/><g fill="#86681a"><circle cx="-3" cy="-2" r="1.5"/><circle cx="3" cy="1" r="1.5"/><circle cx="-1" cy="4" r="1.5"/></g>',
    membrane: '<path d="M-18 6q18-16 36 0" fill="none" stroke="#9a6235" stroke-width="5"/><path d="M-18 6q18-16 36 0" fill="none" stroke="#f2d2a9" stroke-width="1.5"/><path d="M0-6v-6m0 0l-4-4m4 4l4-4" fill="none" stroke="#2f6f5e" stroke-width="2.2" stroke-linecap="round"/>',
    'cell-wall': '<rect x="-16" y="-12" width="32" height="24" rx="2" fill="none" stroke="#5c8a2e" stroke-width="4.5"/><rect x="-16" y="-12" width="32" height="24" rx="2" fill="none" stroke="#b8d98c" stroke-width="1.4"/>',
    chloroplast: '<ellipse rx="17" ry="9" fill="#6fbf4e" stroke="#2f6b1f" stroke-width="2"/><g fill="#2f6b1f"><rect x="-10" y="-4" width="5" height="8" rx="1"/><rect x="-2" y="-4" width="5" height="8" rx="1"/><rect x="6" y="-4" width="5" height="8" rx="1"/></g>',
    'central-vacuole': '<path d="M-16-4q2-10 14-9t17 6q2 10-8 13t-18-1q-7-3-5-9Z" fill="#cfe9f7" stroke="#4d87ad" stroke-width="2"/>'
  };
  const icon = (id, x, y, scale = 1) => { const g = sv('g', { transform: `translate(${f1(x)} ${f1(y)}) scale(${scale})` }); g.innerHTML = ICON[id] || ''; return g; };
  const iconSvg = id => `<svg viewBox="-22 -16 44 32" aria-hidden="true" focusable="false">${ICON[id] || ''}</svg>`;

  /* ---------- 1. the healing scrape ---------- */
  // Cells in rows; the gap in the middle closes over the days. Dividing cells are chosen next to the gap, so the
  // drawing always shows exactly SCRAPE_DAYS[d].dividing dividing cells.
  function scrape(svgEl, d) {
    const day = L.SCRAPE_DAYS[d], W = 600, H = 340, cx = 300, cy = 170, R = 160;
    svgEl.replaceChildren();
    const defs = sv('defs'); defs.innerHTML = `<clipPath id="ct-scope-clip"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath>
      <radialGradient id="ct-scope-vig" cx=".5" cy=".5" r=".5"><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>`;
    svgEl.append(defs, sv('rect', { x: 0, y: 0, width: W, height: H, fill: '#1c2420', rx: 14 }));
    const field = sv('g', { 'clip-path': 'url(#ct-scope-clip)' }); svgEl.append(field);
    field.append(sv('rect', { x: cx - R, y: cy - R, width: R * 2, height: R * 2, fill: '#f6e3ea' }));
    const gapL = cx - day.gap / 2, gapR = cx + day.gap / 2;
    if (day.gap > 0) {
      field.append(sv('rect', { x: gapL, y: cy - R, width: day.gap, height: R * 2, fill: '#f0cfa8' }));
      for (let i = 0; i < 26; i++) field.append(sv('circle', { cx: f1(gapL + ((i * 37) % Math.max(1, day.gap))), cy: f1(cy - R + ((i * 53) % (R * 2))), r: 2.2, fill: '#c9786a', opacity: .55 }));
    }
    const cells = [];
    for (let row = 0; row < 11; row++) {
      const y = cy - R + 18 + row * 30, off = row % 2 ? 17 : 0;
      for (let x = cx - R + 10 + off; x < cx + R; x += 34) {
        if (x > gapL - 12 && x < gapR + 12) continue;
        cells.push({ x, y, edge: Math.min(Math.abs(x - gapL), Math.abs(x - gapR)) });
      }
    }
    // The dividing cells: nearest the gap edges, alternating sides, in a fixed order.
    // Only cells fully inside the round field can be counted, so the count on screen always matches the data.
    const inView = c => Math.hypot(c.x - cx, c.y - cy) < R - 20;
    const near = cells.filter(inView).sort((a, b) => a.edge - b.edge || a.y - b.y || a.x - b.x);
    const pick = new Set(near.filter((c, i) => i % 2 === 0).slice(0, day.dividing));
    for (const c of cells) {
      const g = sv('g', { transform: `translate(${c.x} ${c.y})` });
      g.append(sv('ellipse', { rx: 16, ry: 13, fill: pick.has(c) ? '#f3c6d6' : '#efd2dd', stroke: '#b9879a', 'stroke-width': 1.4 }));
      if (pick.has(c)) {
        g.append(sv('ellipse', { rx: 16, ry: 13, fill: 'none', stroke: '#6e3a8a', 'stroke-width': 2.2 }));
        for (let k = -1; k <= 1; k++) g.append(sv('path', { d: `M${k * 5 - 3} -6l6 12m0 -12l-6 12`, stroke: '#3b2163', 'stroke-width': 2, 'stroke-linecap': 'round' }));
      } else g.append(sv('ellipse', { cx: 1, cy: 0, rx: 6, ry: 5, fill: '#7d5ba6', opacity: .85 }));
      field.append(g);
    }
    field.append(sv('circle', { cx, cy, r: R, fill: 'url(#ct-scope-vig)' }));
    svgEl.append(sv('circle', { cx, cy, r: R, fill: 'none', stroke: '#0d1210', 'stroke-width': 6 }));
    const t = (x, y, s, a = {}) => { const e = sv('text', { x, y, fill: '#f3efe6', 'font-size': 18, 'font-weight': 700, ...a }); e.textContent = s; svgEl.append(e); };
    t(24, 40, 'Day ' + day.day);
    t(24, 64, day.dividing + ' dividing', { 'font-size': 15, 'font-weight': 600 });
    svgEl.append(sv('path', { d: 'M486 300h80', stroke: '#f3efe6', 'stroke-width': 4 }));
    t(486, 324, '50 µm', { 'font-size': 14, 'font-weight': 600 });
    if (day.gap > 0) {
      svgEl.append(sv('path', { d: `M${f1(gapL)} 26h${f1(day.gap)}`, stroke: '#f3efe6', 'stroke-width': 2 }));
      svgEl.append(sv('path', { d: `M${f1(gapL)} 20v12M${f1(gapR)} 20v12`, stroke: '#f3efe6', 'stroke-width': 2 }));
      t(cx, 18, 'gap', { 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600 });
    }
    return { dividingDrawn: pick.size };
  }

  /* ---------- 2. model builder ---------- */
  const MC = { cx: 240, cy: 200, rx: 225, ry: 172, nr: 52, near: 106 };
  // Wide layout: the 'not in an animal cell' box sits beside the cell. Compact (phones): below it, so text stays readable.
  const BINS = { wide: { x: 494, y: 34, w: 136, h: 332 }, compact: { x: 15, y: 388, w: 450, h: 150 } };
  const VIEW = { wide: '0 0 640 400', compact: '0 0 480 550' };
  const slotsFor = compact => {
    const BIN = BINS[compact ? 'compact' : 'wide'];
    const p = (r, a) => [MC.cx + r * Math.cos(a * Math.PI / 180), MC.cy + r * Math.sin(a * Math.PI / 180)];
    const e = (sx, sy, a) => [MC.cx + MC.rx * sx * Math.cos(a * Math.PI / 180), MC.cy + MC.ry * sy * Math.sin(a * Math.PI / 180)];
    return {
      center: [[MC.cx, MC.cy], [MC.cx - 20, MC.cy - 16], [MC.cx + 20, MC.cy + 16]],
      near: [-50, 10, 70, 130, 190, 250, 310].map(a => p(80, a)),
      // Slots avoid the top and bottom, where the zone labels sit.
      cyto: [-15, 20, 50, 130, 160, 200, -65, 235, -115, 0, 180].map(a => e(.74, .74, a)),
      edge: [-130, -50, 45, 90, 135, 180, 230, 0].map(a => e(1, 1, a)),
      // One column with the name beside each small icon, so long names never collide.
      none: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => compact ? [BIN.x + 24 + (i % 3) * 148, BIN.y + 54 + Math.floor(i / 3) * 26] : [BIN.x + 22, BIN.y + 66 + i * 26])
    };
  };
  const SLOTS_BY = { wide: slotsFor(false), compact: slotsFor(true) };
  function model(svgEl, placed, opts = {}) {
    svgEl.replaceChildren();
    const mode = opts.compact ? 'compact' : 'wide', BIN = BINS[mode], SLOTS = SLOTS_BY[mode];
    svgEl.setAttribute('viewBox', VIEW[mode]); svgEl.classList.toggle('is-compact', !!opts.compact);
    const zone = (id, shape, label) => {
      const g = sv('g', { class: 'ct-zone' + (opts.target === id ? ' is-target' : ''), 'data-zone': id, role: 'button', tabindex: '0',
        'aria-label': 'Place here: ' + L.ZONES.find(z => z.id === id).name });
      g.append(shape); if (label) g.append(label); svgEl.append(g); return g;
    };
    const label = (x, y, s) => { const t = sv('text', { x, y, 'text-anchor': 'middle', class: 'ct-zone-label' }); t.textContent = s; return t; };
    zone('cyto', sv('ellipse', { cx: MC.cx, cy: MC.cy, rx: MC.rx - 14, ry: MC.ry - 14, class: 'ct-zone-cyto' }), label(MC.cx, MC.cy + MC.ry - 30, 'Cytoplasm'));
    zone('edge', sv('ellipse', { cx: MC.cx, cy: MC.cy, rx: MC.rx, ry: MC.ry, class: 'ct-zone-edge' }), label(MC.cx, MC.cy - MC.ry + 30, 'Outer edge'));
    zone('near', sv('circle', { cx: MC.cx, cy: MC.cy, r: MC.near, class: 'ct-zone-near' }), label(MC.cx, MC.cy - MC.near + 18, 'Next to the nucleus'));
    zone('center', sv('circle', { cx: MC.cx, cy: MC.cy, r: MC.nr, class: 'ct-zone-center' }), label(MC.cx, MC.cy + 6, placed && Object.values(placed).includes('center') ? '' : 'Center'));
    zone('none', sv('rect', { x: BIN.x, y: BIN.y, width: BIN.w, height: BIN.h, rx: 14, class: 'ct-zone-none' }), (() => { const g = sv('g'); if (opts.compact) g.append(label(BIN.x + BIN.w / 2, BIN.y + 26, 'Not in an animal cell')); else { g.append(label(BIN.x + BIN.w / 2, BIN.y + 22, 'Not in an')); g.append(label(BIN.x + BIN.w / 2, BIN.y + 40, 'animal cell')); } return g; })());
    // Placed parts, laid out in each zone's slots so they never overlap.
    const used = {};
    for (const t of L.TOKENS) {
      const z = placed[t.id]; if (!z) continue;
      const i = used[z] = (used[z] || 0) + 1, slot = SLOTS[z][(i - 1) % SLOTS[z].length];
      const g = sv('g', { class: 'ct-placed', 'data-token': t.id });
      const bin = z === 'none';
      g.append(icon(t.id, slot[0], bin ? slot[1] : slot[1] - 6, z === 'center' && t.id === 'nucleus' ? 1.6 : bin ? .6 : 1));
      const name = sv('text', bin ? { x: f1(slot[0] + 18), y: f1(slot[1] + 4), 'text-anchor': 'start', class: 'ct-placed-label ct-placed-label--bin' } : { x: f1(slot[0]), y: f1(slot[1] + 22), 'text-anchor': 'middle', class: 'ct-placed-label' });
      name.textContent = t.name.replace('Large central vacuole', 'Central vacuole');
      g.append(name);
      if (opts.check) {
        const ok = L.tokenRight(t.id, z);
        const m = sv('text', bin ? { x: f1(slot[0] - 18), y: f1(slot[1] + 5), class: 'ct-mark ' + (ok ? 'is-good' : 'is-bad') } : { x: f1(slot[0] + 20), y: f1(slot[1] - 12), class: 'ct-mark ' + (ok ? 'is-good' : 'is-bad') }); m.textContent = ok ? '✓' : '✗';
        g.append(m);
      }
      svgEl.append(g);
    }
  }

  /* ---------- 3. microscope ---------- */
  const STAIN_COLOR = { dna: '#5b9bff', er: '#4fe08f', mito: '#ff5d5d', tubule: '#ffd84a' };
  function shapes(cell) {
    const s = { outline: [], dna: [], er: [], mito: [], tubule: [], granule: [] };
    if (cell === 'pancreas') {
      s.outline.push({ d: 'M160 330L440 330L380 82L220 82Z' });
      s.dna.push({ circle: [300, 288, 30] });
      for (let i = 0; i < 10; i++) { const y = 316 - i * 11, w = 120 - i * 5; s.er.push({ d: `M${300 - w} ${y}q${w / 2} -10 ${w} 0t${w} 0` }); }
      for (let i = 0; i < 7; i++) s.granule.push({ circle: [252 + (i % 4) * 30, 112 + Math.floor(i / 4) * 26, 9] });
      [[210, 250], [392, 250], [236, 190], [360, 188]].forEach(([x, y]) => s.mito.push({ ellipse: [x, y, 11, 5, 20] }));
      [[300, 258, 280, 120], [300, 258, 320, 118], [300, 258, 250, 160]].forEach(([a, b, c, d]) => s.tubule.push({ d: `M${a} ${b}L${c} ${d}` }));
    } else if (cell === 'muscle') {
      s.outline.push({ d: 'M70 140h460q14 0 14 14v92q0 14-14 14H70q-14 0-14-14v-92q0-14 14-14Z' });
      [150, 300, 450].forEach(x => s.dna.push({ ellipse: [x, 150, 26, 6, 0] }));
      for (let r = 0; r < 4; r++) for (let x = 84 + (r % 2) * 11; x < 530; x += 22) s.mito.push({ ellipse: [x, 172 + r * 24, 7, 4, 0] });
      s.er.push({ d: 'M80 184q120-10 240 0t200 0' }, { d: 'M80 232q140 10 260 0t180 0' });
      [176, 208, 240].forEach(y => s.tubule.push({ d: `M72 ${y}H528` }));
    } else {
      s.outline.push({ circle: [300, 200, 122] });
      for (let i = 0; i < 8; i++) s.dna.push({ x: [300, 134 + i * 19] });
      [[190, 200], [410, 200]].forEach(([x, y]) => { s.tubule.push({ centro: [x, y] }); for (let i = 0; i < 8; i++) s.tubule.push({ d: `M${x} ${y}L${x < 300 ? 294 : 306} ${134 + i * 19}` }); for (const a of [150, 180, 210]) s.tubule.push({ d: `M${x} ${y}l${(x < 300 ? -1 : 1) * 46 * Math.abs(Math.cos(a * Math.PI / 180))} ${46 * Math.sin(a * Math.PI / 180)}` }); });
      s.er.push({ d: 'M214 120q40-24 86-22' }, { d: 'M386 280q-40 24-86 22' });
      [[236, 270], [364, 128], [252, 118], [356, 282]].forEach(([x, y]) => s.mito.push({ ellipse: [x, y, 10, 5, 30] }));
    }
    return s;
  }
  function micro(svgEl, cell, stain) {
    const cx = 300, cy = 200, R = 190, fluo = stain !== 'bright';
    svgEl.replaceChildren();
    const defs = sv('defs'); defs.innerHTML = `<clipPath id="ct-micro-clip"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath>`;
    svgEl.append(defs, sv('rect', { x: 0, y: 0, width: 600, height: 400, rx: 14, fill: '#121614' }));
    const g = sv('g', { 'clip-path': 'url(#ct-micro-clip)' }); svgEl.append(g);
    g.append(sv('circle', { cx, cy, r: R, fill: fluo ? '#04060a' : '#eeeae0' }));
    const s = shapes(cell);
    const draw = (item, a) => {
      if (item.d) return sv('path', { d: item.d, fill: 'none', ...a });
      if (item.circle) return item.circle[2] ? sv('circle', { cx: item.circle[0], cy: item.circle[1], r: item.circle[2], ...a }) : null;
      if (item.ellipse) { const [x, y, rx, ry, rot] = item.ellipse; return sv('ellipse', { cx: x, cy: y, rx, ry, transform: `rotate(${rot} ${x} ${y})`, ...a }); }
      if (item.x) { const [x, y] = item.x; return sv('path', { d: `M${x - 9} ${y - 6}l18 12m0 -12l-18 12`, fill: 'none', 'stroke-linecap': 'round', ...a }); }
      if (item.centro) { const [x, y] = item.centro; return sv('rect', { x: x - 6, y: y - 6, width: 12, height: 12, rx: 3, ...a }); }
      return null;
    };
    const add = (list, a) => list.forEach(it => { const e = draw(it, a); if (e) g.append(e); });
    if (!fluo) {
      add(s.outline, { fill: '#f7e9dc', stroke: '#8a7462', 'stroke-width': 2.5 });
      add(s.granule, { fill: '#cfb48f', stroke: '#8a7462', 'stroke-width': 1 });
      add(s.dna, { fill: '#cbb8d6', stroke: '#7a6688', 'stroke-width': 2 });
      add(s.er, { stroke: '#b9a99a', 'stroke-width': 1.4 });
      add(s.mito, { fill: '#e6c2b0', stroke: '#9c7d6c', 'stroke-width': 1 });
      if (cell === 'muscle') for (let x = 80; x < 530; x += 12) g.append(sv('path', { d: `M${x} 158v86`, stroke: '#d8c4b6', 'stroke-width': 1 }));
    } else {
      add(s.outline, { fill: 'none', stroke: '#2a3330', 'stroke-width': 2 });
      const color = STAIN_COLOR[stain], list = s[stain] || [];
      const filled = stain === 'dna' || stain === 'mito';
      add(list, { fill: filled ? color : 'none', 'fill-opacity': filled ? .35 : 0, stroke: color, 'stroke-width': stain === 'tubule' ? 7 : 8, opacity: .22, 'stroke-linecap': 'round' });
      add(list, { fill: filled ? color : 'none', 'fill-opacity': filled ? .9 : 0, stroke: color, 'stroke-width': stain === 'tubule' ? 2 : 2.6, 'stroke-linecap': 'round' });
    }
    svgEl.append(sv('circle', { cx, cy, r: R, fill: 'none', stroke: '#0b0d0c', 'stroke-width': 8 }));
    const t = sv('text', { x: 20, y: 34, fill: '#f3efe6', 'font-size': 17, 'font-weight': 700 });
    t.textContent = L.CELLS.find(c => c.id === cell).name + ' · ' + L.STAINS.find(x => x.id === stain).name;
    svgEl.append(t);
  }

  /* ---------- 5. what if one part stops working? ---------- */
  function sim(svgEl, id, t) {
    svgEl.replaceChildren();
    svgEl.append(sv('rect', { x: 0, y: 0, width: 640, height: 360, rx: 14, class: 'ct-sim-bg' }));
    const txt = (x, y, s, cls = 'ct-sim-text', a = {}) => { const e = sv('text', { x, y, class: cls, ...a }); e.textContent = s; svgEl.append(e); return e; };
    const cellAt = (x, y, sx = 1, opt = {}) => {
      const g = sv('g', { transform: `translate(${x} ${y}) scale(${sx})` });
      g.append(sv('ellipse', { rx: 150, ry: 115, fill: '#f6e2c6', stroke: '#9a6235', 'stroke-width': 6 }));
      if (!opt.noNucleus) { g.append(sv('circle', { cx: -20, cy: 0, r: 44, fill: '#c7b4e6', stroke: '#4c3784', 'stroke-width': 3 })); g.append(sv('circle', { cx: -12, cy: -8, r: 12, fill: '#4a3480' })); }
      svgEl.append(g); return g;
    };
    const meter = (y, label, value, unit = '%') => {
      txt(410, y, label, 'ct-sim-label');
      svgEl.append(sv('rect', { x: 410, y: y + 8, width: 200, height: 16, rx: 8, class: 'ct-meter-bg' }));
      svgEl.append(sv('rect', { x: 410, y: y + 8, width: f1(Math.max(0, Math.min(1, value)) * 200), height: 16, rx: 8, class: 'ct-meter' }));
      txt(612, y, unit === '' ? '' : Math.round(value * 100) + unit, 'ct-sim-label', { 'text-anchor': 'end' });
    };
    const off = (x, y, s) => { svgEl.append(sv('circle', { cx: x, cy: y, r: 15, class: 'ct-off-dot' })); txt(x, y + 6, '✗', 'ct-off-x', { 'text-anchor': 'middle' }); if (s) txt(x, y + 34, s, 'ct-sim-small', { 'text-anchor': 'middle' }); };
    let readout = '';
    // Before a run: show the change, but no results, so the prediction is not given away.
    if (t < 0) {
      const w = L.WHATIF.find(x => x.id === id);
      cellAt(200, 180);
      const at = { ribosome: [300, 140], centrosome: [300, 250], mitochondrion: [296, 112], receptor: [200, 58] }[id];
      off(at[0], at[1], { ribosome: 'ribosomes', centrosome: 'centrosome', mitochondrion: 'mitochondria', receptor: 'receptor stuck on' }[id]);
      txt(410, 150, 'Make a prediction,', 'ct-sim-label'); txt(410, 176, 'then press Run it.', 'ct-sim-label');
      return w.label + '. Make a prediction, then press Run it.';
    }
    if (id === 'ribosome') {
      const split = t >= .7;
      if (!split) { const g = cellAt(200, 180); [[70, -50], [90, -30], [60, 40], [100, 50], [80, 10]].forEach(([x, y]) => g.append(sv('circle', { cx: x, cy: y, r: 5, fill: '#9aa0a8' }))); off(300, 140, 'ribosomes off'); }
      else { cellAt(120, 180, .62); cellAt(285, 180, .62); }
      const damage = t >= .35;
      const stars = split ? [[107, 180], [272, 180]] : (damage ? [[180, 180]] : []);
      stars.forEach(([x, y]) => { svgEl.append(sv('path', { d: `M${x} ${y - 14}l4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1Z`, class: 'ct-damage' })); });
      if (damage && !split) txt(150, 320, 'DNA damage', 'ct-sim-small');
      meter(60, 'Proteins made', 0); meter(120, 'p53 present', 0);
      txt(410, 200, 'Cells: ' + (split ? 2 : 1), 'ct-sim-big');
      if (split) txt(410, 232, 'Damage passed on', 'ct-sim-label');
      readout = `Ribosomes off. Proteins made: 0%. p53: 0%. ${damage ? 'DNA damage appears. ' : ''}Cells: ${split ? 2 : 1}${split ? '. Both new cells carry the damage.' : '.'}`;
    } else if (id === 'centrosome') {
      const phase = t < .4 ? 0 : t < .7 ? 1 : 2;
      if (phase < 2) {
        cellAt(200, 180, 1, { noNucleus: true });
        const pole = [92, 180]; svgEl.append(sv('rect', { x: pole[0] - 7, y: pole[1] - 7, width: 14, height: 14, rx: 3, fill: '#55606f' }));
        off(310, 110, 'second centrosome missing');
        for (let i = 0; i < 8; i++) {
          const y = 120 + i * 17, left = i < 5, x = phase === 0 ? 200 : (left ? 140 : 262);
          svgEl.append(sv('path', { d: `M${pole[0]} ${pole[1]}L${x} ${y}`, stroke: '#e0b52f', 'stroke-width': 1.5, opacity: .8 }));
          svgEl.append(sv('path', { d: `M${x - 7} ${y - 5}l14 10m0 -10l-14 10`, stroke: '#3b2163', 'stroke-width': 3, 'stroke-linecap': 'round' }));
        }
      } else {
        cellAt(118, 180, .62, { noNucleus: true }); cellAt(292, 180, .62, { noNucleus: true });
        for (let i = 0; i < 5; i++) svgEl.append(sv('path', { d: `M${98 + (i % 3) * 16} ${160 + Math.floor(i / 3) * 26}l12 9m0 -9l-12 9`, stroke: '#3b2163', 'stroke-width': 3, 'stroke-linecap': 'round' }));
        for (let i = 0; i < 3; i++) svgEl.append(sv('path', { d: `M${278 + i * 16} 172l12 9m0 -9l-12 9`, stroke: '#3b2163', 'stroke-width': 3, 'stroke-linecap': 'round' }));
        txt(118, 268, '5 chromosomes', 'ct-sim-small', { 'text-anchor': 'middle' }); txt(292, 268, '3 chromosomes', 'ct-sim-small', { 'text-anchor': 'middle' });
      }
      txt(410, 80, 'Should be:', 'ct-sim-label'); txt(410, 112, '4 and 4', 'ct-sim-big');
      txt(410, 170, 'Got:', 'ct-sim-label'); txt(410, 202, phase === 2 ? '5 and 3' : '…', 'ct-sim-big');
      readout = phase === 2 ? 'One centrosome. The chromosomes split unevenly: 5 in one new cell and 3 in the other, instead of 4 and 4.' : 'One centrosome. The spindle forms from one side only.';
    } else if (id === 'mitochondrion') {
      const atp = Math.max(.05, 1 - t * .95);
      const g = cellAt(200, 180);
      [[60, -60, 20], [-110, 50, -20], [90, 60, 10]].forEach(([x, y, r]) => g.append(sv('ellipse', { cx: x, cy: y, rx: 22, ry: 10, transform: `rotate(${r} ${x} ${y})`, fill: '#c9c3bd', stroke: '#8f8780', 'stroke-width': 2 })));
      off(296, 112, 'mitochondria off');
      const moved = 90 * Math.min(t, .45);
      [[110, 240], [130, 120]].forEach(([x, y], i) => svgEl.append(sv('circle', { cx: f1(x + moved + i * 20), cy: y, r: 8, fill: '#9fd8cc', stroke: '#3d8072', 'stroke-width': 1.6 })));
      meter(60, 'ATP (usable energy)', atp);
      txt(410, 150, 'Transport:', 'ct-sim-label'); txt(410, 182, t < .45 ? 'slowing' : 'stopped', 'ct-sim-big');
      readout = `Mitochondria off. ATP ${Math.round(atp * 100)}%. Transport ${t < .45 ? 'is slowing' : 'has stopped'}.`;
    } else if (id === 'receptor') {
      const n = t < .25 ? 1 : t < .5 ? 2 : t < .75 ? 4 : 8;
      const pos = { 1: [[200, 180]], 2: [[130, 180], [270, 180]], 4: [[120, 120], [270, 120], [120, 250], [270, 250]], 8: [[90, 110], [180, 100], [270, 110], [340, 140], [90, 250], [180, 260], [270, 250], [340, 220]] }[n];
      const sc = { 1: 1, 2: .55, 4: .42, 8: .3 }[n];
      pos.forEach(([x, y]) => {
        const g = cellAt(x, y, sc);
        const r = sv('path', { d: 'M0 -110v-16m0 0l-10-12m10 12l10-12', fill: 'none', class: 'ct-receptor-on', 'stroke-width': 7, 'stroke-linecap': 'round' }); g.append(r);
      });
      txt(410, 70, 'Growth signal:', 'ct-sim-label'); txt(410, 102, 'none', 'ct-sim-big');
      txt(410, 160, 'Receptor:', 'ct-sim-label'); txt(410, 192, 'stuck ON', 'ct-sim-big');
      txt(410, 250, 'Cells:', 'ct-sim-label'); txt(410, 282, String(n), 'ct-sim-big');
      readout = `Receptor stuck on with no growth signal. Cells: ${n}.`;
    }
    return readout;
  }

  root.CellTourScenes = { scrape, model, micro, sim, iconSvg, ICON };
})(typeof window !== 'undefined' ? window : globalThis);
