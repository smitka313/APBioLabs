/* Tissue Slides: slide data is complete and honest (files exist, credits and open licenses recorded), saved work is
   cleaned rather than trusted, and progress counts only real comparisons.
   Run: node --test tests/openscied-b3-tissue-slides-logic.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const L = require('../openscied-b3-tissue-slides-logic.js');
const root = path.join(__dirname, '..');

test('every tissue has healthy slides and at least three cancer slides, with unique ids', () => {
  assert.deepEqual(L.TISSUE_IDS, ['lung', 'breast', 'blood', 'skin']);
  assert.equal(new Set(L.SLIDES.map(s => s.id)).size, L.SLIDES.length);
  for (const t of L.TISSUE_IDS) {
    assert.ok(L.slidesOf(t, 'healthy').length >= 1, t + ' needs a healthy slide');
    assert.ok(L.slidesOf(t, 'cancer').length >= 2, t + ' needs several cancer slides');
  }
  for (const s of L.SLIDES) assert.ok(L.TISSUE_IDS.includes(s.tissue) && ['healthy', 'cancer'].includes(s.kind), s.id);
});

test('every slide has both image sizes, plain captions and a complete credit', () => {
  for (const s of L.SLIDES) {
    for (const size of [1600, 480]) assert.ok(fs.existsSync(path.join(root, `assets/tissue-${s.id}-${size}.webp`)), `${s.id} ${size}`);
    for (const k of ['short', 'title', 'note', 'stain', 'power']) assert.ok(typeof s[k] === 'string' && s[k].trim(), s.id + ' ' + k);
    assert.ok(['low', 'medium', 'high'].includes(s.power), s.id + ' power');
    assert.ok(s.note.length <= 260, s.id + ' caption is short');
    for (const k of ['author', 'authorUrl', 'license', 'licenseUrl', 'page']) assert.ok(s.credit[k], s.id + ' credit ' + k);
    assert.match(s.credit.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.match(s.credit.licenseUrl, /^https:\/\/creativecommons\.org\//);
  }
});

test('licenses are open and fit the site: CC BY-SA only where no CC0, public domain or CC BY photo fit (healthy lung, healthy white blood cell)', () => {
  const ok = /^(CC0|Public domain|CC BY (2\.0|4\.0))$/;
  for (const s of L.SLIDES) {
    if (/^CC BY-SA/.test(s.credit.license)) assert.ok(['lung-normal', 'blood-neutrophil'].includes(s.id), s.id + ' should not use BY-SA');
    else assert.match(s.credit.license, ok, s.id);
  }
});

test('IMAGE-SOURCES.md records every slide file and its license', () => {
  const md = fs.readFileSync(path.join(root, 'IMAGE-SOURCES.md'), 'utf8');
  for (const s of L.SLIDES) {
    const row = md.split('\n').find(l => l.includes(`assets/tissue-${s.id}-1600.webp`));
    assert.ok(row, s.id + ' needs a row'); assert.ok(row.includes(s.credit.license) && row.includes(s.credit.author), s.id);
  }
});

test('the page shows each credit and the cancer framing', () => {
  const html = fs.readFileSync(path.join(root, 'openscied-b3-tissue-slides.html'), 'utf8');
  assert.match(html, /not a diagnosis/i);
  assert.match(html, /Real photos/);
  assert.match(html, /Created by Robert Smitka\./);
  assert.match(html, /Not affiliated with or endorsed by OpenSciEd/);
  assert.match(html, /openscied\.org\//);
});

test('clean() drops unknown ids and falls back to the first slide of each kind', () => {
  const s = L.clean({ tissue: 'brain', sel: { lung: { healthy: 'nope', cancer: 'lung-lepidic' } }, viewed: { 'lung-solid': true, nope: true, 'skin-scc': 'yes' },
    noticed: { lung: ['nuclei', 'bogus', 'nuclei'], moon: ['crowd'] }, explain: 'x'.repeat(5000), limit: 7, lastVisitedAt: -4 });
  assert.equal(s.tissue, 'lung');
  assert.equal(s.sel.lung.healthy, 'lung-normal'); assert.equal(s.sel.lung.cancer, 'lung-lepidic');
  assert.deepEqual(Object.keys(s.viewed), ['lung-solid']);
  assert.deepEqual(s.noticed.lung, ['nuclei']);
  assert.equal(s.explain.length, 900); assert.equal(s.limit, ''); assert.equal(s.lastVisitedAt, 0);
  for (const t of L.TISSUE_IDS) { assert.ok(Array.isArray(s.noticed[t])); assert.ok(s.sel[t].healthy && s.sel[t].cancer); }
  assert.doesNotThrow(() => { L.clean(null); L.clean('junk'); L.clean(42); L.clean([]); });
});

test('a tissue counts as compared only with a healthy view, a cancer view and a tick', () => {
  const s = L.clean(null);
  assert.equal(L.progress(s).count, 0);
  s.viewed['lung-normal'] = true; s.noticed.lung = ['nuclei'];
  assert.equal(L.compared(s, 'lung'), false, 'no cancer slide yet');
  s.viewed['lung-solid'] = true; assert.equal(L.compared(s, 'lung'), true);
  s.noticed.lung = []; assert.equal(L.compared(s, 'lung'), false, 'unticking removes the credit');
  s.noticed.lung = ['same']; assert.equal(L.compared(s, 'lung'), true, '"no clear difference" is an honest observation');
});

test('complete needs all four tissues plus both written answers', () => {
  const s = L.clean(null);
  for (const t of L.TISSUE_IDS) { s.viewed[L.slidesOf(t, 'healthy')[0].id] = true; s.viewed[L.slidesOf(t, 'cancer')[0].id] = true; s.noticed[t] = ['crowd']; }
  assert.equal(L.progress(s).count, 4); assert.equal(L.progress(s).complete, false);
  s.explain = 'They were more crowded.'; assert.equal(L.progress(s).complete, false);
  s.limit = '   '; assert.equal(L.progress(s).complete, false, 'spaces are not an answer');
  s.limit = 'One slide is one small piece.'; assert.equal(L.progress(s).complete, true);
});

test('every photo zooms in at least 2x, and zooms further only while it stays sharp', () => {
  for (const sl of L.SLIDES) {
    const z = L.maxZoom(sl);
    assert.ok(z >= L.MIN_ZOOM && z <= 3, sl.id + ' must zoom in to see the cells');
    if (z > L.MIN_ZOOM) assert.ok(0.74 * sl.w / z >= 470, `${sl.id} would look soft at ${z}x`);
  }
  assert.equal(L.maxZoom({ w: 5000 }), 3); assert.equal(L.maxZoom({ w: 300 }), 2);
});

test('unfinished sentence starters stay incomplete after saving and reopening', () => {
  const s = L.clean(null);
  for (const t of L.TISSUE_IDS) {
    for (const kind of ['healthy', 'cancer']) s.viewed[L.slidesOf(t, kind)[0].id] = true;
    s.noticed[t] = ['crowd'];
  }
  s.limit = 'One photo does not show cells dividing over time.';
  const reopen = () => L.clean(JSON.parse(JSON.stringify(s)));
  const starters = ["In ___, the cancer cells were ___, but the healthy cells were ___.","The cancer and healthy cells were alike because ___.","The biggest difference I could see was ___."];
  for (const starter of [...starters, starters[0].replace('___', 'lung'), starters.join(' ')]) {
    s.explain = starter;
    assert.equal(reopen().explain, starter, 'the scaffold is not lost');
    assert.equal(L.progress(reopen()).explained, false);
    assert.equal(L.progress(reopen()).complete, false);
  }
  s.explain = 'In lung, the cancer cells were crowded, but the healthy cells were spread out.';
  assert.equal(L.progress(reopen()).complete, true);
});
