// The app download page (app.html). English only.
// "Download the app" uses the browser's own install offer, which boot.js keeps (window.aocInstall): Chrome and
// Edge on a computer or Android give one. Other browsers can't be asked from a page, so the steps for the
// device in hand are shown first, with the others below.
import './i18n.js';

const $ = id => document.getElementById(id);
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPadOS says "Macintosh"
const android = /Android/.test(ua);
const firefox = /Firefox\//.test(ua) && !/Seamonkey/.test(ua);
const chromium = /Chrome\/|CriOS\/|Edg\//.test(ua);
const safari = !chromium && !firefox && /Safari\//.test(ua);
const way = ios ? 'ios' : android ? 'android' : firefox ? 'firefox' : safari ? 'mac-safari' : 'desktop';
const inApp = document.documentElement.classList.contains('in-app');
const installedHere = () => { try { return !!localStorage.getItem('aoc.appInstalled'); } catch { return false; } }; // set by boot.js

// This device's steps first, marked
const box = $('ways'), mine = box.querySelector(`[data-way="${way}"]`);
if (mine) { mine.classList.add('mine'); mine.querySelector('h3').insertAdjacentHTML('beforeend', ' <span class="this-dev">This device</span>'); box.prepend(mine); }
if (ios || android) $('qr').hidden = true; // already on a phone

function show() {
  const btn = $('installBtn'), state = $('appState'), can = !!(window.aocInstall && window.aocInstall.ready());
  btn.hidden = !can;
  if (inApp) state.textContent = 'You’re in the app. It updates itself; there’s nothing more to download.';
  else if (can) state.textContent = 'Your browser can install it: press Download the app, then Install.';
  else if (installedHere()) state.textContent = 'Installed. Open Albion Crafter from your Start menu, Dock, Launchpad or home screen.';
  else if (ios) state.textContent = 'On iPhone and iPad, add it from the Share menu: the steps are just below.';
  else if (firefox && !android) state.textContent = 'Firefox can’t be asked to install it from here. The steps below show how.';
  else if (safari) state.textContent = 'In Safari on a Mac, add it with File → Add to Dock: the steps are just below.';
  else state.textContent = `Already installed? Open it from ${android ? 'your home screen or app list' : 'your Start menu, Launchpad or app list'}. If not, the steps below show where to find Install in your browser.`;
}
$('installBtn').addEventListener('click', async () => {
  const outcome = await window.aocInstall.prompt();
  if (outcome === 'accepted') { $('installBtn').hidden = true; $('appState').textContent = 'Installing… It opens in its own window and goes in your Start menu, Dock or home screen.'; }
  else show();
});
document.addEventListener('aoc-install', show);
show();
