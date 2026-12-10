// The app download page (app.html). English only.
// The computer app (desktop/) is a program of its own, downloaded from the buttons at the top: the one for
// this computer is filled in and its steps come first. On a phone, the site goes on the home screen instead:
// "Add to home screen" uses the browser's own offer, which boot.js keeps (window.aocInstall), where there is one.
import './i18n.js';

const $ = id => document.getElementById(id);
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPadOS says "Macintosh"
const android = /Android/.test(ua);
const phone = ios || android;
const os = phone ? '' : /Windows/.test(ua) ? 'windows' : /Macintosh|Mac OS X/.test(ua) ? 'mac' : /Linux|X11|CrOS/.test(ua) ? 'linux' : '';
const html = document.documentElement;
const desktopApp = html.classList.contains('desktop-app'), homeScreen = html.classList.contains('in-app') && !desktopApp;
const NAMES = { windows: 'Windows', mac: 'macOS', linux: 'Linux' };

function mark(box, way) {
  const mine = box && box.querySelector(`[data-way="${way}"]`);
  if (!mine) return;
  mine.classList.add('mine');
  mine.querySelector('h3').insertAdjacentHTML('beforeend', ' <span class="this-dev">This device</span>');
  box.prepend(mine);
}

// This computer's download filled in and first, its steps first
if (os) {
  const btn = document.querySelector(`#dlBtns [data-os="${os}"]`);
  if (btn) { btn.classList.add('fill'); btn.lastChild.textContent = `Download the app for ${NAMES[os]}`; btn.parentElement.prepend(btn); }
  mark($('ways'), os);
}
if (phone) { $('qr').hidden = true; mark($('phoneWays'), ios ? 'ios' : 'android'); }

function show() {
  const btn = $('installBtn'), state = $('appState'), can = phone && !!(window.aocInstall && window.aocInstall.ready());
  btn.hidden = !can;
  if (desktopApp) state.textContent = 'You’re in the app. It updates itself: on Windows and Linux new versions install when you restart it, and on a Mac it tells you when one is out.';
  else if (homeScreen) state.textContent = 'You opened this from your home screen. The computer app is for Windows, Mac and Linux.';
  else if (phone) state.textContent = 'The app is for computers. On this phone, put the site on your home screen: see On a phone below.';
  else if (os) state.textContent = `Your computer runs ${NAMES[os]}: press Download the app for ${NAMES[os]}, then follow the steps below.`;
  else state.textContent = 'Pick the download for your computer, then follow the steps below.';
}
$('installBtn').addEventListener('click', async () => {
  const outcome = await window.aocInstall.prompt();
  if (outcome === 'accepted') { $('installBtn').hidden = true; $('appState').textContent = 'Adding it… It goes on your home screen with your other apps.'; }
  else show();
});
document.addEventListener('aoc-install', show);
show();
