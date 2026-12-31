// Light/dark switch in the header. Dark is the default; the choice is kept in this browser.
// js/boot.js, first in each page's <head>, applies a saved choice before drawing, so the other theme never flashes.
const KEY = 'aoc.theme';
const root = document.documentElement;
const current = () => (root.dataset.theme === 'light' ? 'light' : 'dark');
let btn = null;

function apply(theme) {
  if (theme === 'light') root.dataset.theme = 'light'; else delete root.dataset.theme;
  if (!btn) return;
  const dark = current() === 'dark';
  btn.textContent = dark ? '☀ Light' : '☾ Dark';
  btn.title = dark ? 'Switch to the light theme' : 'Switch to the dark theme';
}

function mount() {
  const bar = document.querySelector('.bar-right');
  if (!bar || document.getElementById('themeBtn')) return;
  bar.insertAdjacentHTML('beforeend', '<button type="button" class="btn theme-btn" id="themeBtn"></button>');
  btn = document.getElementById('themeBtn');
  btn.addEventListener('click', () => {
    const next = current() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch { /* still switches for this page */ }
    apply(next);
  });
  // Another tab switched: follow it
  addEventListener('storage', e => { if (e.key === KEY) apply(e.newValue); });
  apply(current());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
