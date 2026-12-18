/* Cell Cycle Explorer artwork: an original cell drawn in code (canvas). One function, CellCycleArt.draw, draws the cell for a phase and
   a progress value (0 to 1) through that phase, or for a checkpoint-lab inventory. Labels and their leader lines are placed from the
   geometry that was just drawn, so they always touch the structure they name. The scene sits on its own dark backdrop in light and
   dark themes (like the microscope field), so its colors and white labels keep their contrast.
   Model notes: 4 chromosomes; a copied chromosome is two joined halves; sizes and phase lengths are not to scale. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
  const CHROMO = ['#ff6f91', '#ffb347', '#4fd6ff', '#8af28f'];            // four chromosomes, each its own color
  const PHASE_GLOW = { g1: '#2fbf84', s: '#3b8de0', g2: '#9a6cf0', m: '#ff7a3d', g0: '#7ea0b5' };
  // Where each chromosome rests inside the nucleus (in nucleus radii) and its thread shape.
  const BASE = [[-0.34, -0.2, 0.2], [0.3, -0.3, -0.5], [-0.22, 0.34, 0.9], [0.34, 0.24, -0.2]];
  // Slots inside the cytoplasm (cell radii) where organelles, proteins and nutrients sit. Added items take the next free slot.
  const MITO = [[-0.72, -0.16, 0.5], [0.7, -0.3, -0.7], [0.1, 0.78, 0.2], [-0.42, 0.62, -0.4], [0.5, 0.6, 0.9], [-0.18, -0.78, 0.3], [0.76, 0.14, 0.1], [-0.78, 0.3, -0.2], [0.34, -0.74, -0.5], [-0.55, -0.55, 0.7], [0.0, 0.9, -0.1], [0.62, -0.62, 0.4]];
  const PROT = Array.from({ length: 28 }, (_, i) => { const a = i * 2.399 + 0.4, r = 0.52 + 0.3 * ((i * 0.618) % 1); return [Math.cos(a) * r, Math.sin(a) * r]; });
  const NUT = [[-0.52, -0.42], [-0.7, 0.0], [-0.48, 0.45], [-0.12, -0.62], [0.2, 0.62], [0.66, 0.38]];

  /* ----- small shapes ----- */
  function mito(ctx, x, y, k, ang, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = alpha == null ? 1 : alpha;
    const g = ctx.createLinearGradient(0, -8 * k, 0, 8 * k); g.addColorStop(0, '#9cf2a2'); g.addColorStop(1, '#2f9d56');
    ctx.beginPath(); ctx.ellipse(0, 0, 15 * k, 7.5 * k, 0, 0, TAU); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.4 * k; ctx.strokeStyle = '#dfffe3'; ctx.stroke();
    ctx.beginPath(); ctx.lineWidth = 1.2 * k; ctx.strokeStyle = '#1d6e3a';
    for (let i = -2; i <= 2; i++) { ctx.moveTo(i * 5 * k, -5 * k); ctx.quadraticCurveTo(i * 5 * k + 2 * k, 0, i * 5 * k, 5 * k); }
    ctx.stroke(); ctx.restore();
  }
  function protein(ctx, x, y, k) { ctx.beginPath(); ctx.arc(x, y, 3.6 * k, 0, TAU); ctx.fillStyle = '#5ec2ff'; ctx.fill(); ctx.lineWidth = 1 * k; ctx.strokeStyle = '#eaf8ff'; ctx.stroke(); ctx.beginPath(); ctx.arc(x + 1.2 * k, y - 1.2 * k, 1 * k, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
  function nutrient(ctx, x, y, k, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a || 0); ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * TAU / 6) * 6 * k, Math.sin(i * TAU / 6) * 6 * k);
    ctx.closePath(); ctx.fillStyle = '#ffd34d'; ctx.fill(); ctx.lineWidth = 1.2 * k; ctx.strokeStyle = '#fff3b8'; ctx.stroke(); ctx.restore();
  }
  function ghost(ctx, x, y, r) { ctx.save(); ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#8a2a1c'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
  function bolt(ctx, x, y, k) {
    ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(-2 * k, -9 * k); ctx.lineTo(-7 * k, 1 * k); ctx.lineTo(-1 * k, 1 * k); ctx.lineTo(-4 * k, 10 * k); ctx.lineTo(7 * k, -2 * k); ctx.lineTo(1 * k, -2 * k); ctx.lineTo(4 * k, -9 * k); ctx.closePath();
    ctx.fillStyle = '#ff3b4f'; ctx.fill(); ctx.lineWidth = 1.2 * k; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
  }
  // A thin chromatin thread (an uncoiled chromosome) wandering around (x, y); phase shifts the wobble so each thread is different.
  function thread(ctx, x, y, len, rot, wob, color, w, t) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
    const n = 14; for (let i = 0; i <= n; i++) { const u = i / n, px = (u - 0.5) * len, py = Math.sin(u * 9 + wob) * len * 0.12 * (1 + 0.25 * Math.sin(t + wob)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.stroke(); ctx.restore();
  }
  // A condensed chromatid: a short rounded rod.
  function rod(ctx, x, y, ang, len, w, color) { const dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2; ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.stroke(); }

  /* What the picture shows at a phase and progress. */
  function derive(st) {
    const p = clamp(st.p == null ? 0 : st.p, 0, 1), ph = st.phase, d = { p, ph, scale: 1, elong: 0, furrow: 0, split: false, env: 1, mito: 4, prot: 14, nutOut: 0, copied: [0, 0, 0, 0], mStage: 0, cond: 0 };
    if (ph === 'g1') { d.scale = lerp(0.66, 0.84, p); d.mito = Math.round(lerp(3, 4, p)); d.prot = Math.round(lerp(8, 16, p)); d.nutOut = 6; }
    else if (ph === 's') { d.scale = 0.85; d.mito = 4; d.prot = 16; d.copied = [0, 1, 2, 3].map(i => clamp((p - i * 0.22) / 0.34, 0, 1)); }
    else if (ph === 'g2') { d.scale = lerp(0.86, 0.94, p); d.mito = Math.round(lerp(4, 6, p)); d.prot = Math.round(lerp(16, 24, p)); d.copied = [1, 1, 1, 1]; }
    else if (ph === 'm') {
      d.scale = 0.94; d.mito = 6; d.prot = 24; d.copied = [1, 1, 1, 1]; d.cond = clamp(p / 0.2, 0, 1);
      d.env = p < 0.5 ? 1 - clamp(p / 0.14, 0, 1) : clamp((p - 0.78) / 0.18, 0, 1);
      d.elong = ease(clamp((p - 0.5) / 0.25, 0, 1)); d.furrow = ease(clamp((p - 0.74) / 0.24, 0, 1)) * 0.93; d.split = p >= 0.985; d.mStage = Math.min(3, Math.floor(p * 4));
    } else { d.scale = 0.78; d.mito = 4; d.prot = 14; }
    if (st.cell) {                                                // checkpoint lab: show exactly the student's cell
      const c = st.cell; d.mito = c.organelles; d.prot = c.proteins; d.copied = [0, 1, 2, 3].map(i => i < c.chromosomes ? 1 : 0); d.nutOut = 0;
      d.scale = st.gate === 'g1' ? 0.84 : 0.92;
    }
    return d;
  }

  /* draw: returns { anchors: [{key, name, x, y}], text } for the legend and the screen-reader description. */
  function draw(ctx, W, H, st) {
    const d = derive(st), t = st.t || 0, K = W / 800, cell = st.cell || null, lab = !!cell;
    ctx.save(); ctx.clearRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.7); bg.addColorStop(0, '#22344a'); bg.addColorStop(1, '#0d1724'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const glow = PHASE_GLOW[st.gate || d.ph] || '#7ea0b5', cx = W / 2, cy = H * 0.5, Rb = Math.min(W * 0.34, H * 0.4) * 1.0;
    const gg = ctx.createRadialGradient(cx, cy, Rb * 0.4, cx, cy, Rb * 1.9); gg.addColorStop(0, glow + '55'); gg.addColorStop(1, glow + '00'); ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
    // dust in the fluid around the cell
    for (let i = 0; i < 46; i++) { const x = (i * 211.7) % W, y = (i * 97.3) % H, a = 0.05 + 0.05 * ((i * 7) % 5) / 5; ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.6, 0, TAU); ctx.fillStyle = 'rgba(200,225,255,' + a + ')'; ctx.fill(); }

    const R = Rb * d.scale, rx = R * (1 + 0.45 * d.elong), ry = R * (1 - 0.1 * d.elong), anchors = [];
    const bodies = d.split ? [[cx - rx * 0.5, rx * 0.5], [cx + rx * 0.5, rx * 0.5]] : [[cx, rx]];

    // nutrients drifting in (G1)
    if (d.nutOut) for (let i = 0; i < d.nutOut; i++) {
      const a = i * TAU / d.nutOut + 0.6, k = (t * 0.12 + i * 0.37) % 1, dist = lerp(R * 1.75, R * 1.04, st.still ? 0.5 : k);
      nutrient(ctx, cx + Math.cos(a) * dist * 1.1, cy + Math.sin(a) * dist * 0.9, K * 1.1, a + t * 0.4);
    }
    // body
    bodies.forEach(([bx, brx], bi) => {
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU, c = Math.cos(a), s = Math.sin(a), neck = d.split ? 0 : d.furrow * Math.exp(-Math.pow(c * brx / (0.2 * brx), 2)); const x = bx + brx * c, y = cy + (d.split ? ry : ry) * s * (1 - neck); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.closePath();
      const g = ctx.createRadialGradient(bx - brx * 0.25, cy - ry * 0.3, ry * 0.1, bx, cy, brx * 1.1); g.addColorStop(0, '#fff0e3'); g.addColorStop(0.55, '#f7d3bf'); g.addColorStop(1, '#e8a98e');
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 5 * K + 1; ctx.strokeStyle = d.ph === 'g0' ? '#9bb6c6' : '#ffe2b8'; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(120,70,50,.45)'; ctx.stroke();
    });

    const mk = Math.max(0.55, K * 1.05);
    // proteins and organelles: slot lists, split between the daughter cells when the cell has divided
    const inCell = (u, v, who) => { const side = u >= 0 ? 1 : -1, c = d.split ? cx + side * rx * 0.5 : cx; const w = d.split ? rx * 0.5 : rx; return [c + u * w * 0.82 - (d.split ? side * u * w * 0.4 : 0), cy + v * ry * 0.82]; };
    const mitoAt = [];
    for (let i = 0; i < d.mito; i++) { const m = MITO[i % MITO.length], [x, y] = inCell(m[0], m[1]); const nuc = !lab && d.env > 0.5 && Math.hypot(x - cx, y - cy) < R * 0.5; if (nuc) continue; mito(ctx, x, y, mk, m[2] * 3, 1); mitoAt.push([x, y]); }
    for (let i = 0; i < d.prot; i++) { const q = PROT[i % PROT.length], [x, y] = inCell(q[0], q[1]); if (Math.hypot(x - cx, y - cy) < R * 0.46 && d.env > 0.4) continue; protein(ctx, x, y, mk); }
    if (lab && st.gate !== 'm') {
      const need = st.gate === 'g1' ? 3 : 1;
      [['nutrients', NUT, cell.nutrients], ['proteins', null, 0], ['organelles', null, 0]].forEach(() => {});
      for (let i = 0; i < need; i++) {            // dashed rings mark what the checkpoint will ask for and the cell does not have yet
        if (cell.organelles <= i) { const m = MITO[i % MITO.length], [x, y] = inCell(m[0], m[1]); ghost(ctx, x, y, 12 * mk); }
        if (cell.proteins <= i) { const q = PROT[i % PROT.length], [x, y] = inCell(q[0], q[1]); ghost(ctx, x, y, 7 * mk); }
      }
      for (let i = 0; i < Math.max(need, cell.nutrients); i++) { const n = NUT[i % NUT.length], [x, y] = inCell(n[0] * 0.95, n[1] * 0.95); if (i < cell.nutrients) nutrient(ctx, x, y, mk * 1.05, i); else ghost(ctx, x, y, 8 * mk); }
    }

    // nucleus
    const nr = R * 0.43, nucAt = (nx, ny, alpha, rr, tag) => {
      ctx.save(); ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(nx, ny, rr, 0, TAU);
      const g = ctx.createRadialGradient(nx - rr * 0.3, ny - rr * 0.3, rr * 0.1, nx, ny, rr); g.addColorStop(0, '#b59cf0'); g.addColorStop(1, '#6c4fc4'); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 3 * K + 1; ctx.strokeStyle = '#e3d8ff'; ctx.stroke(); ctx.beginPath(); ctx.arc(nx, ny, rr + 3 * K + 1, 0, TAU); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(227,216,255,.55)'; ctx.stroke(); ctx.restore();
    };
    const poles = [cx - rx * 0.8, cx + rx * 0.8];
    if (d.ph === 'm' && d.p >= 0.78) { if (d.env > 0.02) nucAt(poles[0] + (d.split ? rx * 0.02 : 0) + rx * 0.1, cy, d.env, R * 0.3); if (d.env > 0.02) nucAt(poles[1] - rx * 0.1, cy, d.env, R * 0.3); }
    else if (d.env > 0.02) { nucAt(cx, cy, d.env, nr); if (d.env > 0.6) { ctx.save(); ctx.globalAlpha = d.env; ctx.beginPath(); ctx.arc(cx + nr * 0.38, cy - nr * 0.1, nr * 0.2, 0, TAU); ctx.fillStyle = '#4b3592'; ctx.fill(); ctx.restore(); } }

    // chromosomes
    const spots = [];   // where each chromosome (or half) is drawn, for labels and damage marks
    const wobble = t * 0.8;
    if (d.ph === 'm') {
      const q = d.p, line = clamp((q - 0.22) / 0.12, 0, 1), apart = clamp((q - 0.5) / 0.25, 0, 1), tel = clamp((q - 0.76) / 0.2, 0, 1);
      const ys = [-1.5, -0.5, 0.5, 1.5];
      // spindle fibers
      if (q > 0.12 && q < 0.8) {
        const a = clamp((q - 0.12) / 0.1, 0, 1) * (1 - clamp((q - 0.7) / 0.1, 0, 1)); ctx.save(); ctx.globalAlpha = 0.55 * a; ctx.lineWidth = 1.4; ctx.strokeStyle = '#fff6d6';
        for (let i = 0; i < 4; i++) {
          const home = [cx + BASE[i][0] * nr, cy + BASE[i][1] * nr], mid = [cx, cy + ys[i] * R * 0.26], pos = [lerp(home[0], mid[0], ease(line)), lerp(home[1], mid[1], ease(line))];
          if (st.cell && st.gate === 'm' && i >= st.cell.attached) continue;
          [0, 1].forEach(s => { const px = s ? poles[1] : poles[0], dx = apart * (s ? 1 : -1) * rx * 0.55 * -(-1); ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(pos[0] + (apart ? (s ? 1 : -1) * apart * rx * 0.62 : 0), pos[1]); ctx.stroke(); });
        }
        ctx.restore();
        [poles[0], poles[1]].forEach(px => { ctx.beginPath(); ctx.arc(px, cy, 4.5 * mk, 0, TAU); ctx.fillStyle = '#fff6d6'; ctx.fill(); });
      }
      for (let i = 0; i < 4; i++) {
        const home = [cx + BASE[i][0] * nr * 1.2, cy + BASE[i][1] * nr * 1.2], mid = [cx, cy + ys[i] * R * 0.26];
        const pos = [lerp(home[0], mid[0], ease(line)), lerp(home[1], mid[1], ease(line))], len = R * 0.3 * lerp(0.5, 1, d.cond), w = lerp(2.4, 6.5 * mk, d.cond) , ang = BASE[i][2] * 0.35;
        if (d.cond < 1) { ctx.save(); ctx.globalAlpha = 1 - d.cond; thread(ctx, home[0], home[1], R * 0.4, BASE[i][2], i, CHROMO[i], 2.6, wobble); thread(ctx, home[0] + 3, home[1] + 3, R * 0.4, BASE[i][2], i, CHROMO[i], 2.6, wobble); ctx.restore(); }
        ctx.save(); ctx.globalAlpha = d.cond;
        if (apart <= 0) { rod(ctx, pos[0], pos[1], -0.62, len, w, CHROMO[i]); rod(ctx, pos[0], pos[1], 0.62, len, w, CHROMO[i]); ctx.beginPath(); ctx.arc(pos[0], pos[1], 3.2 * mk, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); spots.push({ i, x: pos[0], y: pos[1] }); }
        else {
          const off = ease(apart) * rx * 0.62, sh = lerp(1, 0.75, tel);
          [-1, 1].forEach(s => { const x = pos[0] + s * off + s * tel * rx * 0.05; rod(ctx, x, pos[1] * 1 + (tel ? (pos[1] - cy) * -0.45 * tel : 0), s * 0.35 + (s > 0 ? 0 : Math.PI) * 0 + Math.PI / 2 * (1 - apart) , len * sh, w, CHROMO[i]); spots.push({ i, x, y: pos[1] }); });
        }
        ctx.restore();
      }
    } else {
      const blob = d.env;                                         // threads fade out if the nucleus is gone
      for (let i = 0; i < 4; i++) {
        const x = cx + BASE[i][0] * nr * 1.0, y = cy + BASE[i][1] * nr * 1.0, c = d.copied[i], len = nr * 0.78;
        ctx.save(); ctx.globalAlpha = blob;
        thread(ctx, x, y, len, BASE[i][2], i, CHROMO[i], 3, wobble);
        if (c > 0) { ctx.globalAlpha = blob * c; thread(ctx, x + 3.5 * mk, y + 3.5 * mk, len * c, BASE[i][2], i, CHROMO[i], 3, wobble); ctx.beginPath(); ctx.arc(x + 1.5 * mk, y + 1.5 * mk, 2.4 * mk, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
        ctx.restore(); spots.push({ i, x, y });
      }
    }
    if (st.damaged || (cell && cell.damaged)) spots.slice(0, 2).forEach(s => bolt(ctx, s.x, s.y - 4 * mk, mk * 1.15));
    // an unattached chromosome at the M checkpoint is shown with a dashed "no fiber" ring
    if (lab && st.gate === 'm') {
      ctx.save(); ctx.strokeStyle = '#fff6d6'; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.9;
      [poles[0], poles[1]].forEach(px => { ctx.beginPath(); ctx.arc(px, cy, 5 * mk, 0, TAU); ctx.fillStyle = '#fff6d6'; ctx.fill(); });
      ctx.restore();
    }

    /* ----- labels: dots on the drawn structures, and leader lines to text or numbers ----- */
    const want = st.labels || [], A = {};
    const spot0 = spots[0] || { x: cx, y: cy };
    if (d.env > 0.5) A.nucleus = [cx - nr * 0.62, cy - nr * 0.78];
    A.membrane = [cx + rx * 0.72, cy - ry * 0.7];
    if (mitoAt[0]) A.organelle = mitoAt[0];
    if (spots.length) A.chromosome = [spot0.x, spot0.y];
    if (d.nutOut) A.nutrient = [cx + Math.cos(0.6) * R * 1.4 * 1.1, cy + Math.sin(0.6) * R * 1.4 * 0.9];
    if (d.ph === 'm' && d.p > 0.12 && d.p < 0.8) A.spindle = [lerp(poles[0], cx, 0.45), cy - 1];
    if (d.ph === 'm' && d.p > 0.85) A.furrow = [cx, cy - ry * (1 - d.furrow) * 0.9];
    const names = { nucleus: 'Nucleus', membrane: 'Cell membrane', organelle: 'Organelle (mitochondrion)', chromosome: d.ph === 'm' ? 'Chromosome' : 'Chromosome (a thread of DNA)', nutrient: 'Nutrient', spindle: 'Spindle fiber', furrow: 'The cell pinches here' };
    const shown = want.filter(k => A[k]).map((k, n) => ({ key: k, name: names[k], x: A[k][0], y: A[k][1], n: n + 1 }));
    const wide = W >= 620;
    shown.forEach(a => {
      ctx.save(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0d1724'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a.x, a.y, 4.2, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    });
    if (wide) {
      const left = shown.filter(a => a.x < cx).sort((a, b) => a.y - b.y), right = shown.filter(a => a.x >= cx).sort((a, b) => a.y - b.y);
      [[left, 14, 'left'], [right, W - 14, 'right']].forEach(([list, lx, side]) => {
        list.forEach((a, i) => {
          const ly = clamp(a.y, 28 + i * 38, H - 28), text = a.name; ctx.font = '600 15px system-ui, sans-serif'; const tw = ctx.measureText(text).width + 18, bx = side === 'left' ? lx : lx - tw;
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(side === 'left' ? bx + tw : bx, ly); ctx.stroke();
          ctx.fillStyle = 'rgba(8,16,28,.88)'; ctx.beginPath(); ctx.roundRect(bx, ly - 14, tw, 28, 8); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + 9, ly + 1); ctx.restore();
        });
      });
    } else {
      shown.forEach(a => { ctx.save(); const bx = a.x + (a.x < cx ? -14 : 14), by = a.y - 12; ctx.beginPath(); ctx.arc(bx, by, 10, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#0d1724'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#0d1724'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(a.n), bx, by + 1); ctx.restore(); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore(); });
    }
    ctx.restore();
    return { anchors: shown.map(a => ({ key: a.key, name: a.name, n: a.n })), geometry: { cx, cy, R, rx, ry, split: d.split } };
  }

  /* A short text description of the picture, for screen readers. */
  function describe(st, L) {
    const d = derive(st), n = L ? L.PHASE[st.phase] : null;
    if (st.cell) { const c = st.cell; return st.gate === 'm' ? 'A dividing cell with ' + c.attached + ' of 4 chromosomes attached to spindle fibers.' : 'A cell with ' + c.nutrients + ' nutrients, ' + c.proteins + ' proteins, ' + c.organelles + ' organelles and ' + c.chromosomes + ' of 4 chromosomes copied' + (c.damaged ? ', and damaged DNA.' : '.'); }
    let s = 'A cell in ' + (n ? n.name + ' (' + n.title + ')' : st.phase) + '. ';
    if (st.phase === 'g1') s += 'The cell is growing. Nutrients move in. The four chromosomes are single threads.';
    else if (st.phase === 's') s += d.copied.filter(v => v >= 1).length + ' of the 4 chromosomes are copied so far.';
    else if (st.phase === 'g2') s += 'All four chromosomes are copied, each with two joined halves. The nucleus is still there.';
    else if (st.phase === 'm') s += ['The chromosomes are coiling up and the nucleus is breaking down.', 'The chromosomes are lined up across the middle with spindle fibers attached.', 'Each chromosome has split and the halves are moving to opposite ends.', 'Two nuclei are forming and the cell is pinching into two cells.'][d.mStage];
    else s += 'The cell is resting and doing its job. It is not copying its DNA.';
    return s;
  }

  window.CellCycleArt = { draw, derive, describe, PHASE_GLOW, CHROMO };
}());
