/* Homepage search across both courses. The course pages are read only when someone starts typing,
   so the homepage stays light. Matching reuses bench-activity-finder.js, so it agrees with each course's own finder.
   No network calls except the same-site course pages, no tracking, and nothing is saved. */
(function () {
  'use strict';
  const form = document.getElementById('home-search-input');
  const status = document.getElementById('home-search-status');
  const list = document.getElementById('home-search-results');
  if (!form || !status || !list || !window.BenchFinder) return;
  const { queryFor, matches, collectCards } = window.BenchFinder;
  const COURSES = [
    { url: 'ap-biology.html', ap: true, name: 'AP Biology' },
    { url: 'openscied-dashboard.html', ap: false, name: 'OpenSciEd' }
  ];
  let cards = null, loading = null;

  function load() {
    if (cards) return Promise.resolve(cards);
    if (!loading) {
      loading = Promise.all(COURSES.map(course =>
        fetch(course.url).then(r => { if (!r.ok) throw new Error(course.url); return r.text(); })
          .then(html => {
            const doc = new DOMParser().parseFromString(html, 'text/html');
            return collectCards(doc, course.ap).map(card => Object.assign(card, { course }));
          })))
        .then(parts => { cards = [].concat(...parts); return cards; })
        .catch(() => { loading = null; throw new Error('load'); });
    }
    return loading;
  }

  function show(value) {
    const q = value.trim();
    list.replaceChildren();
    if (!q) { status.textContent = ''; return; }
    const apQuery = queryFor(q, true), osQuery = queryFor(q, false);
    const found = cards.filter(card => card.course.ap ? matches(card, apQuery) : matches(card, osQuery));
    const n = found.length;
    status.textContent = n === 0
      ? `No activity matches “${q}”. Try a word from a title, such as “osmosis”, “lab 6” or “unit 2”.`
      : `${n} ${n === 1 ? 'activity matches' : 'activities match'} “${q}”.`;
    for (const card of found) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = card.href;
      a.textContent = card.title || card.href;
      const meta = document.createElement('span');
      meta.className = 'home-search-meta';
      meta.textContent = card.course.name + (card.unit ? ' · ' + card.unit : '');
      li.append(a, meta);
      list.append(li);
    }
  }

  let seq = 0;
  form.addEventListener('input', () => {
    const value = form.value, mine = ++seq;
    if (!value.trim()) { show(''); return; }
    status.textContent = 'Searching…';
    load().then(() => { if (mine === seq) show(value); })
      .catch(() => { if (mine === seq) status.textContent = 'Search could not load. Use the course buttons above to browse.'; });
  });
})();
