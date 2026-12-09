// Root Hardware — shared motion: scroll-reveal entrance for cards/sections,
// plus the collapsible "reveal form" toggle. Respects prefers-reduced-motion;
// without it (or without JS), everything just displays normally.
(function () {
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', function () {
    // --- scroll reveal ---
    if (!reduced && 'IntersectionObserver' in window) {
      var items = document.querySelectorAll('.card, a.svc');
      items.forEach(function (el) {
        el.setAttribute('data-reveal', '');
        var parent = el.parentElement;
        if (parent && (parent.classList.contains('grid') || parent.classList.contains('faq-list'))) {
          var i = Array.prototype.indexOf.call(parent.children, el);
          el.style.transitionDelay = Math.min(i * 70, 280) + 'ms';
        }
      });
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
      items.forEach(function (el) { io.observe(el); });
    }

    // --- collapsible "reveal form" toggle ---
    document.querySelectorAll('.form-toggle').forEach(function (wrap) {
      var btn = wrap.querySelector('.form-toggle-btn');
      var form = wrap.querySelector('form');
      if (!btn || !form) return;
      btn.addEventListener('click', function () {
        form.classList.remove('is-collapsed');
        form.classList.add('is-revealing');
        btn.style.display = 'none';
        var firstField = form.querySelector('input, select, textarea');
        if (firstField) firstField.focus();
      });
    });
  });
})();
