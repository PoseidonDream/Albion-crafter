// "Get the app" on the site's pages: the header's Download app button downloads the desktop app for this
// computer or Android phone straight away (Windows, Linux or Android), and the crafting page shows a bar with the
// same download. iPhones, unknown systems and the app itself are left alone: the button opens app.html as before.
const REL = 'https://github.com/PoseidonDream/Albion-crafter/releases/download/app/';
const FILES = { windows: ['AlbionCrafter-windows-setup.exe', 'Windows'], linux: ['AlbionCrafter-linux.AppImage', 'Linux'], android: ['AlbionCrafter-android.apk', 'Android'] };
const HIDE_KEY = 'aoc.getapp.hidden';
const ua = navigator.userAgent;
const phone = /iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const os = /Android/.test(ua) ? 'android' : phone ? '' : /Windows/.test(ua) ? 'windows' : /Linux|X11/.test(ua) && !/CrOS/.test(ua) ? 'linux' : '';
const inApp = document.documentElement.classList.contains('in-app');

if (os && !inApp) {
  const [file, name] = FILES[os];
  const btn = document.querySelector('.bar .app-btn');
  if (btn && !location.pathname.endsWith('app.html')) {
    btn.href = REL + file;
    btn.title = `Download the Albion Crafter app for ${name}. More systems and how to install: the download page.`;
  }
  const spot = document.querySelector('[data-getapp]');
  let hidden = false;
  try { hidden = !!localStorage.getItem(HIDE_KEY); } catch { /* storage blocked */ }
  if (spot && !hidden) {
    spot.innerHTML = `<img src="icons/icon.svg" width="36" height="36" alt="">
      <span class="getapp-text"><b>Albion Crafter app for ${name}</b> ${os === 'android' ? 'An app of its own, its own records, works without a connection.' : 'Its own window, its own records, works without a connection, updates itself.'}</span>
      <a class="btn fill" href="${REL + file}">Download the app</a>
      <a class="linkbtn" href="app.html${os === 'android' ? '#android' : ''}">${os === 'android' ? 'How to install' : 'Other systems and how to install'}</a>
      <button type="button" class="x" aria-label="Hide this" title="Hide this">✕</button>`;
    spot.hidden = false;
    spot.querySelector('.x').addEventListener('click', () => { spot.hidden = true; try { localStorage.setItem(HIDE_KEY, '1'); } catch { /* storage blocked */ } });
  }
}
