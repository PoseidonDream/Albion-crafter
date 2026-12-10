// "Get the app" on the site's pages: the header's Download app button downloads the desktop app for this
// computer straight away (Windows, Mac or Linux), and the crafting page shows a bar with the same download.
// Phones, unknown systems and the app itself are left alone: the button opens app.html as before.
const REL = 'https://github.com/PoseidonDream/Albion-crafter/releases/download/app/';
const FILES = { windows: ['AlbionCrafter-windows-setup.exe', 'Windows'], mac: ['AlbionCrafter-macos.dmg', 'Mac'], linux: ['AlbionCrafter-linux.AppImage', 'Linux'] };
const HIDE_KEY = 'aoc.getapp.hidden';
const ua = navigator.userAgent;
const phone = /iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const os = phone ? '' : /Windows/.test(ua) ? 'windows' : /Macintosh|Mac OS X/.test(ua) ? 'mac' : /Linux|X11/.test(ua) && !/CrOS/.test(ua) ? 'linux' : '';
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
      <span class="getapp-text"><b>Albion Crafter app for ${name}</b> Its own window, its own records, works without a connection, updates itself.</span>
      <a class="btn fill" href="${REL + file}">Download the app</a>
      <a class="linkbtn" href="app.html">Other systems and how to install</a>
      <button type="button" class="x" aria-label="Hide this" title="Hide this">✕</button>`;
    spot.hidden = false;
    spot.querySelector('.x').addEventListener('click', () => { spot.hidden = true; try { localStorage.setItem(HIDE_KEY, '1'); } catch { /* storage blocked */ } });
  }
}
