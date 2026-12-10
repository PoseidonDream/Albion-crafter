// Albion Crafter, the desktop app. It shows its own copy of the pages (desktop/site, copied from the site when
// the app is built), served at app://albion-crafter/, so it never loads the website: its records and settings
// are its own, and every page opens without a connection. Online, it still fetches market prices from the
// Albion Online Data Project and item pictures from Albion's own site, like the website does.
// Links to anywhere else open in your browser.
// It updates itself: new versions come from the GitHub release the download page links to ("app").
'use strict';
const { app, BrowserWindow, protocol, shell, session, Menu, dialog } = require('electron');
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
  startUpdates();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

/* ---------- updating itself ----------
   electron-updater reads latest.yml / latest-linux.yml / latest-mac.yml from the "app" release (the address is
   in package.json, build.publish) and compares its version with this one. Windows and Linux download the new
   version in the background and install it when you restart (or the next time you quit). A Mac only installs
   updates signed by Apple, which this app isn't, so there it says a new version is out and opens the download
   page. Checked a few seconds after start and every 4 hours; offline, nothing happens. */
const DOWNLOAD_PAGE = 'https://poseidondream.github.io/Albion-crafter/app.html';
const CHECK_EVERY = 4 * 60 * 60 * 1000;
function startUpdates() {
  if (!app.isPackaged) return; // npm start: nothing to update
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch { return; }
  const mac = process.platform === 'darwin';
  autoUpdater.autoDownload = !mac;
  autoUpdater.autoInstallOnAppQuit = !mac;
  autoUpdater.logger = null;
  let told = '';
  autoUpdater.on('error', () => { /* offline, or the release is being replaced: try again next time */ });
  autoUpdater.on('update-available', async info => {
    if (!mac || told === info.version) return;
    told = info.version;
    const { response } = await dialog.showMessageBox(win, {
      type: 'info', buttons: ['Download', 'Later'], defaultId: 0, cancelId: 1, title: 'Albion Crafter',
      message: `Albion Crafter ${info.version} is out.`,
      detail: 'On a Mac, download it from the download page and drag it to Applications again. Your records stay.'
    });
    if (response === 0) shell.openExternal(DOWNLOAD_PAGE);
  });
  autoUpdater.on('update-downloaded', async info => {
    if (told === info.version) return;
    told = info.version;
    const { response } = await dialog.showMessageBox(win, {
      type: 'info', buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1, title: 'Albion Crafter',
      message: `Albion Crafter ${info.version} is ready.`,
      detail: 'Restart to use it, or it installs the next time you close the app. Your records stay.'
    });
    if (response === 0) setImmediate(() => autoUpdater.quitAndInstall());
  });
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 5000);
  setInterval(check, CHECK_EVERY);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
// Nothing loads into the app's window but its own pages
app.on('web-contents-created', (e, wc) => { wc.on('will-attach-webview', ev => ev.preventDefault()); });
