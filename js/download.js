// The app download page (app.html). English only.
// The app is a program of its own: desktop/ for computers, mobile/ for Android, downloaded from the buttons at
// the top: the one for this device is filled in and its steps come first. On an iPhone, the site goes on the home
// screen instead: "Add to home screen" uses the browser's own offer, which boot.js keeps (window.aocInstall).
import './i18n.js';

const $ = id => document.getElementById(id);
const ua = navigator.userAgent;
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPadOS says "Macintosh"
const android = /Android/.test(ua);
const phone = ios || android;
const os = android ? 'android' : ios ? '' : /Windows/.test(ua) ? 'windows' : /Linux|X11|CrOS/.test(ua) ? 'linux' : '';
const html = document.documentElement;
const desktopApp = html.classList.contains('desktop-app'), androidApp = html.classList.contains('android-app');
const homeScreen = html.classList.contains('in-app') && !desktopApp && !androidApp;
const NAMES = { windows: 'Windows', linux: 'Linux', android: 'Android' }; // no Mac version: a Mac gets the general text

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
  if (os !== 'android') mark($('ways'), os);
}
if (phone) { $('qr').hidden = true; mark($('phoneWays'), ios ? 'ios' : 'android'); }

function show() {
  const btn = $('installBtn'), state = $('appState'), can = phone && !!(window.aocInstall && window.aocInstall.ready());
  btn.hidden = !can;
  const hint = $('installHint');
  if (hint) hint.hidden = !can;
  if (desktopApp) state.textContent = 'You’re in the app. It updates itself: on Windows and Linux new versions install when you restart it.';
  else if (androidApp) state.textContent = 'You’re in the Android app. It tells you when a new version is out.';
  else if (homeScreen) state.textContent = android ? 'You opened this from your home screen. The Android app is a separate download: see On a phone below.' : 'You opened this from your home screen. The app is for Windows, Linux and Android.';
  else if (android) state.textContent = 'Press Download the app for Android, then follow the steps under On a phone below.';
  else if (phone) state.textContent = 'The app is for computers and Android. On this iPhone, put the site on your home screen: see On a phone below.';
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
