// Runs first in every page's <head>, before anything is drawn (a plain script, so the Content Security
// Policy can forbid inline script):
//  - applies the saved light/dark theme, so the other theme never flashes
//  - when a newer version of the site is published (version.json), loads it instead of a copy the
//    browser kept. The page's own version is in <meta name="site-version">; bump both together.
//  - registers the service worker (sw.js) that lets pages open without a connection, and keeps the browser's
//    offer to add the site to a phone's home screen for app.html
//  - in the Android app (mobile/), hands the pages' downloads to the app, which asks where to save them
(function () {
  // The Android app (mobile/) shows its own copy of the pages at https://albion-crafter/ (Capacitor)
  var androidApp = location.protocol === 'https:' && location.host === 'albion-crafter' && / AlbionCrafterApp$/.test(navigator.userAgent);
  if (androidApp) document.documentElement.classList.add('in-app', 'android-app');
  try { if (localStorage.getItem('aoc.theme') === 'light') document.documentElement.dataset.theme = 'light'; } catch (e) { /* storage blocked */ }
  var meta = document.querySelector('meta[name="site-version"]'), mine = meta && meta.content, hash = location.hash;

  // Service workers only run on https (and on this computer while testing)
  // (not in the Android app: its pages are already inside it)
  if (!androidApp && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    addEventListener('load', function () {
      // ?v= the site version: a new version installs the worker again, which fetches the new files for offline use
      navigator.serviceWorker.register('sw.js?v=' + (/^\d{1,6}$/.test(mine || '') ? mine : '0')).catch(function () { /* stays a plain website */ });
    });
  }
  // The app. Inside the desktop app, or the site added to a phone's home screen, the "Download app" button is
  // hidden (.in-app). Elsewhere it opens app.html, which offers the desktop app. When a phone's browser offers
  // to add the site to the home screen, js/download.js uses that offer (window.aocInstall).
  // The desktop app (desktop/) shows its own copy of the pages at app://albion-crafter/
  if (location.protocol === 'app:') document.documentElement.classList.add('in-app', 'desktop-app');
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

  // Android app: a WebView ignores download links, so a download the page starts (a blob: link with a file
  // name: Tracker backups, CSV lists, saved settings) goes to the app, which opens Android's "save as" screen.
  if (androidApp) {
    // The page's own blobs are kept by address until it lets them go, because the page's policy doesn't let it
    // fetch() a blob: address
    var blobs = {}, make = URL.createObjectURL, drop = URL.revokeObjectURL;
    URL.createObjectURL = function (b) { var u = make.call(URL, b); if (b instanceof Blob) blobs[u] = b; return u; };
    URL.revokeObjectURL = function (u) { delete blobs[u]; return drop.call(URL, u); };
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[download]') : null;
      var app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AlbionCrafter;
      var b = a && blobs[a.href];
      if (!b || !app) return;
      e.preventDefault();
      var name = a.download;
      b.text().then(function (text) { return app.save({ name: name, mime: b.type || 'text/plain', text: text }); })
        .catch(function () { /* not saved: the page's own message still shows */ });
    }, true);
  }

  if (!mine || !window.fetch) return;
  try {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var v = j && String(j.v);
      if (!v || !/^\d{1,6}$/.test(v) || v === mine || new URLSearchParams(location.search).get('v') === v) return;
      location.replace(location.pathname + '?v=' + v + hash);
    }).catch(function () {});
  } catch (e) { /* old browser: keep this copy */ }
})();
