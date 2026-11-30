/* Cell Tour drawings (SVG, drawn in code). Every scene draws what the content module says: the number of dividing
   cells and the gap width come from SCRAPE_DAYS; the microscope shows more ER in the pancreas cell, more
   mitochondria in the muscle cell and a spindle only in the dividing cell, matching SIGNAL and OBSERVE.
   The model and what-if scenes are SVG with no filters; the scrape and microscope are canvas micrographs. */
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

  /* ---------- canvas micrographs (the scrape and the stains) ----------
     Drawn on canvas so they can look like real microscope images: a phase-contrast look for living cells (grey
     substrate, bright halos at cell edges, dark nuclei with nucleoli; cells round up and turn bright when they
     divide) and an immunofluorescence look for stains (black background, glowing signal). Seeded random numbers
     keep every picture identical each time it is drawn. Glow uses canvas shadows, which Safari supports. */
  const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const fontFamily = () => { try { return getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif'; } catch (_) { return 'system-ui, sans-serif'; } };
  const redraws = new WeakMap(); let resizer = null;
  // Size the backing store for devicePixelRatio and draw in logical units. Redraw when the canvas changes width.
  function prep(canvas, W, H, redraw) {
    redraws.set(canvas, redraw);
    if (!resizer && typeof ResizeObserver === 'function') resizer = new ResizeObserver(list => list.forEach(e => {
      const w = Math.round(e.contentRect.width); if (w && w !== e.target._ctW) redraws.get(e.target)?.();
    }));
    resizer?.observe(canvas);
    const cssW = Math.round(canvas.clientWidth) || W, dpr = Math.min(root.devicePixelRatio || 1, 3);
    canvas._ctW = Math.round(canvas.clientWidth);
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssW * H / W * dpr);
    const ctx = canvas.getContext && canvas.getContext('2d'); if (!ctx) return null;
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.k = canvas.width / W; // device pixels per logical unit, for shadow blur
    return ctx;
  }
  // A closed, smoothly rounded path through polygon corners.
  function smooth(path, pts) {
    const n = pts.length, mid = i => { const a = pts[(i + n) % n], b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    const m0 = mid(-1); path.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const m = mid(i); path.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
    path.closePath(); return path;
  }
  // Keep the part of a polygon on the near side of the line n·p = c.
  function clipHalf(poly, nx, ny, c) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const A = poly[i], B = poly[(i + 1) % poly.length], da = nx * A[0] + ny * A[1] - c, db = nx * B[0] + ny * B[1] - c;
      if (da <= 0) out.push(A);
      if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); out.push([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])]); }
    }
    return out;
  }
  const centroid = poly => poly.reduce((a, p) => [a[0] + p[0] / poly.length, a[1] + p[1] / poly.length], [0, 0]);
  const inset = (poly, d) => { const c = centroid(poly); return poly.map(p => { const dx = p[0] - c[0], dy = p[1] - c[1], len = Math.hypot(dx, dy) || 1; return [c[0] + dx * (1 - d / len), c[1] + dy * (1 - d / len)]; }); };
  function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
  function label(ctx, x, y, text, size = 17, weight = 700, align = 'left') {
    ctx.save(); ctx.font = `${weight} ${size}px ${fontFamily()}`; ctx.textAlign = align; ctx.fillStyle = '#f3efe6';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 4 * (ctx.k || 1); ctx.fillText(text, x, y); ctx.restore();
  }
  function scaleBar(ctx, x, y, len, text) {
    ctx.save(); ctx.fillStyle = '#f3efe6'; ctx.fillRect(x, y, len, 4); ctx.restore();
    label(ctx, x + len / 2, y + 22, text, 14, 600, 'center');
  }
  function eyepiece(ctx, cx, cy, R) {
    const v = ctx.createRadialGradient(cx, cy, R * .72, cx, cy, R); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = v; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  }
  function grain(ctx, cx, cy, R, seed, light) {
    const r = rng(seed); ctx.save();
    for (let i = 0; i < 900; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R; ctx.fillStyle = light ? (r() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.08)') : 'rgba(255,255,255,.045)'; ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, .9, .9); }
    ctx.restore();
  }
  // Phase-contrast cell: a bright halo just outside the edge, a grey body that is darker where it is thicker.
  function phaseCell(ctx, poly, nuc) {
    const p = smooth(new Path2D(), poly);
    ctx.save(); ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(244,248,242,.85)'; ctx.lineWidth = 2.6; ctx.stroke(p);
    const g = ctx.createRadialGradient(nuc.x, nuc.y, 2, nuc.x, nuc.y, Math.max(nuc.rx * 2.6, 12));
    g.addColorStop(0, '#7d867f'); g.addColorStop(1, '#a3aba3'); ctx.fillStyle = g; ctx.fill(p);
    ctx.strokeStyle = 'rgba(52,60,55,.55)'; ctx.lineWidth = .8; ctx.stroke(p);
    ctx.restore();
  }
  function phaseNucleus(ctx, n, r) {
    ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.rot);
    const g = ctx.createRadialGradient(-n.rx * .2, -n.ry * .2, 1, 0, 0, n.rx);
    g.addColorStop(0, 'rgba(70,78,73,.85)'); g.addColorStop(1, 'rgba(88,96,90,.75)');
    ctx.beginPath(); ctx.ellipse(0, 0, n.rx, n.ry, 0, 0, 6.283); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(214,222,214,.45)'; ctx.lineWidth = .9; ctx.stroke();
    // chromatin texture and one or two dark nucleoli
    for (let i = 0; i < 10; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * .75; ctx.fillStyle = r() < .5 ? 'rgba(50,57,53,.35)' : 'rgba(120,128,122,.25)'; ctx.beginPath(); ctx.arc(Math.cos(a) * d * n.rx, Math.sin(a) * d * n.ry, .9 + r() * 1.2, 0, 6.283); ctx.fill(); }
    const nn = 1 + (r() < .5 ? 1 : 0);
    for (let i = 0; i < nn; i++) { ctx.fillStyle = '#353c38'; ctx.beginPath(); ctx.arc((r() - .5) * n.rx * .8, (r() - .5) * n.ry * .8, n.rx * (.16 + r() * .08), 0, 6.283); ctx.fill(); }
    ctx.restore();
  }

  /* ---------- 1. the healing scrape (phase contrast, about 20× objective) ----------
     A sheet of skin cells (a jittered hexagonal lattice cut into touching polygons) with a cell-free gap that
     closes over the days. Cells at the gap edge put out thin sheets (lamellipodia) as they crawl in. Dividing cells
     round up, turn phase-bright and show dark condensed chromosomes. Exactly SCRAPE_DAYS[d].dividing of them are
     drawn, chosen near the gap edges and fully inside the round field, so the picture always matches the data.
     Scale: 80 logical units = 50 µm, so a cell is about 20 µm across. */
  const SHEET = (() => {
    const r = rng(20261130), S = 30, cx = 300, cy = 170, R = 160, pts = [];
    let row = 0;
    for (let y = cy - R - S; y < cy + R + S; y += S * .866, row++) for (let x = cx - R - S + (row % 2 ? S / 2 : 0); x < cx + R + S; x += S)
      pts.push({ x: x + (r() - .5) * S * .45, y: y + (r() - .5) * S * .45, seed: Math.floor(r() * 1e9), ang: r() * 6.283 });
    for (const p of pts) {
      let poly = [[p.x - S, p.y - S], [p.x + S, p.y - S], [p.x + S, p.y + S], [p.x - S, p.y + S]];
      for (const q of pts) { if (q === p) continue; const dx = q.x - p.x, dy = q.y - p.y; if (dx * dx + dy * dy > 4 * S * S) continue; poly = clipHalf(poly, dx, dy, dx * (p.x + q.x) / 2 + dy * (p.y + q.y) / 2); }
      p.poly = inset(poly, 1.2);
      const c = centroid(p.poly), rr = rng(p.seed);
      p.nuc = { x: c[0] + (rr() - .5) * 4, y: c[1] + (rr() - .5) * 4, rx: S * (.24 + rr() * .06), ry: 0, rot: rr() * 3.1416 }; p.nuc.ry = p.nuc.rx * (.72 + rr() * .2);
    }
    return { S, pts };
  })();
  function scrape(canvas, d) {
    // Phones get a narrower frame so the round field fills the width; the field itself is the same.
    const compact = canvas.clientWidth > 0 && canvas.clientWidth < 520;
    const day = L.SCRAPE_DAYS[d], W = compact ? 340 : 600, H = compact ? 400 : 340, cx = 300, cy = 170, R = 160, S = SHEET.S;
    canvas.classList.toggle('is-compact', compact);
    const ctx = prep(canvas, W, H, () => scrape(canvas, d)); if (!ctx) return { dividingDrawn: 0 };
    if (compact) ctx.translate(-130, 30);
    const gapL = cx - day.gap / 2, gapR = cx + day.gap / 2, open = day.gap > 0;
    ctx.fillStyle = '#151a18'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
    const bg = ctx.createRadialGradient(cx - 50, cy - 60, 10, cx, cy, R * 1.1); bg.addColorStop(0, '#bcc4bb'); bg.addColorStop(1, '#959e96');
    ctx.fillStyle = bg; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    if (open) { // the scratch: bare dish with a faint scored line and a little debris
      const r = rng(911);
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - 3, cy - R); ctx.lineTo(cx + 4, cy + R); ctx.stroke();
      for (let i = 0; i < 40; i++) { const x = gapL + 6 + r() * Math.max(0, day.gap - 12), y = cy - R + r() * 2 * R; ctx.fillStyle = r() < .5 ? 'rgba(60,66,62,.55)' : 'rgba(250,252,248,.7)'; ctx.beginPath(); ctx.arc(x, y, .8 + r() * 1.6, 0, 6.283); ctx.fill(); }
    }
    const live = SHEET.pts.filter(c => !open || c.x < gapL - S * .2 || c.x > gapR + S * .2);
    const edgeDist = c => open ? (c.x < cx ? gapL - c.x : c.x - gapR) : Math.abs(c.x - cx);
    const inView = c => Math.hypot(c.x - cx, c.y - cy) < R - 18;
    const near = live.filter(inView).sort((a, b) => edgeDist(a) - edgeDist(b) || a.y - b.y || a.x - b.x);
    const pick = new Set(near.filter((c, i) => i % 2 === 0).slice(0, day.dividing));
    // Leading-edge cells: thin, ruffled sheets reaching into the gap.
    if (open) for (const c of live) {
      if (d === 0 || edgeDist(c) > S * .9 || pick.has(c)) continue;
      const dir = c.x < cx ? 1 : -1, r = rng(c.seed + d), ex = c.x + dir * (S * .42 + r() * S * .18);
      ctx.save(); ctx.beginPath(); ctx.ellipse(ex, c.y, S * (.3 + r() * .12), S * (.42 + r() * .12), 0, 0, 6.283);
      ctx.fillStyle = 'rgba(160,168,161,.4)'; ctx.fill(); ctx.strokeStyle = 'rgba(236,242,236,.45)'; ctx.lineWidth = .7; ctx.stroke();
      ctx.strokeStyle = 'rgba(70,78,72,.35)'; ctx.lineWidth = .7;
      for (let k = 0; k < 3; k++) { const yy = c.y + (k - 1) * S * .25; ctx.beginPath(); ctx.moveTo(ex - dir * 3, yy); ctx.lineTo(ex + dir * S * .22, yy + (r() - .5) * 5); ctx.stroke(); }
      ctx.restore();
    }
    for (const c of live) {
      if (pick.has(c)) continue;
      phaseCell(ctx, c.poly, c.nuc); phaseNucleus(ctx, c.nuc, rng(c.seed));
      const r = rng(c.seed + 5); // a few granules around the nucleus
      for (let i = 0; i < 5; i++) { const a = r() * 6.283, dd = c.nuc.rx * (1.3 + r() * .6); ctx.fillStyle = i % 2 ? 'rgba(250,252,248,.55)' : 'rgba(55,62,57,.5)'; ctx.beginPath(); ctx.arc(c.nuc.x + Math.cos(a) * dd, c.nuc.y + Math.sin(a) * dd, .8, 0, 6.283); ctx.fill(); }
    }
    // Dividing cells: rounded up and phase-bright, with dark condensed chromosomes (lined up, or pulling apart).
    let k = 0;
    for (const c of pick) {
      const r = rng(c.seed + 99), rad = S * .43, a = c.ang;
      ctx.save();
      ctx.fillStyle = '#a9b1a9'; ctx.beginPath(); ctx.arc(c.x, c.y, rad + 4, 0, 6.283); ctx.fill();
      ctx.shadowColor = 'rgba(255,255,255,.95)'; ctx.shadowBlur = 7 * ctx.k;
      const g = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, rad); g.addColorStop(0, '#858d87'); g.addColorStop(.75, '#b7beb7'); g.addColorStop(1, '#e8ede7');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, rad, 0, 6.283); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.translate(c.x, c.y); ctx.rotate(a); ctx.strokeStyle = '#262b28'; ctx.lineCap = 'round'; ctx.lineWidth = 1.4;
      const bands = k % 3 === 2 ? [-rad * .38, rad * .38] : [0];
      for (const bx of bands) for (let i = 0; i < 7; i++) {
        const y = (i - 3) * rad * .19 + (r() - .5) * 2, x = bx + (r() - .5) * 3, l = 2 + r() * 2.5;
        ctx.beginPath(); ctx.moveTo(x - l, y - 1); ctx.lineTo(x + l, y + 1); ctx.stroke();
      }
      ctx.restore(); k++;
    }
    grain(ctx, cx, cy, R, 4242, true);
    eyepiece(ctx, cx, cy, R);
    ctx.restore();
    ctx.strokeStyle = '#0b0f0d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
    if (open) {
      const by = compact ? -8 : 30;
      ctx.save(); ctx.strokeStyle = '#f3efe6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gapL, by); ctx.lineTo(gapR, by); ctx.moveTo(gapL, by - 6); ctx.lineTo(gapL, by + 6); ctx.moveTo(gapR, by - 6); ctx.lineTo(gapR, by + 6); ctx.stroke(); ctx.restore();
      label(ctx, cx, by - 10, 'gap', 14, 600, 'center');
    }
    ctx.setTransform(ctx.k, 0, 0, ctx.k, 0, 0);
    if (compact) {
      label(ctx, 10, 390, 'Day ' + day.day + ' · ' + day.dividing + ' dividing', 16);
      label(ctx, 10, 368, 'Simulated image', 11, 600);
      scaleBar(ctx, 250, 366, 80, '50 µm');
    } else {
      label(ctx, 24, 40, 'Day ' + day.day, 18);
      label(ctx, 24, 64, day.dividing + ' dividing', 15, 600);
      label(ctx, 24, 322, 'Simulated image', 12, 600);
      scaleBar(ctx, 486, 296, 80, '50 µm');
    }
    canvas.dataset.dividing = String(pick.size);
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
      // Use the same full name as the tray; long names wrap onto two lines.
      const words = t.name.split(' '), cut = words.length > 2 ? 2 : words.length > 1 && t.name.length > 14 ? 1 : 0;
      if (!cut) name.textContent = t.name;
      else [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].forEach((line, k) => { const ts = sv('tspan', { x: name.getAttribute('x'), dy: k ? '1.1em' : (bin ? '-.45em' : '0') }); ts.textContent = line; name.append(ts); });
      g.append(name);
      if (opts.check) {
        const ok = L.tokenRight(t.id, z);
        const m = sv('text', bin ? { x: f1(slot[0] - 18), y: f1(slot[1] + 5), class: 'ct-mark ' + (ok ? 'is-good' : 'is-bad') } : { x: f1(slot[0] + 20), y: f1(slot[1] - 12), class: 'ct-mark ' + (ok ? 'is-good' : 'is-bad') }); m.textContent = ok ? '✓' : '✗';
        g.append(m);
      }
      svgEl.append(g);
    }
  }

  /* ---------- 3. microscope (about 100× objective; 100 logical units = 10 µm) ----------
     Three cells drawn from realistic structure: a pyramid-shaped pancreas acinar cell (round basal nucleus, ER
     stacked in layers around and below it, secretory granules at the tip), a striped skeletal muscle fiber (several
     flat nuclei at its edge, mitochondria in rows beside each stripe) and a skin cell in metaphase (no nuclear
     envelope, chromosomes lined up, a spindle from two centrosomes). Brightness follows SIGNAL: the strong cell for
     each stain is drawn dense and bright; the others are faint. "No stain" is a phase-contrast view. */
  const STAIN_COLOR = { dna: '#5b9bff', er: '#4fe08f', mito: '#ff5d5d', tubule: '#ffd84a' };
  const GEOM = {};
  function geom(cell) {
    if (GEOM[cell]) return GEOM[cell];
    const r = rng({ pancreas: 101, muscle: 202, dividing: 303 }[cell]);
    const G = { outline: [], nuclei: [], er: [], mito: [], tubule: [], granules: [], chromosomes: [], centro: [], stripes: [] };
    const wob = (pts, amt) => pts.map(([x, y]) => [x + (r() - .5) * amt, y + (r() - .5) * amt]);
    const seg = (x, y, ang, len) => [[x - Math.cos(ang) * len / 2, y - Math.sin(ang) * len / 2], [x + Math.cos(ang) * len / 2, y + Math.sin(ang) * len / 2]];
    if (cell === 'pancreas') {
      const corners = [[176, 346], [300, 352], [424, 346], [404, 260], [372, 150], [346, 76], [300, 66], [256, 76], [228, 150], [196, 260]];
      G.outline = wob(corners, 8);
      const n = { x: 300, y: 282, rx: 37, ry: 34, rot: .2 }; G.nuclei.push(n);
      // Rough ER: many thin, parallel sheets wrapped around the nucleus and filling the base of the cell.
      for (let k = 0; k < 24; k++) {
        const rr = 42 + k * 5; let a = r() * 6.283; const end = a + 6.283;
        while (a < end) {
          const span = .25 + r() * .45, line = [];
          for (let t = 0; t <= 14; t++) { const aa = a + span * t / 14, rad = rr + Math.sin(aa * 7 + k * 1.7) * 1.8; line.push([n.x + Math.cos(aa) * rad * 1.12, n.y + Math.sin(aa) * rad * .86]); }
          const ok = line.filter(([x, y]) => y > 168 && inside(G.outline, x, y));
          if (ok.length === line.length) G.er.push(line);
          a += span + .05 + r() * .08;
        }
      }
      let tries = 0; while (G.granules.length < 26 && tries++ < 2000) { const x = 240 + r() * 120, y = 84 + r() * 84, rad = 6 + r() * 3.5; if (inside(G.outline, x, y) && inside(G.outline, x + rad, y) && inside(G.outline, x - rad, y) && G.granules.every(g => Math.hypot(g.x - x, g.y - y) > g.r + rad + 1)) G.granules.push({ x, y, r: rad }); }
      tries = 0; while (G.mito.length < 9 && tries++ < 2000) { const x = 200 + r() * 200, y = 170 + r() * 170; if (inside(G.outline, x, y) && Math.hypot(x - n.x, y - n.y) > 48) G.mito.push(seg(x, y, r() * 3.14, 10 + r() * 8)); }
      for (let i = 0; i < 9; i++) { const x0 = 210 + r() * 180, line = []; for (let t = 0; t <= 10; t++) { const y = 340 - t * 26, x = x0 + (300 - x0) * (t / 10) * .5 + Math.sin(t * .9 + i * 2) * 7 + (r() - .5) * 4; if (inside(G.outline, x, y)) line.push([x, y]); } if (line.length > 3) G.tubule.push(line); }
    } else if (cell === 'muscle') {
      const top = [], bot = [];
      for (let x = 60; x <= 540; x += 40) { top.push([x, 124 + Math.sin(x / 70) * 5 + (r() - .5) * 3]); bot.push([x, 276 + Math.sin(x / 90 + 1) * 5 + (r() - .5) * 3]); }
      G.outline = [...top, [560, 200], ...bot.reverse(), [40, 200]];
      [[176, 134, .03], [352, 266, -.04], [448, 133, .02], [250, 267, .05], [92, 266, 0], [520, 136, 0]].forEach(([x, y, rot]) => G.nuclei.push({ x, y, rx: 30, ry: 6.5, rot }));
      // Sarcomeres: about 2.2 µm apart. Mitochondria sit in pairs beside each Z line, between the myofibrils.
      for (let z = 46; z < 556; z += 22) {
        G.stripes.push(z);
        for (let y = 142; y <= 258; y += 9) { if (r() < .12) continue; for (const side of [-4.5, 4.5]) G.mito.push(seg(z + side + (r() - .5), y + (r() - .5) * 2, Math.PI / 2 + (r() - .5) * .4, 2.5 + r() * 2.5)); }
        for (let y = 138; y < 262; y += 12) if (r() < .7) G.er.push([[z + (r() - .5) * 2, y], [z + (r() - .5) * 3, y + 6], [z + (r() - .5) * 2, y + 11]]);
        if (r() < .25) G.tubule.push([[z + 11, 140 + r() * 40], [z + 11 + (r() - .5) * 4, 200], [z + 11, 220 + r() * 40]]);
      }
      for (let y = 146; y <= 254; y += 18) for (let x = 40; x < 560; x += 22) if (r() < .55) G.er.push([[x + 4, y + (r() - .5) * 3], [x + 11, y + (r() - .5) * 4], [x + 18, y + (r() - .5) * 3]]);
      for (let i = 0; i < 6; i++) { const y0 = 146 + i * 21 + (r() - .5) * 8, line = []; for (let x = 40; x <= 560; x += 26) line.push([x, y0 + Math.sin(x / 47 + i) * 5 + (r() - .5) * 3]); G.tubule.push(line); }
      G.nuclei.forEach(n => { for (let i = 0; i < 6; i++) G.mito.push(seg(n.x + (r() - .5) * 60, n.y + (n.y < 200 ? 9 : -9) + (r() - .5) * 4, (r() - .5) * .6, 7 + r() * 4)); });
    } else {
      const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, rad = 122 + Math.sin(a * 3 + 1) * 4 + (r() - .5) * 5; pts.push([300 + Math.cos(a) * rad, 200 + Math.sin(a) * rad * .96]); }
      G.outline = pts;
      G.centro = [[194, 200], [406, 200]];
      // Metaphase: about 23 chromosome pairs on the middle plate, each two sister chromatids.
      for (let i = 0; i < 23; i++) { const y = 126 + i * 6.6 + (r() - .5) * 3, x = 300 + (r() - .5) * 9, ang = (r() - .5) * .7, len = 9 + r() * 7; G.chromosomes.push({ x, y, ang, len }); }
      for (const [px, py] of G.centro) {
        const dir = px < 300 ? 1 : -1;
        G.chromosomes.forEach((c, i) => { if (i % 2 === 0) G.tubule.push(['q', px, py, (px + c.x) / 2, py + (c.y - py) * 1.3, c.x - dir * 5, c.y]); });
        for (let i = 0; i < 10; i++) G.tubule.push(['q', px, py, 300 + dir * 20, py + (i - 4.5) * 12, 300 + dir * 40, py + (i - 4.5) * 9]);
        for (let i = 0; i < 16; i++) { const a = (dir > 0 ? Math.PI : 0) + (i / 15 - .5) * 2.6, l = 38 + r() * 40; G.tubule.push(['q', px, py, px + Math.cos(a) * l * .5 + (r() - .5) * 6, py + Math.sin(a) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l]); }
      }
      // The ER spreads through the cytoplasm but is pushed out of the spindle.
      const nodes = []; let tries = 0;
      while (nodes.length < 260 && tries++ < 6000) { const a = r() * 6.283, d = Math.sqrt(r()) * 118, x = 300 + Math.cos(a) * d, y = 200 + Math.sin(a) * d; if (((x - 300) / 100) ** 2 + ((y - 200) / 62) ** 2 > 1) nodes.push([x, y]); }
      nodes.forEach((p, i) => nodes.forEach((q, j) => { if (j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 17 && r() < .6) G.er.push([p, [(p[0] + q[0]) / 2 + (r() - .5) * 5, (p[1] + q[1]) / 2 + (r() - .5) * 5], q]); }));
      tries = 0; while (G.mito.length < 22 && tries++ < 3000) { const a = r() * 6.283, d = 30 + r() * 80, x = 300 + Math.cos(a) * d, y = 200 + Math.sin(a) * d; if (((x - 300) / 100) ** 2 + ((y - 200) / 62) ** 2 > 1 && Math.hypot(x - 300, (y - 200) / .96) < 112) G.mito.push(seg(x, y, r() * 3.14, 6 + r() * 6)); }
    }
    return (GEOM[cell] = G);
  }
  const linePath = (lines, p = new Path2D()) => {
    for (const l of lines) {
      if (l[0] === 'q') { p.moveTo(l[1], l[2]); p.quadraticCurveTo(l[3], l[4], l[5], l[6]); continue; }
      p.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length; i++) p.lineTo(l[i][0], l[i][1]);
    }
    return p;
  };
  function glowStroke(ctx, path, color, width, strength) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color;
    ctx.globalAlpha = .28 * strength; ctx.lineWidth = width * 3.2; ctx.stroke(path);
    ctx.globalAlpha = .95 * strength; ctx.lineWidth = width; ctx.shadowColor = color; ctx.shadowBlur = 6 * ctx.k; ctx.stroke(path);
    ctx.restore();
  }
  function fluorNucleus(ctx, n, color, strength, seed) {
    const r = rng(seed); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(n.x, n.y); ctx.rotate(n.rot);
    ctx.shadowColor = color; ctx.shadowBlur = 8 * ctx.k; ctx.globalAlpha = .55 * strength; ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, 0, n.rx, n.ry, 0, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0;
    for (let i = 0; i < 80; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * .85; ctx.globalAlpha = (.06 + r() * .16) * strength; ctx.beginPath(); ctx.arc(Math.cos(a) * d * n.rx, Math.sin(a) * d * n.ry, .8 + r() * Math.min(2.6, n.ry * .4), 0, 6.283); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .55; ctx.fillStyle = '#000';
    if (n.ry > 12) { ctx.beginPath(); ctx.arc(n.rx * .2, -n.ry * .15, n.rx * .2, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }
  function micro(canvas, cell, stain) {
    const W = 600, H = 400, cx = 300, cy = 200, R = 190, fluo = stain !== 'bright', G = geom(cell);
    const ctx = prep(canvas, W, H, () => micro(canvas, cell, stain)); if (!ctx) return;
    ctx.fillStyle = '#101412'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
    const outline = smooth(new Path2D(), G.outline);
    if (!fluo) {
      const bg = ctx.createRadialGradient(cx - 60, cy - 70, 10, cx, cy, R * 1.1); bg.addColorStop(0, '#c3cac2'); bg.addColorStop(1, '#9aa39b');
      ctx.fillStyle = bg; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      ctx.save(); ctx.strokeStyle = 'rgba(246,250,244,.9)'; ctx.lineWidth = cell === 'dividing' ? 4 : 3; if (cell === 'dividing') { ctx.shadowColor = '#fff'; ctx.shadowBlur = 8 * ctx.k; } ctx.stroke(outline); ctx.restore();
      ctx.fillStyle = cell === 'dividing' ? '#a4aca5' : '#9ba39c'; ctx.fill(outline);
      ctx.save(); ctx.clip(outline);
      if (cell === 'muscle') G.stripes.forEach(z => { ctx.fillStyle = 'rgba(70,78,72,.32)'; ctx.fillRect(z + 4, 110, 12, 180); ctx.fillStyle = 'rgba(50,56,52,.4)'; ctx.fillRect(z - .6, 110, 1.2, 180); });
      ctx.strokeStyle = 'rgba(80,88,82,.25)'; ctx.lineWidth = .8; if (cell === 'pancreas') ctx.stroke(linePath(G.er));
      G.granules.forEach(g => { ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 6.283); ctx.fillStyle = '#c9cfc7'; ctx.fill(); ctx.strokeStyle = 'rgba(48,54,50,.75)'; ctx.lineWidth = 1.4; ctx.stroke(); });
      G.nuclei.forEach((n, i) => phaseNucleus(ctx, n, rng(500 + i)));
      ctx.strokeStyle = 'rgba(60,66,62,.4)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke(linePath(G.mito));
      if (G.chromosomes.length) { ctx.strokeStyle = '#2b302d'; ctx.lineWidth = 3; G.chromosomes.forEach(c => { ctx.beginPath(); ctx.moveTo(c.x - Math.cos(c.ang) * c.len / 2, c.y - Math.sin(c.ang) * c.len / 2); ctx.lineTo(c.x + Math.cos(c.ang) * c.len / 2, c.y + Math.sin(c.ang) * c.len / 2); ctx.stroke(); }); }
      ctx.restore();
      grain(ctx, cx, cy, R, 77, true);
    } else {
      ctx.fillStyle = '#030406'; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      // Faint background glow shows the cell's outline, as in a real image.
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = STAIN_COLOR[stain]; ctx.globalAlpha = .05; ctx.fill(outline); ctx.restore();
      const strength = L.SIGNAL[cell][stain] >= 3 ? 1 : .4, color = STAIN_COLOR[stain];
      ctx.save(); ctx.clip(outline);
      if (stain === 'dna') {
        G.nuclei.forEach((n, i) => fluorNucleus(ctx, n, color, cell === 'dividing' ? 1 : .8, 600 + i));
        if (G.chromosomes.length) {
          const p = new Path2D(); G.chromosomes.forEach(c => { for (const off of [-1.6, 1.6]) { const ox = -Math.sin(c.ang) * off, oy = Math.cos(c.ang) * off; p.moveTo(c.x + ox - Math.cos(c.ang) * c.len / 2, c.y + oy - Math.sin(c.ang) * c.len / 2); p.lineTo(c.x + ox + Math.cos(c.ang) * c.len / 2, c.y + oy + Math.sin(c.ang) * c.len / 2); } });
          glowStroke(ctx, p, color, 2.6, 1);
        }
      } else if (stain === 'er') glowStroke(ctx, linePath(G.er), color, cell === 'pancreas' ? 1.25 : .8, strength);
      else if (stain === 'mito') glowStroke(ctx, linePath(G.mito), color, cell === 'muscle' ? 1.7 : 2.4, strength);
      else if (stain === 'tubule') {
        glowStroke(ctx, linePath(G.tubule), color, cell === 'dividing' ? .8 : .7, strength);
        G.centro.forEach(([x, y]) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#fff6c8'; ctx.shadowColor = color; ctx.shadowBlur = 14 * ctx.k; ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.283); ctx.fill(); ctx.restore(); });
      }
      ctx.restore();
      grain(ctx, cx, cy, R, 78, false);
    }
    eyepiece(ctx, cx, cy, R);
    ctx.restore();
    ctx.strokeStyle = '#0b0d0c'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();
    label(ctx, 20, 34, L.CELLS.find(c => c.id === cell).name + ' · ' + L.STAINS.find(x => x.id === stain).name, 17);
    label(ctx, 20, 382, 'Simulated image', 12, 600);
    scaleBar(ctx, 488, 356, 100, '10 µm');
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
    const off = (x, y, s) => { svgEl.append(sv('circle', { cx: x, cy: y, r: 15, class: 'ct-off-dot' })); txt(x, y + 6, '✗', 'ct-off-x', { 'text-anchor': 'middle' }); if (s) txt(x, y < 80 ? y - 24 : y + 34, s, 'ct-sim-small', { 'text-anchor': 'middle' }); };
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

  /* ---------- background primers ----------
     Growth signals: a neighboring cell releases a growth signal (a growth factor). It fits a receptor protein in the
     membrane; the receptor switches on and relays a "divide" message to the nucleus, where genes for dividing turn on.
     When the signal is gone, the receptor switches off. (Simplified: the real relay is a chain of proteins.)
     Protein synthesis: a gene (a section of DNA) stays in the nucleus; an mRNA copy leaves through a nuclear pore; a
     ribosome reads the mRNA three bases (one codon) at a time and links amino acids in order; the chain folds. */
  function signalPrimer(svgEl, on) {
    svgEl.replaceChildren();
    svgEl.append(sv('rect', { x: 0, y: 0, width: 640, height: 270, rx: 14, class: 'ct-sim-bg' }));
    const txt = (x, y, s, cls = 'ct-sim-small', a = {}) => { const e = sv('text', { x, y, class: cls, ...a }); e.textContent = s; svgEl.append(e); return e; };
    // neighbor cell (left, partly out of view) and the main cell
    svgEl.append(sv('ellipse', { cx: 30, cy: 140, rx: 80, ry: 100, fill: '#efd9bd', stroke: '#9a6235', 'stroke-width': 5 }));
    txt(14, 254, 'Neighbor cell', 'ct-sim-small');
    svgEl.append(sv('ellipse', { cx: 430, cy: 140, rx: 200, ry: 112, fill: '#f6e2c6', stroke: '#9a6235', 'stroke-width': 6 }));
    svgEl.append(sv('circle', { cx: 480, cy: 140, r: 48, fill: on ? '#d9c8f2' : '#c7b4e6', stroke: '#4c3784', 'stroke-width': 3 }));
    svgEl.append(sv('circle', { cx: 490, cy: 130, r: 12, fill: '#4a3480' }));
    // receptor in the membrane at the left edge of the main cell, pointing outward
    const rx = 230, ry = 140, rec = sv('g', { transform: `translate(${rx} ${ry})` });
    rec.append(sv('path', { d: 'M8 0H-14M-14 0l-16-14M-14 0l-16 14', fill: 'none', stroke: on ? '#1f7a5c' : '#6b7280', 'stroke-width': 6, 'stroke-linecap': 'round' }));
    rec.append(sv('rect', { x: -2, y: -8, width: 16, height: 16, rx: 3, fill: on ? '#2fbf8f' : '#9ca3af', stroke: on ? '#0f5c43' : '#4b5563', 'stroke-width': 2 }));
    svgEl.append(rec);
    txt(rx - 6, ry - 40, 'Receptor', 'ct-sim-small', { 'text-anchor': 'middle' });
    txt(rx - 6, ry + 54, on ? 'ON' : 'OFF', 'ct-sim-label', { 'text-anchor': 'middle' });
    // growth signals: green diamonds released by the neighbor; one sits in the receptor when on
    const diamond = (x, y) => svgEl.append(sv('path', { d: `M${x} ${y - 8}l8 8-8 8-8-8Z`, fill: '#3fae6a', stroke: '#1b5e34', 'stroke-width': 1.5 }));
    if (on) {
      [[122, 96], [140, 176], [168, 120]].forEach(([x, y]) => diamond(x, y)); diamond(rx - 38, ry);
      txt(112, 70, 'Growth signal', 'ct-sim-small');
      // relay message to the nucleus
      svgEl.append(sv('path', { d: `M${rx + 22} ${ry}C300 110 360 170 424 146`, fill: 'none', stroke: '#1f7a5c', 'stroke-width': 4, 'stroke-dasharray': '10 8' }));
      svgEl.append(sv('path', { d: 'M424 146l-14-10 2 16Z', fill: '#1f7a5c' }));
      txt(332, 122, 'Message: “divide”', 'ct-primer-in', { 'text-anchor': 'middle' });
      txt(440, 210, 'Genes for dividing turn on', 'ct-primer-in', { 'text-anchor': 'middle' });
      txt(440, 232, '→ the cell divides', 'ct-primer-in', { 'text-anchor': 'middle' });
    } else {
      txt(112, 70, 'No growth signal', 'ct-sim-small');
      txt(440, 210, 'No message to the nucleus', 'ct-primer-in', { 'text-anchor': 'middle' });
      txt(440, 232, '→ the cell does not divide', 'ct-primer-in', { 'text-anchor': 'middle' });
    }
    return on
      ? 'Growth signal on: a signal from a neighbor cell fits the receptor in the membrane. The receptor turns on and sends a “divide” message to the nucleus, so the cell divides.'
      : 'Growth signal off: with no signal, the receptor stays off. No message reaches the nucleus, so the cell does not divide.';
  }
  const AMINO = ['#e07a5f', '#3d85c6', '#81b29a', '#f2cc8f', '#9b72cf', '#e56b9f'];
  function beads(svgEl, pts, r = 9) { pts.forEach(([x, y], i) => svgEl.append(sv('circle', { cx: f1(x), cy: f1(y), r, fill: AMINO[i % AMINO.length], stroke: '#3a2f25', 'stroke-width': 1.5 }))); }
  function helix(svgEl, x0, x1, y, gene) {
    const a = [], b = [];
    for (let x = x0; x <= x1; x += 4) { a.push(`${x},${f1(y + Math.sin((x - x0) / 10) * 10)}`); b.push(`${x},${f1(y - Math.sin((x - x0) / 10) * 10)}`); }
    if (gene) svgEl.append(sv('rect', { x: gene[0], y: y - 16, width: gene[1] - gene[0], height: 32, rx: 6, fill: '#ffe27a', opacity: .75 }));
    for (let x = x0 + 5; x < x1; x += 10) svgEl.append(sv('path', { d: `M${x} ${f1(y + Math.sin((x - x0) / 10) * 10)}V${f1(y - Math.sin((x - x0) / 10) * 10)}`, stroke: '#7a6a5a', 'stroke-width': 1.5 }));
    svgEl.append(sv('polyline', { points: a.join(' '), fill: 'none', stroke: '#2e5fa8', 'stroke-width': 3 }));
    svgEl.append(sv('polyline', { points: b.join(' '), fill: 'none', stroke: '#b5483a', 'stroke-width': 3 }));
  }
  const PROTEIN_FRAMES = [
    { title: 'What is a protein?', text: 'A protein is a chain of smaller building blocks called amino acids. The chain folds into a shape that does a job. Receptors, enzymes and p53 are all proteins.' },
    { title: 'The instructions', text: 'A gene is a section of DNA with the instructions for one protein. The DNA stays inside the nucleus.' },
    { title: 'A copy leaves the nucleus', text: 'The cell copies the gene into a messenger molecule called mRNA. The mRNA leaves the nucleus through a nuclear pore.' },
    { title: 'A ribosome builds the chain', text: 'A ribosome reads the mRNA, three letters at a time, and links amino acids in that order. The finished chain folds into the protein.' }
  ];
  function proteinPrimer(svgEl, frame) {
    svgEl.replaceChildren();
    svgEl.append(sv('rect', { x: 0, y: 0, width: 640, height: 240, rx: 14, class: 'ct-sim-bg' }));
    const txt = (x, y, s, a = {}, cls = 'ct-sim-small') => { const e = sv('text', { x, y, class: cls, ...a }); e.textContent = s; svgEl.append(e); };
    const arrow = (x1, y, x2) => { svgEl.append(sv('path', { d: `M${x1} ${y}H${x2 - 10}`, class: 'ct-primer-arrow', 'stroke-width': 4 })); svgEl.append(sv('path', { d: `M${x2} ${y}l-14-8v16Z`, class: 'ct-primer-arrowhead' })); };
    if (frame === 0) {
      svgEl.append(sv('path', { d: 'M50 120H242', class: 'ct-primer-link', 'stroke-width': 2.5 }));
      beads(svgEl, Array.from({ length: 9 }, (_, i) => [50 + i * 24, 120]));
      txt(150, 90, 'amino acids in a chain', { 'text-anchor': 'middle' });
      arrow(290, 120, 350);
      const fold = [[420, 90], [442, 78], [464, 88], [478, 108], [470, 130], [448, 140], [426, 132], [440, 112], [462, 112], [486, 150], [462, 162], [438, 160]];
      svgEl.append(sv('path', { d: 'M' + fold.map(p => p.join(' ')).join('L'), fill: 'none', class: 'ct-primer-link', 'stroke-width': 2.5 }));
      beads(svgEl, fold);
      txt(455, 200, 'folds into a working shape', { 'text-anchor': 'middle' });
    } else {
      svgEl.append(sv('path', { d: 'M0 20H250A20 20 0 0 1 270 40V200A20 20 0 0 1 250 220H0Z', fill: '#d9c8f2', stroke: '#4c3784', 'stroke-width': 4 }));
      txt(20, 44, 'Nucleus', {}, 'ct-primer-in');
      helix(svgEl, 20, 236, 120, frame >= 1 ? [96, 176] : null);
      if (frame === 1) { txt(136, 160, 'gene', { 'text-anchor': 'middle' }, 'ct-primer-in'); txt(136, 196, 'DNA stays in the nucleus', { 'text-anchor': 'middle' }, 'ct-primer-in'); }
      if (frame >= 2) {
        svgEl.append(sv('rect', { x: 262, y: 70, width: 16, height: 26, class: 'ct-primer-pore' })); // the nuclear pore: a gap in the envelope
        txt(286, 50, 'nuclear pore', { 'text-anchor': 'start' });
        const m = frame === 2 ? 'M110 92C160 60 220 82 270 83S350 84 400 90' : 'M300 150H600';
        svgEl.append(sv('path', { d: m, fill: 'none', stroke: '#c77d1a', 'stroke-width': 4, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round' }));
        if (frame === 2) { svgEl.append(sv('path', { d: 'M110 92C160 60 220 82 270 83S350 84 400 90', fill: 'none', stroke: '#c77d1a', 'stroke-width': 2 })); txt(420, 96, 'mRNA copy'); }
      }
      if (frame === 3) {
        svgEl.append(sv('path', { d: 'M300 150H600', fill: 'none', stroke: '#c77d1a', 'stroke-width': 2 }));
        txt(560, 176, 'mRNA', { 'text-anchor': 'middle' });
        svgEl.append(sv('ellipse', { cx: 420, cy: 132, rx: 34, ry: 22, fill: '#8d99b8', stroke: '#283a6b', 'stroke-width': 2 }));
        svgEl.append(sv('ellipse', { cx: 420, cy: 162, rx: 26, ry: 14, fill: '#a9b3cc', stroke: '#283a6b', 'stroke-width': 2 }));
        txt(420, 200, 'ribosome', { 'text-anchor': 'middle' });
        const chain = [[404, 104], [392, 84], [404, 64], [426, 56], [448, 64], [470, 56], [492, 64]];
        svgEl.append(sv('path', { d: 'M' + chain.map(p => p.join(' ')).join('L'), fill: 'none', class: 'ct-primer-link', 'stroke-width': 2.5 }));
        beads(svgEl, chain, 8);
        txt(520, 40, 'growing chain', { 'text-anchor': 'middle' });
      }
    }
    return PROTEIN_FRAMES[frame].title + '. ' + PROTEIN_FRAMES[frame].text;
  }

  root.CellTourScenes = { scrape, model, micro, sim, iconSvg, ICON, signalPrimer, proteinPrimer, PROTEIN_FRAMES };
})(typeof window !== 'undefined' ? window : globalThis);
