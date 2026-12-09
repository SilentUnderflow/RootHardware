// Root Hardware — when the page is actually reloaded (F5 / refresh), always
// start back at the top, even if the URL still carries a #section from an
// earlier in-page nav click. Normal clicks on the nav links (#services etc.)
// still scroll to that section as usual — this only kicks in on a real reload.
//
// Must run as early as possible (before body/CSS load), so the browser's own
// scroll-position restore never gets a chance to jump down first.
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

window.addEventListener('load', function () {
  var entries = performance.getEntriesByType && performance.getEntriesByType('navigation');
  var isReload = entries && entries[0]
    ? entries[0].type === 'reload'
    : !!(performance.navigation && performance.navigation.type === 1);

  if (isReload) {
    if (location.hash) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    window.scrollTo(0, 0);
  }
});
