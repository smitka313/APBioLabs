/* Directions boxes (details.ose-directions, details.cr-directions) start open. When a student closes one,
   it stays closed on this device the next time they open the page; if they reopen it, it stays open.
   Only the student's own clicks on the summary are remembered: a page script that opens or closes a box
   (for example Cell Cycle collapsing its game box during play) is not a preference.
   Stored per page and box in localStorage key "aplab:pref:directions" (a convenience only; never student work). */
(function () {
  'use strict';
  var KEY = 'aplab:pref:directions';
  var SEL = 'details.ose-directions, details.cr-directions';
  var page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');
  function read() { try { var v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } }
  function write(m) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (_) {} }
  // A box's name: its id, or (for boxes without one) the nearest element with an id plus its position there.
  function keyOf(d) {
    if (d.id) return page + '#' + d.id;
    var host = d.parentElement && d.parentElement.closest('[id]');
    var list = Array.prototype.slice.call((host || document).querySelectorAll(SEL));
    return page + '#' + (host ? host.id : '') + ':' + list.indexOf(d);
  }
  function apply(d) {
    if (d.dataset.oseDirReady) return;
    d.dataset.oseDirReady = '1';
    var v = read()[keyOf(d)];
    if (v === 'closed' || v === 'open') { d.open = v === 'open'; d.dataset.studentPref = v; }
  }
  function applyAll(root) { Array.prototype.forEach.call(root.querySelectorAll(SEL), apply); }
  // Remember the state after the student's click on a summary (mouse, touch, Enter or Space all fire click).
  document.addEventListener('click', function (e) {
    var s = e.target.closest && e.target.closest('summary');
    var d = s && s.parentElement;
    if (!d || !d.matches(SEL) || s !== d.querySelector('summary')) return;
    setTimeout(function () { var m = read(), k = keyOf(d); m[k] = d.open ? 'open' : 'closed'; d.dataset.studentPref = m[k]; write(m); }, 0);
  }, true);
  // Every Directions box is in the page's HTML, so apply saved choices now and once more after load (for a box a
  // script builds during start-up). No DOM watcher: animated activities (Carbon Journey) add nodes many times a second,
  // and scanning each one slowed the game until it stalled.
  applyAll(document);
  window.addEventListener('load', function () { applyAll(document); });
  window.OSEDirections = { keyOf: keyOf };
})();
