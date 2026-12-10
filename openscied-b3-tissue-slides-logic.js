/* Investigate Cells. Slide data, progress rules and cleaning of saved work.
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
  const SLIDES = [
    {"id": "lung-normal", "tissue": "lung", "kind": "healthy", "short": "Healthy lung", "title": "Healthy lung", "note": "A small airway sits near the middle. Around it, the air sacs have very thin walls and lots of open space.", "stain": "H&E", "power": "low", "w": 1600, "h": 1088, "credit": {"author": "Yale Rosen", "authorUrl": "https://commons.wikimedia.org/wiki/File:Normal_lung_(5414785258).jpg", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/", "page": "https://commons.wikimedia.org/wiki/File:Normal_lung_(5414785258).jpg"}},
    {"id": "lung-solid", "tissue": "lung", "kind": "cancer", "short": "Packed cells", "title": "Lung adenocarcinoma, solid pattern", "note": "Cancer cells packed tightly together. Their nuclei are large, dark, and different from each other in size and shape.", "stain": "H&E", "power": "high", "w": 1600, "h": 1197, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Histopathology_of_poorly_differentiated_lung_adenocarcinoma.jpg"}},
    {"id": "lung-lepidic", "tissue": "lung", "kind": "cancer", "short": "Lining air sacs", "title": "Lung adenocarcinoma, lepidic growth", "note": "Cancer cells line the walls of the air sacs, so some of the lung’s normal layout is still there. The walls are thicker and crowded with cells.", "stain": "H&E", "power": "low", "w": 1600, "h": 1066, "credit": {"author": "Ed Uthman", "authorUrl": "https://commons.wikimedia.org/wiki/File:Lung_adenocarcinoma_with_lepidic_growth_-_low_magnification.jpg", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "page": "https://commons.wikimedia.org/wiki/File:Lung_adenocarcinoma_with_lepidic_growth_-_low_magnification.jpg"}},
    {"id": "lung-smallcell", "tissue": "lung", "kind": "cancer", "short": "Small cells", "title": "Small cell lung carcinoma (needle sample)", "note": "A needle sample of small cancer cells in dark clumps, with very little room around each nucleus.", "stain": "Cell-smear", "power": "medium", "w": 960, "h": 640, "credit": {"author": "Ed Uthman", "authorUrl": "https://commons.wikimedia.org/wiki/File:Small_Cell_Carcinoma,_Pleural_FNA_(3639048300).jpg", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "page": "https://commons.wikimedia.org/wiki/File:Small_Cell_Carcinoma,_Pleural_FNA_(3639048300).jpg"}},
    {"id": "lung-nsclc", "tissue": "lung", "kind": "cancer", "short": "Odd nuclei", "title": "Non-small cell lung carcinoma (needle sample)", "note": "A needle sample of lung cancer cells. The nuclei vary a lot in size and shape, and some cells are much bigger than others.", "stain": "Cell-smear", "power": "medium", "w": 1280, "h": 852, "credit": {"author": "Ed Uthman", "authorUrl": "https://commons.wikimedia.org/wiki/File:Non-small_Cell_Carcinoma_of_the_Lung,_FNA_(5715460701).jpg", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "page": "https://commons.wikimedia.org/wiki/File:Non-small_Cell_Carcinoma_of_the_Lung,_FNA_(5715460701).jpg"}},
        {"id": "breast-lobule", "tissue": "breast", "kind": "healthy", "short": "One lobule", "title": "Healthy breast lobule", "note": "One healthy lobule: a cluster of small milk-gland tubes, each lined with a neat ring of small, even, dark-purple nuclei. Zoom in to see the individual cells.", "stain": "H&E", "power": "medium", "w": 819, "h": 581, "credit": {"author": "Tim de Bel and colleagues", "authorUrl": "https://commons.wikimedia.org/wiki/File:Breast_lobules.jpg", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/", "page": "https://commons.wikimedia.org/wiki/File:Breast_lobules.jpg"}},
        {"id": "breast-lobules", "tissue": "breast", "kind": "healthy", "short": "One gland, close up", "title": "Healthy breast gland, close up", "note": "One milk gland cut across. A neat ring of cells with round, even nuclei surrounds an open center, inside a thin pink wall.", "stain": "H&E", "power": "high", "w": 1600, "h": 1197, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Normal_breast_acinus.jpg"}},
    {"id": "breast-idc-high", "tissue": "breast", "kind": "cancer", "short": "Nests, close up", "title": "Invasive ductal carcinoma, high power", "note": "Nests of cancer cells with large, uneven nuclei sit among fat cells (the pale round spaces).", "stain": "H&E", "power": "high", "w": 1600, "h": 1197, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Histopathology_of_invasive_ductal_carcinoma,_high_magnification.jpg"}},
    {"id": "breast-idc-low", "tissue": "breast", "kind": "cancer", "short": "Spreading nests", "title": "Invasive ductal carcinoma, low power", "note": "Nests of cancer cells spread through the connective tissue and in between fat cells, instead of staying in tidy ducts.", "stain": "H&E", "power": "low", "w": 1524, "h": 2048, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Histopathology_of_invasive_ductal_carcinoma_of_the_breast.jpg"}},
    {"id": "breast-basal-low", "tissue": "breast", "kind": "cancer", "short": "Sheets, low power", "title": "Basal-like breast cancer, low power", "note": "Large sheets of crowded, dark cells. The pink area is dead tissue (necrosis) inside the tumor.", "stain": "H&E", "power": "low", "w": 950, "h": 1276, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Histopathology_of_basal-like_breast_cancer.jpg"}},
    {"id": "breast-basal-high", "tissue": "breast", "kind": "cancer", "short": "Sheets, high power", "title": "Basal-like breast cancer, high power", "note": "Crowded cells with very uneven nuclei, much bigger and darker than the nuclei in healthy breast tubes.", "stain": "H&E", "power": "high", "w": 950, "h": 1276, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Histopathology_of_basal-like_breast_cancer.jpg"}},
    {"id": "blood-normal", "tissue": "blood", "kind": "healthy", "short": "Healthy blood", "title": "Healthy blood smear", "note": "Almost every cell is a red blood cell: small, round, and pale in the middle. White blood cells are much rarer. Zoom in to look closely.", "stain": "Blood-smear", "power": "medium", "w": 1600, "h": 1199, "credit": {"author": "Yaroslav Stepanyuk and Maxim Borys", "authorUrl": "https://commons.wikimedia.org/wiki/File:Кров_людини.jpg", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/", "page": "https://commons.wikimedia.org/wiki/File:Кров_людини.jpg"}},
    {"id": "blood-neutrophil", "tissue": "blood", "kind": "healthy", "short": "White blood cell", "title": "Healthy blood: a white blood cell", "note": "One white blood cell (a neutrophil) with a nucleus in several lobes, among red blood cells. The small purple dots are platelets.", "stain": "Wright", "power": "high", "w": 1600, "h": 1200, "credit": {"author": "Ajay Kumar Chaurasiya", "authorUrl": "https://commons.wikimedia.org/wiki/File:WBC_(neutrophil)_at_centre,_numerous_erythrocytes_and_platelets_(dot_like_bodies)_in_Wright's_stained_peripheral_blood_smear_(PBS)_microscopy.jpg", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "page": "https://commons.wikimedia.org/wiki/File:WBC_(neutrophil)_at_centre,_numerous_erythrocytes_and_platelets_(dot_like_bodies)_in_Wright's_stained_peripheral_blood_smear_(PBS)_microscopy.jpg"}},
    {"id": "blood-apl", "tissue": "blood", "kind": "cancer", "short": "One leukemia cell", "title": "Acute promyelocytic leukemia cell", "note": "One leukemia cell among red blood cells. It is much bigger than a red cell, and its large nucleus fills most of it.", "stain": "Wright", "power": "high", "w": 1600, "h": 1197, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Peripheral_blood_smear_of_acute_promyelocytic_leukemia,_hypogranular_variant,_source_image_(3).jpg"}},
    {"id": "blood-cmml", "tissue": "blood", "kind": "cancer", "short": "Crowded white cells", "title": "Chronic myelomonocytic leukemia smear", "note": "Far more white blood cells (the purple ones) are crowded among the red cells than in healthy blood.", "stain": "Blood-smear", "power": "low", "w": 1600, "h": 1286, "credit": {"author": "Ed Uthman", "authorUrl": "https://commons.wikimedia.org/wiki/File:Chronic_Myelomonocytic_Leukemia,_Peripheral_Blood_Smear_(50506617237).jpg", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "page": "https://commons.wikimedia.org/wiki/File:Chronic_Myelomonocytic_Leukemia,_Peripheral_Blood_Smear_(50506617237).jpg"}},
    {"id": "skin-normal", "tissue": "skin", "kind": "healthy", "short": "Healthy skin", "title": "Healthy skin", "note": "A thin purple top layer (epidermis) lies over pink, fibrous dermis. A small, harmless cluster of mole cells (a nevus) sits low in the dermis.", "stain": "H&E", "power": "low", "w": 1600, "h": 1200, "credit": {"author": "Kilbad", "authorUrl": "https://commons.wikimedia.org/wiki/File:Normal_Epidermis_and_Dermis_with_Intradermal_Nevus_10x.JPG", "license": "Public domain", "licenseUrl": "https://creativecommons.org/publicdomain/mark/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Normal_Epidermis_and_Dermis_with_Intradermal_Nevus_10x.JPG"}},
    {"id": "skin-melanoma", "tissue": "skin", "kind": "cancer", "short": "Melanoma", "title": "Melanoma, high power", "note": "Groups of large, odd-shaped cancer cells. Some hold brown-black pigment (melanin).", "stain": "H&E", "power": "high", "w": 1600, "h": 1197, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Histopathology_of_invasive_melanoma,_high_magnification.jpg"}},
    {"id": "skin-bcc", "tissue": "skin", "kind": "cancer", "short": "Basal cell, small nests", "title": "Basal cell carcinoma, micronodular", "note": "Dark islands of cancer cells grow down from the top layer into the dermis.", "stain": "H&E", "power": "low", "w": 1085, "h": 741, "credit": {"author": "Mikael Häggström, M.D.", "authorUrl": "https://commons.wikimedia.org/wiki/User:Mikael_H%C3%A4ggstr%C3%B6m", "license": "CC0", "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/", "page": "https://commons.wikimedia.org/wiki/File:Histopathology_of_micronodular_basal-cell_carcinoma.jpg"}},
    {"id": "skin-bcc-nodular", "tissue": "skin", "kind": "cancer", "short": "Basal cell, lump", "title": "Basal cell carcinoma, nodular", "note": "A big purple lump of cancer cells pushes down into the dermis. The pale open space inside it is a gap in the tumor.", "stain": "H&E", "power": "low", "w": 1382, "h": 935, "credit": {"author": "Ed Uthman", "authorUrl": "https://commons.wikimedia.org/wiki/File:Basal_Cell_Carcinoma,_Nodular_Pattern_(6032028849).jpg", "license": "CC BY 2.0", "licenseUrl": "https://creativecommons.org/licenses/by/2.0/", "page": "https://commons.wikimedia.org/wiki/File:Basal_Cell_Carcinoma,_Nodular_Pattern_(6032028849).jpg"}},
    {"id": "skin-scc", "tissue": "skin", "kind": "cancer", "short": "Squamous cell", "title": "Squamous cell carcinoma, skin", "note": "Irregular nests of cancer cells with large, uneven nuclei grow into the tissue below. Pink keratin, a hard protein, shows at the upper right.", "stain": "H&E", "power": "medium", "w": 1280, "h": 848, "credit": {"author": "Valerie R. Yanofsky and colleagues", "authorUrl": "https://commons.wikimedia.org/wiki/File:Micrograph_of_invasive_squamous_cell_carcinoma_-_200x.jpg", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0/", "page": "https://commons.wikimedia.org/wiki/File:Micrograph_of_invasive_squamous_cell_carcinoma_-_200x.jpg"}}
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
    { id: 'alike', text: 'Some parts look alike in healthy and cancer tissue.' },
    { id: 'same', text: 'I could not see a clear difference.' }
  ];

  /* A photo has only so much detail. At full zoom the eyepiece shows about 0.74 x (photo width) / zoom pixels of it across, and the
     field is drawn about 640 pixels wide, so a photo stays sharp only while that is at least 480 pixels (about one photo pixel per
     screen pixel). That gives each photo its own zoom limit, up to 3x, in steps of 0.1. */
  /* Every photo can be zoomed in at least MIN_ZOOM so students can look at the cells. A small photo gets soft when enlarged that far,
     which is why the sharper ones go higher. */
  const MIN_ZOOM = 2;
  const maxZoom = slide => Math.max(MIN_ZOOM, Math.min(3, Math.floor(slide.w / 648 * 10) / 10));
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
  // A saved starter is a scaffold, not a finished answer while any of its blanks remain.
  const hasStarterBlanks = v => typeof v === 'string' && /_{3,}/.test(v);
  function progress(s) {
    const done = {}; let count = 0;
    for (const t of TISSUE_IDS) { done[t] = compared(s, t); if (done[t]) count++; }
    const explained = written(s.explain) && !hasStarterBlanks(s.explain), limited = written(s.limit);
    return { done, count, total: TISSUE_IDS.length, explained, limited, complete: count === TISSUE_IDS.length && explained && limited };
  }

  return { SLIDES, byId, TISSUES, TISSUE_IDS, OBSERVE, slidesOf, maxZoom, MIN_ZOOM, fresh, clean, viewedCount, compared, hasStarterBlanks, progress };
}));
