// Service worker: makes the site an installable app that opens without a connection.
//  - Online, everything comes from the network first, so a new version of the site shows up at once. A copy
//    of each page, script, style and data file is kept as it loads.
//  - Offline (or when the network takes too long), the kept copy is used.
//  - On install, every page and everything it loads is fetched once, so any page opens offline after one
//    visit online. Pages register this as sw.js?v=<site version>, so a new version installs again and
//    fetches the new files.
//  - Copies are kept by path, without ?v=: the ?v= on the site's scripts only makes browsers fetch them
//    again, every ?v= of a file is the same file.
// Market prices come from another site and aren't touched here: the pages keep their own copy in the
// browser's storage. Nothing here sends anything anywhere.
const CACHE = 'aoc-v1';
const PAGES = ['./', 'index.html', 'refining.html', 'trade.html', 'laborers.html', 'tracker.html', 'profile.html', 'app.html'];
const EXTRA = ['manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png', 'data/items.json', 'data/names-tr.json'];
const NEVER = ['version.json', 'sw.js'];      // always asked for fresh
const PAGE_WAIT = 4000, FILE_WAIT = 8000;     // slower than this online: use the kept copy, if there is one
const MAX_FILES = 150;
const OWN = /^[\w./-]+(\?v=\d{1,6})?$/;       // the site's own files, as pages and scripts refer to them
const SCOPE = new URL(self.registration.scope);

self.addEventListener('install', e => { e.waitUntil(keepAll().then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('aoc-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return; // prices, fonts, item icons
  if (NEVER.includes(url.pathname.slice(SCOPE.pathname.length))) return;
  if (req.mode === 'navigate') e.respondWith(page(e, url));
  else e.respondWith(file(e, url));
});

const keyOf = url => url.origin + url.pathname;

async function page(e, url) {
  const res = await fresh(e, e.request, keyOf(url), PAGE_WAIT);
  if (res) return res;
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline · Albion Crafter</title>
    <body style="font-family:system-ui,sans-serif;background:#0d141b;color:#e5ecf2;padding:24px;line-height:1.5"><h1 style="font-size:20px">You're offline</h1>
    <p>This page hasn't been saved on this device yet. Open it once while you're online and it will open without a connection after that.</p>
    <p><a style="color:#4fb3e0" href="${SCOPE.pathname}index.html">Crafting</a> · <a style="color:#4fb3e0" href="${SCOPE.pathname}tracker.html">Tracker</a></p></body>`,
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function file(e, url) {
  return (await fresh(e, e.request, keyOf(url), FILE_WAIT)) || Response.error();
}

// The network, unless it fails or takes longer than `wait` while there's a kept copy. Keeps what it gets.
async function fresh(e, req, key, wait) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then(res => {
    if (res.ok && res.type === 'basic') e.waitUntil(keep(cache, key, res.clone()).catch(() => {}));
    return res;
  });
  net.catch(() => {});
  const first = await Promise.race([net, new Promise(r => setTimeout(r, wait, null))]).catch(() => null);
  if (first) return first;
  const hit = await cache.match(key);
  if (hit) return hit;
  try { return await net; } catch { return null; }
}

// Keep a copy, unless the one kept is the same (unchanged on the server)
async function keep(cache, key, res) {
  const old = await cache.match(key);
  if (old && same(old, res)) return;
  // A page reached through a redirect can't answer a page request later: keep its content as a plain response
  const body = res.redirected ? new Response(await res.blob(), { status: res.status, headers: res.headers }) : res;
  await cache.put(key, body);
}
const same = (a, b) => {
  const h = n => [a.headers.get(n), b.headers.get(n)];
  const [ea, eb] = h('etag'), [la, lb] = h('last-modified'), [sa, sb] = h('content-length');
  return ea && eb ? ea === eb : !!(la && la === lb && sa === sb);
};

// Every page, and every file of the site's own that a page or script refers to
async function keepAll() {
  const cache = await caches.open(CACHE);
  const seen = new Set(), queue = [...PAGES, ...EXTRA];
  while (queue.length && seen.size < MAX_FILES) {
    const path = queue.shift(), id = path.replace(/\?.*$/, ''); // each file once, whatever its ?v=
    if (seen.has(id)) continue;
    seen.add(id);
    try {
      const res = await fetch(new Request(new URL(path, SCOPE), { cache: 'no-cache' }));
      if (!res.ok || res.type !== 'basic') continue;
      if (/\.(html|js)(\?|$)|^\.\/$/.test(path)) for (const ref of refs(await res.clone().text(), path)) queue.push(ref);
      await keep(cache, keyOf(new URL(path, SCOPE)), res);
    } catch { /* offline, or gone: kept the next time it loads */ }
  }
}
// src="…" and href="…" in a page; import … from '…' and import('…') in a script; as paths inside the site
function refs(text, from) {
  const base = new URL(from, SCOPE), out = [];
  const re = /\b(?:src|href)="([^"#]+)"|\bfrom\s*'([^']+)'|\bimport\s*\(\s*'([^']+)'\s*\)|\bimport\s*'([^']+)'/g;
  for (let m; (m = re.exec(text));) {
    let u;
    try { u = new URL(m[1] || m[2] || m[3] || m[4], base); } catch { continue; }
    if (u.origin !== SCOPE.origin || !u.pathname.startsWith(SCOPE.pathname)) continue;
    const rel = u.pathname.slice(SCOPE.pathname.length) + u.search;
    if (rel && OWN.test(rel) && !NEVER.includes(u.pathname.slice(SCOPE.pathname.length))) out.push(rel);
  }
  return out;
}
