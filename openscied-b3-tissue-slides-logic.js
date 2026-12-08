/* Tissue Slides: Healthy vs Cancer. Slide data, progress rules and cleaning of saved work.
   No DOM. Loaded by the page and by node --test tests/openscied-b3-tissue-slides-logic.test.js.

   Every slide is a REAL photograph of a stained tissue slide (nothing is simulated). Each photo comes from
   Wikimedia Commons under CC0, public domain, CC BY or (healthy lung only, approved by the owner) CC BY-SA.
   The same facts are listed in IMAGE-SOURCES.md. Files: assets/tissue-<id>-1600.webp (viewer) and
   assets/tissue-<id>-480.webp (small picture on the slide button).
   Models and limits (also on the page): photos show one small part of one sample, so they cannot show how
   common a pattern is. Captions describe only what each Commons description or the photo itself shows. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.TissueSlidesLogic = api;
}(typeof window === 'object' ? window : globalThis, function () {
  'use strict';
  const C = (author, authorUrl, license, licenseUrl, page) => ({ author, authorUrl, license, licenseUrl, page });
  const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/', BY2 = 'https://creativecommons.org/licenses/by/2.0/',
    BY4 = 'https://creativecommons.org/licenses/by/4.0/', BYSA2 = 'https://creativecommons.org/licenses/by-sa/2.0/',
    PD = 'https://creativecommons.org/publicdomain/mark/1.0/';
  const cm = f => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f.replace(/ /g, '_'));
  const HAGG = 'https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m', UTH = 'https://www.flickr.com/people/euthman/';

  /* SLIDES is filled in by tools; see the tests, which check every file exists and every credit is complete. */
  const SLIDES = [
    /*SLIDES*/
  ];
  const byId = Object.fromEntries(SLIDES.map(s => [s.id, s]));

  const TISSUES = [
    { id: 'lung', name: 'Lung', healthy: 'Healthy lung', cancer: 'Lung cancer',
      look: 'In the lung, cancer cells often crowd the thin, airy walls of the air sacs. Their nuclei are larger, darker and more uneven than in healthy lung cells, and the open, lacy pattern is partly lost.' },
    { id: 'breast', name: 'Breast', healthy: 'Healthy breast', cancer: 'Breast cancer',
      look: 'Healthy breast tissue has small, neat ducts and lobules of evenly sized cells set in fat and connective tissue. In breast cancer, nests or sheets of cells have larger, more uneven nuclei, and they spread out into the fat around them.' },
    { id: 'blood', name: 'Blood', healthy: 'Healthy blood', cancer: 'Blood cancer (leukemia)',
      look: 'Blood is not a solid tissue, so there are no lumps to see. In healthy blood, most cells are small red blood cells and a few white blood cells, each type looking much like the others. In leukemia, too many white blood cells, many of them young and unfinished, crowd the smear.' },
    { id: 'skin', name: 'Skin', healthy: 'Healthy skin', cancer: 'Skin cancer',
      look: 'Healthy skin has an orderly top layer (the epidermis) over a looser layer of fibers (the dermis). In skin cancer, groups of cells with larger, darker, more uneven nuclei grow where they do not belong, such as down into the dermis.' }
  ];
  const TISSUE_IDS = TISSUES.map(t => t.id);

  /* Things students may tick. They are observations, not an answer key: photos differ, so no tick is marked wrong. */
  const OBSERVE = [
    { id: 'nuclei', text: 'The nuclei look bigger or darker.' },
    { id: 'shapes', text: 'The cells vary a lot in size and shape.' },
    { id: 'crowd', text: 'The cells are packed close together.' },
    { id: 'layout', text: 'The normal pattern or layout is lost.' },
    { id: 'spread', text: 'The cells seem to spread into nearby tissue.' },
    { id: 'same', text: 'I could not see a clear difference.' }
  ];

  const slidesOf = (tissue, kind) => SLIDES.filter(s => s.tissue === tissue && s.kind === kind);

  function fresh() {
    return { v: 1, tissue: 'lung', sel: {}, viewed: {}, noticed: {}, explain: '', limit: '', lastVisitedAt: 0 };
  }
  const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  /* Saved work is cleaned, not trusted: unknown ids are dropped, and a missing or wrong choice falls back to the first slide. */
  function clean(raw) {
    const s = fresh(), r = raw && typeof raw === 'object' ? raw : {};
    if (TISSUE_IDS.includes(r.tissue)) s.tissue = r.tissue;
    for (const t of TISSUE_IDS) {
      const pick = r.sel && r.sel[t] || {}, out = {};
      for (const kind of ['healthy', 'cancer']) {
        const list = slidesOf(t, kind);
        out[kind] = list.some(x => x.id === pick[kind]) ? pick[kind] : (list[0] && list[0].id) || '';
      }
      s.sel[t] = out;
      const ticks = r.noticed && Array.isArray(r.noticed[t]) ? r.noticed[t] : [];
      s.noticed[t] = OBSERVE.filter(o => ticks.includes(o.id)).map(o => o.id);
    }
    if (r.viewed && typeof r.viewed === 'object') for (const sl of SLIDES) if (r.viewed[sl.id] === true) s.viewed[sl.id] = true;
    s.explain = text(r.explain, 900); s.limit = text(r.limit, 600);
    s.lastVisitedAt = Number.isFinite(r.lastVisitedAt) && r.lastVisitedAt > 0 ? r.lastVisitedAt : 0;
    return s;
  }

  const viewedCount = (s, tissue, kind) => slidesOf(tissue, kind).filter(x => s.viewed[x.id]).length;
  /* A tissue is compared once a healthy and a cancer slide were viewed and one observation was ticked. */
  const compared = (s, tissue) => viewedCount(s, tissue, 'healthy') > 0 && viewedCount(s, tissue, 'cancer') > 0 && (s.noticed[tissue] || []).length > 0;
  const written = v => typeof v === 'string' && v.trim().length > 0;
  function progress(s) {
    const done = {}; let count = 0;
    for (const t of TISSUE_IDS) { done[t] = compared(s, t); if (done[t]) count++; }
    const explained = written(s.explain), limited = written(s.limit);
    return { done, count, total: TISSUE_IDS.length, explained, limited, complete: count === TISSUE_IDS.length && explained && limited };
  }

  return { SLIDES, byId, TISSUES, TISSUE_IDS, OBSERVE, slidesOf, fresh, clean, viewedCount, compared, progress, cm, C };
}));
