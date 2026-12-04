// Mejora progresiva: sin JS se ven los 8 días completos (lo que lee Google).
// Con JS: selector de día, navegación anterior/siguiente, filtro por actividad y deep-link (#day-N).
(function () {
  'use strict';
  var section = document.querySelector('.itinerary');
  if (!section) return;
  var days = Array.prototype.slice.call(section.querySelectorAll('.day'));
  var controls = section.querySelector('.itinerary-controls');
  var pager = section.querySelector('.pager');
  var tabs = Array.prototype.slice.call(section.querySelectorAll('.day-tabs [role="tab"]'));
  var allBtn = section.querySelector('button.all');
  var boxes = Array.prototype.slice.call(section.querySelectorAll('.filters input'));
  var status = section.querySelector('.filter-status');
  var current = 'all';

  controls.hidden = false;
  section.classList.add('is-enhanced');

  function show(target, updateHash) {
    current = target;
    days.forEach(function (el) {
      el.hidden = target !== 'all' && el.getAttribute('data-day') !== String(target);
    });
    tabs.forEach(function (b) {
      var on = b.getAttribute('data-target') === String(target);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('active', on);
    });
    pager.hidden = target === 'all';
    if (allBtn) allBtn.hidden = target === 'all';
    if (updateHash && history.replaceState) {
      history.replaceState(null, '', target === 'all' ? location.pathname + location.search : '#day-' + target);
    }
  }

  tabs.forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-target'), true); });
  });
  if (allBtn) allBtn.addEventListener('click', function () { show('all', true); });

  pager.addEventListener('click', function (e) {
    var step = Number(e.target.getAttribute('data-step'));
    if (!step || current === 'all') return;
    var next = Math.min(days.length, Math.max(1, Number(current) + step));
    show(next, true);
  });

  function applyFilter() {
    var wanted = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
    var count = 0;
    days.forEach(function (el) {
      var acts = el.getAttribute('data-activities').split(' ');
      var match = wanted.length > 0 && wanted.every(function (w) { return acts.indexOf(w) !== -1; });
      el.classList.toggle('match', match);
      if (match) count++;
    });
    status.textContent = wanted.length ? count + ' of ' + days.length + ' days include ' + wanted.join(' + ').replace(/-/g, ' ') : '';
  }
  boxes.forEach(function (b) { b.addEventListener('change', applyFilter); });

  var m = /^#day-(\d+)$/.exec(location.hash);
  show(m ? m[1] : 'all', false);
})();
