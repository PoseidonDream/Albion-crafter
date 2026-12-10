// "Move to the app": one file with your levels, characters, every page's settings and your Tracker records,
// saved on the site and loaded in the desktop app (or the other way, or into another browser).
// Only this site's own keys are written, each one checked; Tracker records are added to what's there.
import * as T from './ledger.js?v=2';

export const FILE_APP = 'albion-crafter-settings';
// JSON settings and plain-text ones this file carries. Market prices aren't moved: they load again by themselves.
const JSON_KEYS = ['aoc.settings.v1', 'aoc.chars.v1', 'aoc.refine.v1', 'aoc.laborers.v1', 'aoc.trade.v1', 'aoc.calc.v1', 'aoc.trackerui.v1'];
const TEXT_KEYS = { 'aoc.lang': /^(en|tr)$/, 'aoc.theme': /^(light|dark)$/, 'aoc.onboarded': /^[\w.:-]{1,40}$/ };
const MAX_FILE = 12e6, MAX_VALUE = 2e6;
const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);

export function toFile(store = localStorage, now = Date.now()) {
  const keys = {};
  for (const k of [...JSON_KEYS, ...Object.keys(TEXT_KEYS)]) { const v = store.getItem(k); if (v != null) keys[k] = v; }
  const db = T.load(store);
  return JSON.stringify({ app: FILE_APP, v: 1, exported: now, keys, tracker: JSON.parse(T.toFile(db, now)) });
}

// -> { keys: n, runs, entries } or { error }
export function fromFile(text, store = localStorage) {
  if (typeof text !== 'string' || text.length > MAX_FILE) return { error: 'That file is too big to be one of these.' };
  let raw;
  try { raw = JSON.parse(text); } catch { return { error: 'That isn’t an Albion Crafter settings file.' }; }
  if (!isObj(raw)) return { error: 'That isn’t an Albion Crafter settings file.' };
  // A Tracker backup on its own works too
  if (raw.app === T.FILE_APP) raw = { app: FILE_APP, keys: {}, tracker: raw };
  if (raw.app !== FILE_APP || !isObj(raw.keys)) return { error: 'That isn’t an Albion Crafter settings file.' };
  let n = 0;
  for (const k of JSON_KEYS) {
    const v = raw.keys[k];
    if (typeof v !== 'string' || v.length > MAX_VALUE) continue;
    try { if (!isObj(JSON.parse(v))) continue; } catch { continue; }
    store.setItem(k, v); n++;
  }
  for (const [k, re] of Object.entries(TEXT_KEYS)) {
    const v = raw.keys[k];
    if (typeof v === 'string' && re.test(v)) { store.setItem(k, v); n++; }
  }
  let runs = 0, entries = 0;
  if (isObj(raw.tracker)) {
    const inc = T.fromFile(JSON.stringify(raw.tracker));
    if (inc.db) { const m = T.merge(T.load(store), inc.db); T.save(m.db, store); runs = m.runs; entries = m.entries; }
  }
  return { keys: n, runs, entries };
}

// The card on the Your levels page
const box = document.getElementById('transfer');
if (box) {
  const app = document.documentElement.classList.contains('desktop-app');
  const msg = box.querySelector('[data-msg]');
  box.querySelector('[data-save]').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([toFile()], { type: 'application/json' }));
    a.download = `albion-crafter-settings-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    msg.textContent = app ? 'Saved. Load it on the site, or in the app on another computer.' : 'Saved. Now open the app, go to Your levels and press Load a file.';
  });
  const input = box.querySelector('input[type=file]');
  box.querySelector('[data-load]').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    if (f.size > MAX_FILE) { msg.textContent = 'That file is too big to be one of these.'; return; }
    const r = fromFile(await f.text());
    if (r.error) { msg.textContent = r.error; return; }
    msg.textContent = `Loaded: levels and settings${r.runs || r.entries ? `, and ${r.runs} runs and ${r.entries} entries for the Tracker` : ''}. Reloading…`;
    setTimeout(() => location.reload(), 900);
  });
}
