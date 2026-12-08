// Root Hardware — click-to-copy for the contact email button.
// Uses the Clipboard API with a textarea fallback for older/in-app browsers.
(function () {
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function showFeedback(btn) {
    var lang = document.documentElement.getAttribute('data-lang') || 'pt';
    var msg = lang === 'en'
      ? (btn.getAttribute('data-copied-en') || 'Copied!')
      : (btn.getAttribute('data-copied-pt') || 'Copiado!');
    var restore = btn.getAttribute('data-' + lang) || btn.textContent;
    btn.textContent = msg;
    btn.classList.add('copied');
    clearTimeout(btn._copyTimeout);
    btn._copyTimeout = setTimeout(function () {
      btn.textContent = restore;
      btn.classList.remove('copied');
    }, 1800);
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var text = btn.getAttribute('data-copy');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(
            function () { showFeedback(btn); },
            function () { fallbackCopy(text); showFeedback(btn); }
          );
        } else {
          fallbackCopy(text);
          showFeedback(btn);
        }
      });
    });
  });
})();
