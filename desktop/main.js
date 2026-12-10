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
const fsSync = require('node:fs');
const { spawn, execFile } = require('node:child_process');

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

  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { label: 'App', submenu: [{ label: 'Read trades from the game…', click: () => startLink(true) }, { type: 'separator' }, { role: 'reload' }] },
    { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }
  ]));
  else Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'App', submenu: [{ label: 'Read trades from the game', click: () => startLink(true) }, { type: 'separator' }, { role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { type: 'separator' }, { role: 'toggleDevTools' }] }
  ]));
  createWindow();
  startUpdates();
  win.webContents.once('did-finish-load', () => setTimeout(linkAtStart, 1500));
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

/* ---------- Albion Crafter Link, built in ----------
   The app carries its own copy of the Link (resources/link) and runs it in the background, so the Tracker
   fills itself in from the game with no second program or terminal window. The Link stops when the app
   closes (-exit-with). If a Link is already running (the standalone one), that one is used.
   Windows: starts by itself (reading the game's traffic needs Npcap, as for the standalone Link).
   macOS and Linux: reading traffic needs administrator rights, so the app asks for your password: at start
   if you said so, or from the menu (App → Read trades from the game). */
const LINK_URL = 'http://127.0.0.1:47811/status';
const PREFS = () => path.join(app.getPath('userData'), 'prefs.json');
const readPrefs = () => { try { return JSON.parse(fsSync.readFileSync(PREFS(), 'utf8')) || {}; } catch { return {}; } };
const writePrefs = p => { try { fsSync.writeFileSync(PREFS(), JSON.stringify(p)); } catch { /* not saved */ } };
let linkProc = null, linkStarting = false;

async function linkRunning() {
  try {
    const r = await fetch(LINK_URL, { signal: AbortSignal.timeout(1500) });
    const j = r.ok ? await r.json() : null;
    return !!(j && j.app === 'albion-crafter-link');
  } catch { return false; }
}
function linkBinary() {
  const p = path.join(process.resourcesPath, 'link', process.platform === 'win32' ? 'AlbionCrafterLink.exe' : 'albion-crafter-link');
  return app.isPackaged && fsSync.existsSync(p) ? p : null;
}
const sh = a => `'${String(a).replace(/'/g, `'\\''`)}'`;            // one shell word
const appleString = t => `"${t.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`; // an AppleScript string

async function startLink(fromMenu) {
  if (linkStarting || linkProc) return;
  if (await linkRunning()) { if (fromMenu) dialog.showMessageBox(win, { type: 'info', message: 'Albion Crafter Link is already running.', detail: 'The Tracker reads your trades from it.' }); return; }
  const bin = linkBinary();
  if (!bin) return;
  linkStarting = true;
  const data = path.join(app.getPath('userData'), 'link');
  const args = ['-data', data, '-exit-with', String(process.pid)];
  try {
    if (process.platform === 'win32') {
      linkProc = spawn(bin, args, { windowsHide: true, stdio: 'ignore' });
      linkProc.on('exit', () => { linkProc = null; });
    } else if (process.platform === 'darwin') {
      // Runs as root in the background; it stops by itself when this app closes
      const cmd = `xattr -d com.apple.quarantine ${sh(bin)} 2>/dev/null; ${[bin, ...args].map(sh).join(' ')} > /dev/null 2>&1 &`;
      await new Promise(res => execFile('osascript', ['-e', `do shell script ${appleString(cmd)} with administrator privileges`], () => res()));
    } else {
      // An AppImage's files can't be read by root, so the Link is copied out first; pkexec asks for the password
      const dir = path.join(app.getPath('userData'), 'link-bin'), copy = path.join(dir, 'albion-crafter-link');
      fsSync.mkdirSync(dir, { recursive: true });
      fsSync.copyFileSync(bin, copy);
      fsSync.chmodSync(copy, 0o755);
      linkProc = spawn('pkexec', [copy, ...args], { stdio: 'ignore' });
      linkProc.on('exit', () => { linkProc = null; });
      linkProc.on('error', () => { linkProc = null; });
    }
  } catch { linkProc = null; }
  linkStarting = false;
}

async function linkAtStart() {
  if (!linkBinary()) return;
  if (process.platform === 'win32') { startLink(false); return; }
  const prefs = readPrefs();
  if (prefs.link === 'always') { startLink(false); return; }
  if (prefs.link === 'never' || await linkRunning()) return;
  const { response, checkboxChecked } = await dialog.showMessageBox(win, {
    type: 'question', buttons: ['Start', 'Not now'], defaultId: 0, cancelId: 1, title: 'Albion Crafter',
    message: 'Fill the Tracker from the game?',
    detail: 'The app can read the materials you buy and what your crafts sell for while you play. Reading the game\'s traffic needs your password. You can start it any time from the App menu.',
    checkboxLabel: 'Remember my answer', checkboxChecked: false
  });
  if (checkboxChecked) writePrefs({ ...prefs, link: response === 0 ? 'always' : 'never' });
  if (response === 0) startLink(false);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('will-quit', () => { if (linkProc) { try { linkProc.kill(); } catch { /* already gone */ } } });
// Nothing loads into the app's window but its own pages
app.on('web-contents-created', (e, wc) => { wc.on('will-attach-webview', ev => ev.preventDefault()); });
