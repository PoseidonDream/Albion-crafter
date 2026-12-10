// Runs first in every page's <head>, before anything is drawn (a plain script, so the Content Security
// Policy can forbid inline script):
//  - applies the saved light/dark theme, so the other theme never flashes
//  - when a newer version of the site is published (version.json), loads it instead of a copy the
//    browser kept. The page's own version is in <meta name="site-version">; bump both together.
//  - the installable app: registers the service worker (sw.js) that lets pages open without a connection,
//    and makes the header's "Download app" button install the site when the browser offers to.
(function () {
  try { if (localStorage.getItem('aoc.theme') === 'light') document.documentElement.dataset.theme = 'light'; } catch (e) { /* storage blocked */ }
  var meta = document.querySelector('meta[name="site-version"]'), mine = meta && meta.content, hash = location.hash;

  // Service workers only run on https (and on this computer while testing)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    addEventListener('load', function () {
      // ?v= the site version: a new version installs the worker again, which fetches the new files for offline use
      navigator.serviceWorker.register('sw.js?v=' + (/^\d{1,6}$/.test(mine || '') ? mine : '0')).catch(function () { /* stays a plain website */ });
    });
  }
  // The app. Inside the installed app the "Download app" button is hidden (.in-app). Elsewhere, when the browser
  // offers to install the site (Chrome, Edge), the button installs it at once; otherwise it opens app.html,
  // which shows how. js/download.js uses window.aocInstall too.
  try { if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) document.documentElement.classList.add('in-app'); } catch (e) { /* old browser */ }
  var offer = null;
  window.aocInstall = {
    ready: function () { return !!offer; },
    // -> 'accepted' | 'dismissed' | 'none'. The browser offers again later if you said no.
    prompt: function () {
      if (!offer) return Promise.resolve('none');
      var o = offer; offer = null;
      o.prompt();
      return o.userChoice.then(function (c) { return (c && c.outcome) || 'dismissed'; }, function () { return 'dismissed'; });
    }
  };
  function changed() { try { document.dispatchEvent(new Event('aoc-install')); } catch (e) { /* old browser */ } }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); offer = e; changed(); });
  addEventListener('appinstalled', function () {
    offer = null;
    try { localStorage.setItem('aoc.appInstalled', String(Date.now())); } catch (e) { /* storage blocked */ }
    changed();
  });
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[data-install]');
    if (!a || !offer || location.pathname.slice(-8) === 'app.html') return; // no offer: the link opens app.html
    e.preventDefault();
    window.aocInstall.prompt();
  });

  if (!mine || !window.fetch) return;
  try {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var v = j && String(j.v);
      if (!v || !/^\d{1,6}$/.test(v) || v === mine || new URLSearchParams(location.search).get('v') === v) return;
      location.replace(location.pathname + '?v=' + v + hash);
    }).catch(function () {});
  } catch (e) { /* old browser: keep this copy */ }
})();
