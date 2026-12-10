// Runs first in every page's <head>, before anything is drawn (a plain script, so the Content Security
// Policy can forbid inline script):
//  - applies the saved light/dark theme, so the other theme never flashes
//  - when a newer version of the site is published (version.json), loads it instead of a copy the
//    browser kept. The page's own version is in <meta name="site-version">; bump both together.
//  - the installable app: registers the service worker (sw.js) that lets pages open without a connection,
//    and shows an "Install app" button in the header when the browser offers to install the site.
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
  var offer = null;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); offer = e; installButton(); });
  addEventListener('appinstalled', function () { offer = null; var b = document.getElementById('installBtn'); if (b) b.remove(); });
  function installButton() {
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', installButton); return; }
    var bar = document.querySelector('.bar-right');
    if (!bar || !offer || document.getElementById('installBtn')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn theme-btn'; b.id = 'installBtn'; b.textContent = 'Install app';
    b.title = 'Add Albion Crafter to your home screen or desktop: it opens in its own window and works without a connection';
    b.addEventListener('click', function () {
      if (!offer) return;
      offer.prompt();
      offer.userChoice.then(function () { b.remove(); }).catch(function () {}); // the browser offers again later if you said no
      offer = null;
    });
    bar.insertBefore(b, bar.firstChild);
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
