// Albion Crafter, the desktop app. It shows its own copy of the pages (desktop/site, copied from the site when
// the app is built), served at app://albion-crafter/, so it never loads the website: its records and settings
// are its own, and every page opens without a connection. Online, it still fetches market prices from the
// Albion Online Data Project and item pictures from Albion's own site, like the website does.
// Links to anywhere else open in your browser.
'use strict';
const { app, BrowserWindow, protocol, shell, session, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const HOST = 'albion-crafter';
const ORIGIN = `app://${HOST}`;
const SITE = path.join(__dirname, 'site');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8'
};

// A standard, secure scheme: pages get a real origin (app://albion-crafter), so localStorage, modules and the
// pages' Content Security Policy ('self') work as on the website.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, codeCache: true } }
]);

// One window: opening the app again brings the open one forward.
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

async function serve(request) {
  let url;
  try { url = new URL(request.url); } catch { return new Response('Not found', { status: 404 }); }
  if (url.host !== HOST) return new Response('Not found', { status: 404 });
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(SITE, rel));
  if (!file.startsWith(SITE + path.sep)) return new Response('Not found', { status: 404 }); // nothing outside site/
  try {
    const body = await fs.readFile(file);
    return new Response(body, { headers: { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

// (Node's URL gives app: addresses no origin, so the scheme and host are compared)
const own = u => { try { const x = new URL(u); return x.protocol === 'app:' && x.host === HOST; } catch { return false; } };
const web = u => { try { return ['https:', 'http:'].includes(new URL(u).protocol); } catch { return false; } };

function createWindow() {
  win = new BrowserWindow({
    width: 1320, height: 880, minWidth: 360, minHeight: 480,
    title: 'Albion Crafter',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: '#0d141b',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  win.once('ready-to-show', () => win.show());
  // Only the app's own pages open in its window; web links open in your browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (own(url)) { win.loadURL(url); return { action: 'deny' }; }
    if (web(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (own(url)) return;
    e.preventDefault();
    if (web(url)) shell.openExternal(url);
  });
  win.loadURL(`${ORIGIN}/index.html`);
}

app.whenReady().then(() => {
  protocol.handle('app', serve);
  const ses = session.defaultSession;
  ses.setUserAgent(`${ses.getUserAgent()} AlbionCrafterApp/${app.getVersion()}`);
  // The Tracker reads Albion Crafter Link on this computer (127.0.0.1); nothing else is asked for or given
  const allowed = p => /local-network|loopback/i.test(String(p));
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(allowed(permission)));
  ses.setPermissionCheckHandler((wc, permission) => allowed(permission));

  if (process.platform !== 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'App', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' }, { role: 'toggleDevTools' }] }
  ]));
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
// Nothing loads into the app's window but its own pages
app.on('web-contents-created', (e, wc) => { wc.on('will-attach-webview', ev => ev.preventDefault()); });
