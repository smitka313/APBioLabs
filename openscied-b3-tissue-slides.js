/* Investigate Cells. Two virtual microscopes (Scope) show real slide photographs.
   Students pick a tissue, switch slides, drag and zoom, tick what they notice, and explain.
   Saved work: aplab:openscied:b3-tissue-slides:v1, in this browser only. */
(function () {
  'use strict';
  const L = window.TissueSlidesLogic, api = window.OpenSciEdSaveSession, KEY = 'aplab:openscied:b3-tissue-slides:v1';
  const $ = id => document.getElementById('ts-' + id);
  const say = t => { $('status').textContent = ''; requestAnimationFrame(() => { $('status').textContent = t; }); };
  const el = (tag, attrs = {}, text) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };
  const SIDES = ['healthy', 'cancer'];
  const POWER = { low: 'Low power', medium: 'Medium power', high: 'High power', smear: 'Smear, high power' };

  /* ---------- saved work ---------- */
  // Teacher preview (?preview=teacher): nothing is read from or written to this browser's saved work, and the report is off.
  const preview = new URLSearchParams(location.search).get('preview') === 'teacher';
  let s = L.clean(null), session = null, recovery = false;
  if (!preview) try {
    session = api.open(localStorage, 'b3-tissue-slides', [KEY], undefined, { routeMetadata: ['tissue', 'sel', 'lastVisitedAt'] });
    const raw = session.read(KEY);
    if (raw !== null) s = L.clean(JSON.parse(raw));
  } catch (_) { recovery = true; }
  const student = api?.reportIdentity?.(session, [KEY], () => window.Lab?.identity?.get?.() ?? null) ?? (() => null);
  const savable = () => !recovery && !!session?.check(KEY).ok;
  // Opening the page never starts saved work: nothing is written until the student taps, ticks or types.
  let touched = false;
  const touch = () => { touched = true; };
  function save() {
    if (!touched) return false;
    s.lastVisitedAt = Date.now();
    const p = L.progress(s), out = { ...s, compared: L.TISSUE_IDS.filter(t => p.done[t]) }; // read by the dashboard
    const r = !preview && !recovery && session?.write(KEY, JSON.stringify(out));
    $('save').textContent = preview ? 'Teacher preview: nothing is saved, and reports are off.'
      : r?.ok ? 'Progress stays in this browser unless you choose to download a report.'
      : 'This tab can’t save over work on this device. Use Preview report to keep a copy.';
    if (r?.ok) student();
    return !!r?.ok;
  }

  /* ---------- the two microscopes ---------- */
  const tissue = () => L.TISSUES.find(t => t.id === s.tissue);
  const views = {}, shown = {}, cache = {};
  const WORLD_W = 864;                                  // the slide is 1.35 times the eyepiece field, so there is room to move around
  function makeViews() {
    for (const side of SIDES) {
      const id = 'ts-canvas-' + side;
      if (window.Lab?.fitHeight) Lab.fitHeight('#' + id, 0.75, '380px');
      views[side] = Scope.view('#' + id, {
        aspect: 0.75, world: { w: WORLD_W, h: WORLD_W * 0.75 }, focusLabel: 'Fine focus', maxRes: 1.9, seed: side === 'healthy' ? 11 : 23,
        hud: { mag: () => shown[side] ? (POWER[shown[side].power] || '') + ' · real photo' : '' }
      });
    }
  }
  function loadImage(sl) {
    if (cache[sl.id]) return cache[sl.id];
    cache[sl.id] = new Promise((resolve, reject) => {
      const img = new Image(); img.decoding = 'async';
      img.onload = () => resolve(img); img.onerror = () => reject(new Error('Slide photo did not load'));
      img.src = 'assets/tissue-' + sl.id + '-1600.webp';
    });
    return cache[sl.id];
  }
  async function showSlide(side, id) {
    const sl = L.byId[id]; if (!sl) return;
    shown[side] = sl; s.sel[s.tissue][side] = id;
    renderChips(side); renderCaption(side, true);
    const canvas = $('canvas-' + side);
    canvas.setAttribute('aria-label', (side === 'healthy' ? 'Healthy ' : 'Cancer ') + tissue().name.toLowerCase() + ' slide: ' + sl.title + '. Drag to move around the slide, or use the arrow keys.');
    try {
      const img = await loadImage(sl);
      if (shown[side] !== sl) return;                     // the student already picked another slide
      const w = WORLD_W, h = Math.max(WORLD_W * 0.75, Math.round(WORLD_W * img.naturalHeight / img.naturalWidth));
      views[side].setSpecimen({ render: ctx => ctx.drawImage(img, 0, 0, w, h), world: { w, h }, refocus: false, recenter: true });
      views[side].setMaxZoom(L.maxZoom(sl));              // every photo zooms in at least 2x; sharper photos go further
      views[side].setFocus(views[side].focus.best);
      s.viewed[sl.id] = true; renderCaption(side, false); renderAll(); save();
      say((side === 'healthy' ? 'Healthy' : 'Cancer') + ' slide: ' + sl.title + '.');
    } catch (_) {
      renderCaption(side, false, 'This photo did not load. Check your connection and try another slide.');
    }
  }
  function renderChips(side) {
    const box = $('chips-' + side); box.textContent = '';
    for (const sl of L.slidesOf(s.tissue, side)) {
      const b = el('button', { type: 'button', class: 'ts-chip', 'aria-pressed': String(shown[side] === sl) });
      const img = el('img', { src: 'assets/tissue-' + sl.id + '-480.webp', alt: '', width: '80', height: '54', loading: 'lazy', decoding: 'async' });
      const label = el('span', {}, sl.short);
      b.append(img, label);
      if (s.viewed[sl.id]) b.append(el('span', { class: 'ts-seen' }, '✓ Seen'));
      b.setAttribute('aria-label', sl.short + (s.viewed[sl.id] ? ', seen' : ''));
      b.addEventListener('click', () => { touch(); showSlide(side, sl.id); });
      box.append(b);
    }
  }
  function renderCaption(side, loading, err) {
    const sl = shown[side], box = $('cap-' + side); box.textContent = '';
    if (!sl) return;
    box.append(el('strong', {}, sl.title));
    if (err) { box.append(el('span', { class: 'ts-meta' }, err)); return; }
    if (loading && !s.viewed[sl.id]) box.append(el('span', { class: 'ts-loading' }, 'Loading the slide…'));
    else box.append(el('span', {}, sl.note));
    box.append(el('span', { class: 'ts-meta' }, sl.stain + ' stain · ' + (POWER[sl.power] || '')));
    const c = sl.credit, credit = el('span', { class: 'ts-credit' });
    credit.append('Photo: ', el('a', { href: c.authorUrl, rel: 'noopener' }, c.author), ', ', el('a', { href: c.licenseUrl, rel: 'noopener' }, c.license), ', via ', el('a', { href: c.page, rel: 'noopener' }, 'Wikimedia Commons'), '. Resized.');
    box.append(credit);
  }

  /* ---------- tissue buttons, observations, evidence ---------- */
  function renderTabs() {
    const box = $('tabs'); box.textContent = '';
    for (const t of L.TISSUES) {
      const b = el('button', { type: 'button', class: 'ts-tab', 'aria-pressed': String(t.id === s.tissue) }, t.name);
      if (L.compared(s, t.id)) { b.append(el('span', { class: 'ts-tick', 'aria-hidden': 'true' }, '✓')); b.setAttribute('aria-label', t.name + ', compared'); }
      b.addEventListener('click', () => { touch(); chooseTissue(t.id); });
      box.append(b);
    }
    const p = L.progress(s);
    $('progress').textContent = p.count + ' of ' + p.total + ' tissues compared. A tissue counts once you view a healthy slide and a cancer slide and tick what you notice.';
  }
  function renderChecks() {
    const t = tissue(), box = $('checks'), keep = box.querySelector('legend');
    box.textContent = ''; box.append(keep || el('legend', { class: 'sr-only' }, 'Similarities and differences I noticed'));
    $('compare-name').textContent = t.name.toLowerCase();
    for (const o of L.OBSERVE) {
      const id = 'ts-ob-' + o.id, lab = el('label', { class: 'ts-check', for: id });
      const cb = el('input', { type: 'checkbox', id, value: o.id }); cb.checked = s.noticed[s.tissue].includes(o.id);
      cb.addEventListener('change', () => {
        touch();
        const set = new Set(s.noticed[s.tissue]); cb.checked ? set.add(o.id) : set.delete(o.id);
        s.noticed[s.tissue] = L.OBSERVE.filter(x => set.has(x.id)).map(x => x.id);
        renderAll(); save();
      });
      lab.append(cb, el('span', {}, o.text)); box.append(lab);
    }
    renderReveal();
  }
  function renderReveal() {
    const box = $('reveal'), t = tissue(), ok = L.compared(s, s.tissue);
    box.hidden = !ok; box.textContent = '';
    if (!ok) return;
    box.append(el('h3', {}, 'What pathologists look for in ' + t.name.toLowerCase() + ' tissue'), el('p', {}, t.look),
      el('p', { class: 'ts-hint' }, 'Slides vary, so you may not see every feature in every photo.'));
  }
  function renderEvidence() {
    const ul = $('ev-list'); ul.textContent = '';
    for (const t of L.TISSUES) {
      const li = el('li'), got = s.noticed[t.id].map(id => L.OBSERVE.find(o => o.id === id).text.replace(/\.$/, '').replace(/^The /, '').replace(/^I /, 'I '));
      li.append(el('strong', {}, t.name + (L.compared(s, t.id) ? ' ✓' : '')),
        el('span', {}, 'Slides seen: ' + L.viewedCount(s, t.id, 'healthy') + ' of ' + L.slidesOf(t.id, 'healthy').length + ' healthy, ' + L.viewedCount(s, t.id, 'cancer') + ' of ' + L.slidesOf(t.id, 'cancer').length + ' cancer.'),
        document.createElement('br'), el('span', {}, got.length ? 'I noticed: ' + got.join('; ') + '.' : 'Nothing ticked yet.'));
      ul.append(li);
    }
  }
  function renderSummary() {
    const p = L.progress(s), left = [];
    if (p.count < p.total) left.push((p.total - p.count) + ' more ' + (p.total - p.count === 1 ? 'tissue' : 'tissues') + ' to compare');
    if (!p.explained) left.push(L.hasStarterBlanks(s.explain) ? 'fill in or remove the blanks in your explanation' : 'your explanation');
    if (!p.limited) left.push('what a photo cannot tell you');
    $('summary').textContent = p.complete ? 'All four tissues are compared and both answers are written. Download or preview your report to hand it in.' : 'Still to do: ' + left.join(', ') + '.';
  }
  function renderAll() { renderTabs(); renderChips('healthy'); renderChips('cancer'); renderChecks(); renderEvidence(); renderSummary(); }

  function chooseTissue(id) {
    s.tissue = id; const t = tissue();
    $('vh-healthy').textContent = t.healthy; $('vh-cancer').textContent = t.cancer;
    for (const side of SIDES) shown[side] = null;
    renderAll();
    for (const side of SIDES) showSlide(side, s.sel[id][side]);
    save(); say(t.name + ' slides.');
  }

  /* ---------- written answers ---------- */
  for (const id of ['explain', 'limit']) {
    const ta = $(id); ta.value = s[id];
    ta.addEventListener('input', () => { touch(); s[id] = ta.value; renderSummary(); save(); });
  }

  /* Sentence starters add a few words to the answer box; the student finishes the sentence. */
  const STARTERS = ['In ___, the cancer cells were ___, but the healthy cells were ___.', 'The cancer and healthy cells were alike because ___.', 'The biggest difference I could see was ___.'];
  const startBox = $('starters');
  for (const text of STARTERS) {
    const b = el('button', { type: 'button', class: 'ts-starter' }, text);
    b.setAttribute('aria-label', 'Add starter: ' + text);
    b.addEventListener('click', () => {
      const ta = $('explain'); ta.value = (ta.value.trim() ? ta.value.replace(/\s*$/, '') + ' ' : '') + text; ta.focus();
      ta.dispatchEvent(new Event('input', { bubbles: true })); say('Starter added to your answer.');
    });
    startBox.append(b);
  }

  /* ---------- credits and report ---------- */
  const credits = $('credit-list');
  for (const sl of L.SLIDES) {
    const li = el('li'), c = sl.credit;
    li.append(el('strong', {}, sl.title + ': '), el('a', { href: c.authorUrl, rel: 'noopener' }, c.author), ', ', el('a', { href: c.licenseUrl, rel: 'noopener' }, c.license), ', ', el('a', { href: c.page, rel: 'noopener' }, 'Commons page'), '. Resized and saved as WebP.');
    credits.append(li);
  }
  function collectReport() {
    const p = L.progress(s);
    const missing = []; for (const t of L.TISSUES) if (!p.done[t.id]) missing.push('Compare ' + t.name.toLowerCase() + ' slides.');
    if (!p.explained) missing.push(L.hasStarterBlanks(s.explain) ? 'Fill in or remove the blanks in your explanation.' : 'Write your explanation.');
    if (!p.limited) missing.push('Write what a photo cannot tell you.');
    return {
      title: 'Investigate Cells', unit: 'OpenSciEd Biology B.3 · Lesson 2 companion',
      source: 'Real photographs of stained tissue slides from Wikimedia Commons (credited in the activity). Not simulated. Not a diagnosis.',
      status: !savable() ? 'recovery' : p.complete ? 'final' : 'draft', student: student(), missing,
      keyResults: [
        { label: 'Tissues compared', value: p.count + ' of ' + p.total },
        { label: 'Slides viewed', value: Object.keys(s.viewed).length + ' of ' + L.SLIDES.length }
      ],
      sections: [
        { title: 'What I noticed', items: [{ type: 'table', title: 'Cancer slides compared with healthy tissue', columns: ['Tissue', 'Slides viewed', 'What I noticed'],
          rows: L.TISSUES.map(t => [t.name, L.viewedCount(s, t.id, 'healthy') + ' healthy, ' + L.viewedCount(s, t.id, 'cancer') + ' cancer',
            s.noticed[t.id].map(id => L.OBSERVE.find(o => o.id === id).text).join(' ') || 'Nothing ticked.']) }] },
        { title: 'My explanation', items: [{ type: 'text', text: s.explain.trim() || 'Not answered.' }] },
        { title: 'What a photo cannot tell you', items: [{ type: 'text', text: s.limit.trim() || 'Not answered.' }] }
      ]
    };
  }
  if (preview) { $('report')?.append(el('p', { class: 'ts-hint' }, 'Reports are off in teacher preview, so a preview cannot be handed in as student work.')); }
  else window.OpenSciEdSubmission?.mount({ target: '#ts-report', filename: 'tissue-slides', collect: collectReport });

  /* ---------- start ---------- */
  makeViews();
  chooseTissue(s.tissue);
  if (recovery) say('Saved work could not be opened in this tab. Use Preview report to keep a copy of new work.');
})();
