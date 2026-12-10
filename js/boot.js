// Runs first in every page's <head>, before anything is drawn (a plain script, so the Content Security
// Policy can forbid inline script):
//  - applies the saved light/dark theme, so the other theme never flashes
//  - when a newer version of the site is published (version.json), loads it instead of a copy the
//    browser kept. The page's own version is in <meta name="site-version">; bump both together.
(function () {
  try { if (localStorage.getItem('aoc.theme') === 'light') document.documentElement.dataset.theme = 'light'; } catch (e) { /* storage blocked */ }
  var meta = document.querySelector('meta[name="site-version"]'), mine = meta && meta.content, hash = location.hash;
  if (!mine || !window.fetch) return;
  try {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var v = j && String(j.v);
      if (!v || !/^\d{1,6}$/.test(v) || v === mine || new URLSearchParams(location.search).get('v') === v) return;
      location.replace(location.pathname + '?v=' + v + hash);
    }).catch(function () {});
  } catch (e) { /* old browser: keep this copy */ }
})();
