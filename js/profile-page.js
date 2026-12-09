// "Your levels": every mastery and specialization on one page, saved in the browser.
import * as C from './calc.js';
import * as P from './profile.js';
import * as L from './levels.js?v=2'; // ?v: load the new copy even if an old one is cached
import * as I from './i18n.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = v => Math.min(100, Math.max(0, Math.floor(+v || 0)));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const STORE = 'aoc.settings.v1', ONBOARD = 'aoc.onboarded';
const read = () => { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { return {}; } };

let D = null, S = null;
const groups = [];   // [{ key, name, lines: [{ line, name, specs: [{ spec, name }] }] }]
const open = new Set(); // groups the user opened

function load() {
  const all = read();
  S = { levels: { ...(all.levels || {}) }, fce: { ...(all.fce || {}) }, focus: all.focus ?? C.DEFAULTS.focus, premium: all.premium ?? C.DEFAULTS.premium,
    server: all.server || 'europe', stationFee: all.stationFee ?? 0 };
}
const store = debounce(() => {
  const all = read();
  for (const k of P.KEYS) all[k] = S[k];
  let ok = true;
  try { localStorage.setItem(STORE, JSON.stringify(all)); } catch { ok = false; }
  P.syncActive(all);
  P.flashSaved(ok);
}, 250);

// Search text: lower case the Turkish way, with accents, apostrophes and Turkish letters folded (ı→i, ç→c, ş→s, ğ→g,
// ö→o, ü→u), so "kilic", "KILIÇ" and "Kılıç" find the same items and "adepts" finds "Adept's".
const fold = s => String(s).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/['’]/g, '');
// Every word of the query, in any order
const words = q => fold(q).split(/\s+/).filter(Boolean);
// what the search matches: the name as shown (Turkish when the site is), in English, and any `more` names
const find = (name, more = []) => fold([name, I.tr(name), ...more].join(' | '));
// Turkish mode: each specialization's items by their Turkish names, without the tier word ("Ehil Geniş Kılıcı" → "Geniş
// Kılıcı"), so "geniş kılıç" finds Broadsword, whose name is only in English here
const TIER_TR = /^(Acemi|Kalfa|Ehil|Uzman|Büyük Usta|Usta|Yüce) /;
function itemNamesBySpec() {
  const out = new Map();
  if (I.lang !== 'tr') return out;
  for (const it of D.items) {
    if (!it.s) continue;
    const name = D.names[it.id.replace(/@\d$/, '')], key = it.l + '|' + it.s;
    if (!name) continue;
    if (!out.has(key)) out.set(key, new Set());
    out.get(key).add(name.replace(TIER_TR, ''));
  }
  return out;
}

async function boot() {
  try {
    const res = await fetch('data/items.json');
    if (!res.ok) throw new Error();
    D = await res.json();
  } catch {
    $('groups').innerHTML = '<p class="empty">Couldn’t load the item data. Serve the folder over http.</p>';
    return;
  }
  await I.localizeData(D);
  const itemNames = itemNamesBySpec();
  for (const g of D.groups) {
    const lines = L.linesInGroup(D, g);
    // keep the menu order of the group's categories
    const order = g.cats.map(c => c.key);
    lines.sort((a, b) => order.indexOf(firstCat(a)) - order.indexOf(firstCat(b)));
    groups.push({ key: g.key, name: g.name, find: find(g.name), lines: lines.map(line => ({
      line, name: (D.lines[line] || { name: line }).name, find: find((D.lines[line] || { name: line }).name), groupFind: find(g.name),
      specs: L.specsOf(D, line).map(spec => ({ spec, name: D.specs[line + '|' + spec], find: find(D.specs[line + '|' + spec], itemNames.get(line + '|' + spec)) }))
        .sort((a, b) => (/^T\d$/.test(a.spec) ? a.spec.localeCompare(b.spec) : a.name.localeCompare(b.name)))
    })) });
  }
  load();
  const welcome = new URLSearchParams(location.search).has('welcome');
  $('welcome').hidden = !welcome;
  try { localStorage.setItem(ONBOARD, '1'); } catch { /* ignore */ }
  if (welcome) open.add(groups[0].key);
  wire();
  render();
  try { takeLink(); } catch (err) { console.error(err); } // never let a link stop the page from showing
}

// profile.html#char=Name&set=line.spec:level,… offers to fill those levels in. The question is shown
// on the page (not a browser dialog, which Chrome drops when the tab isn't in front), and the link
// stays in the address bar until it's answered.
let pending = null;
const clearHash = () => history.replaceState(null, '', location.pathname + location.search);
// The box is made here rather than in profile.html, so a browser holding an older copy of the
// page still gets it (GitHub Pages lets browsers keep pages for 10 minutes).
function linkBox() {
  let box = $('linkNote');
  if (box && $('linkMsg') && $('linkYes')) return box;
  if (box) box.remove();
  box = document.createElement('section');
  box.className = 'linknote';
  box.id = 'linkNote';
  box.setAttribute('role', 'status');
  box.hidden = true;
  box.innerHTML = `<p id="linkMsg"></p>
    <div class="ctl" id="linkBtns" hidden>
      <button type="button" class="btn fill" id="linkYes">Fill them in</button>
      <button type="button" class="btn quiet" id="linkNo">Not now</button>
    </div>`;
  const wrap = document.querySelector('.wrap') || document.body;
  wrap.insertBefore(box, wrap.querySelector('.controls') || wrap.firstChild);
  return box;
}
function showLinkNote(text, ask) {
  const box = linkBox();
  $('linkMsg').textContent = text;
  $('linkBtns').hidden = !ask;
  box.hidden = false;
  if (ask) box.scrollIntoView({ block: 'nearest' });
}
const linkWho = link => link.name || P.loadChars().active || 'this browser';
const linkNames = link => Object.keys(link.levels).map(l => D.lines[l].name).join(', ');

function takeLink() {
  if (!/(^#|&)set=/.test(location.hash)) return;
  const link = L.parseLevelHash(D, location.hash);
  if (!link) { pending = null; clearHash(); showLinkNote('That link has no levels this site knows.', false); return; }
  pending = { ...link, name: P.validName(link.name) ? link.name : '' };
  showLinkNote(`This link has ${link.count} levels for ${linkWho(pending)}: ${linkNames(pending)}. Fill them in? Only these masteries change; anything else you entered stays.`, true);
}

function declineLink() { pending = null; clearHash(); linkBox().hidden = true; }

function acceptLink() {
  const link = pending;
  if (!link) return;
  pending = null;
  clearHash();
  const name = link.name, who = linkWho(link), lines = Object.keys(link.levels);
  if (name) {
    const c = P.loadChars();
    if (!c.chars[name]) P.addChar(name, S);
    else if (c.active !== name) P.switchChar(name, S);
  }
  L.applyLevels(S, link.levels);
  for (const g of groups) if (g.lines.some(x => lines.includes(x.line))) open.add(g.key);
  $('char').innerHTML = P.charOptions();
  store();
  render();
  showLinkNote(`✓ Filled in ${link.count} levels for ${who}: ${linkNames(link)}. They're saved in this browser; check them below.`, false);
}
function firstCat(line) { const it = D.items.find(i => i.l === line); return it ? it.c : ''; }

function wire() {
  $('char').innerHTML = P.charOptions();
  $('char').addEventListener('change', e => {
    const changed = P.onCharPick(e.target.value, S);
    $('char').innerHTML = P.charOptions();
    if (changed) { store(); render(); }
  });
  $('focus').addEventListener('input', debounce(e => { S.focus = Math.max(0, +e.target.value || 0); store(); }, 300));
  $('premium').addEventListener('change', e => { S.premium = e.target.checked; store(); });
  $('q').addEventListener('input', debounce(render, 200));
  $('fillAllBtn').addEventListener('click', () => {
    const v = clamp($('fillAll').value), lines = groups.flatMap(g => g.lines.map(l => l.line));
    if (!confirm(`Set all ${lines.length} masteries and every specialization to ${v}?`)) return;
    L.fillLines(S, D, lines, v); store(); render();
  });
  $('clearAllBtn').addEventListener('click', () => {
    if (!confirm('Clear every level you entered for this character?')) return;
    L.clearLines(S, groups.flatMap(g => g.lines.map(l => l.line))); store(); render();
  });
  const g = $('groups');
  g.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.line == null || el.dataset.spec == null) return;
    const line = el.dataset.line, lv = S.levels[line] || (S.levels[line] = { m: 0, s: {} });
    lv.s = lv.s || {};
    const v = clamp(el.value);
    if (el.dataset.spec === 'm') lv.m = v; else if (v) lv.s[el.dataset.spec] = v; else delete lv.s[el.dataset.spec];
    if (!lv.m && !Object.keys(lv.s).length) delete S.levels[line];
    for (const k of Object.keys(S.fce)) if (k.startsWith(line + '|')) delete S.fce[k];
    store();
    updateLine(line);
  });
  g.addEventListener('click', e => {
    const b = e.target.closest('[data-fill]');
    if (!b) return;
    const v = clamp(b.closest('[data-fillbox]').querySelector('input').value);
    if (b.dataset.fill === 'line') L.fillLines(S, D, [b.dataset.target], v);
    else if (b.dataset.fill === 'clear') L.clearLines(S, [b.dataset.target]);
    else {
      const grp = groups.find(x => x.key === b.dataset.target);
      if (!confirm(`Set every ${grp.name} mastery (${grp.lines.length}) to ${v}?`)) return;
      L.fillLines(S, D, grp.lines.map(l => l.line), v);
    }
    store(); render();
  });
  g.addEventListener('toggle', e => {
    const d = e.target;
    if (d.matches && d.matches('details[data-group]')) { if (d.open) open.add(d.dataset.group); else open.delete(d.dataset.group); }
  }, true);
  addEventListener('hashchange', () => { try { takeLink(); } catch (err) { console.error(err); } });
  document.addEventListener('click', e => {
    if (e.target.closest('#linkYes')) acceptLink();
    else if (e.target.closest('#linkNo')) declineLink();
  });
  document.querySelectorAll('[data-done]').forEach(a => a.addEventListener('click', () => { try { localStorage.setItem(ONBOARD, '1'); } catch { /* ignore */ } }));
}

/* ---------- focus effect ---------- */
function reduction(line, spec) {
  const key = line + '|' + spec;
  const lv = S.levels[line] || {}, specs = lv.s || {};
  const fce = S.fce[key] != null ? +S.fce[key]
    : ((D.lines[line] || {}).mastery === false ? 0 : C.FCE_MASTERY * clamp(lv.m)) + C.FCE_SPEC * clamp(specs[spec]) + ((D.lines[line] || {}).mutual || 0) * Object.values(specs).reduce((a, v) => a + clamp(v), 0);
  return 1 - Math.pow(0.5, fce / 10000);
}
const isSet = line => { const lv = S.levels[line]; return !!(lv && (lv.m || Object.keys(lv.s || {}).length)) || Object.keys(S.fce).some(k => k.startsWith(line + '|')); };
const effectText = (line, spec) => { const r = reduction(line, spec); return r > 0.0005 ? `−${Math.round(r * 100)}% focus` : 'no reduction'; };

/* ---------- render ---------- */
function render() {
  if (!D) return;
  $('focus').value = S.focus; $('premium').checked = !!S.premium;
  const q = words($('q').value), hit = s => q.every(w => s.includes(w));
  let total = 0, set = 0;
  const html = groups.map(g => {
    // a line shows when every word is in its group, its name or one of its specializations
    const lines = g.lines.filter(l => !q.length || hit(g.find + ' | ' + l.find + ' | ' + l.specs.map(s => s.find).join(' | ')));
    total += g.lines.length; set += g.lines.filter(l => isSet(l.line)).length;
    if (!lines.length) return '';
    const done = g.lines.filter(l => isSet(l.line)).length;
    return `<details class="panel grp" data-group="${g.key}"${open.has(g.key) || q.length ? ' open' : ''}>
      <summary><span class="grp-name">${esc(g.name)}</span><span class="grp-count" data-count="${g.key}">${done} of ${g.lines.length} masteries set</span></summary>
      <div class="grp-body">
        <div class="specs fillrow" data-fillbox>
          <span class="lbl">Quick fill</span>
          <label>Level <input type="number" min="0" max="100" value="100" aria-label="Level for ${esc(g.name)}"></label>
          <button type="button" class="btn quiet" data-fill="group" data-target="${g.key}">Every ${esc(g.name)} mastery</button>
        </div>
        ${lines.map(l => lineCard(l, q)).join('')}
      </div>
    </details>`;
  }).join('');
  $('groups').innerHTML = html || '<p class="empty panel">Nothing matches that search.</p>';
  $('progress').textContent = `${set} of ${total} masteries have levels for ${P.loadChars().active || 'this browser'}. Everything saves as you type.`;
}

// `q`: the search words. A specialization lights up when it has every word the group's and the line's names don't
// ("kilic genis": Broadsword under Swords), or, when those names have them all, every word ("sword": Broadsword).
function lineCard(l, q) {
  const lv = S.levels[l.line] || {}, specs = lv.s || {};
  const own = (s => { const rest = q.filter(w => !s.includes(w)); return rest.length ? rest : q; })(l.groupFind + ' | ' + l.find);
  const lit = s => own.length > 0 && own.every(w => s.find.includes(w));
  const calibrated = Object.keys(S.fce).filter(k => k.startsWith(l.line + '|')).length;
  return `<div class="line-card" data-card="${l.line}">
    <div class="line-head">
      <h3>${esc(l.name)}</h3>
      <div class="specs" data-fillbox>
        <label>Level <input type="number" min="0" max="100" value="100" aria-label="Level for ${esc(l.name)}"></label>
        <button type="button" class="btn quiet" data-fill="line" data-target="${l.line}">Fill ${esc(l.name)}</button>
        <button type="button" class="btn quiet" data-fill="clear" data-target="${l.line}">Clear</button>
      </div>
    </div>
    ${calibrated ? `<p class="note">${calibrated} item${calibrated > 1 ? 's use' : ' uses'} the focus cost you typed from the game. Changing a level here replaces it.</p>` : ''}
    <div class="spec-grid2">
      ${(D.lines[l.line] || {}).mastery === false ? '' : `<label class="spec-cell mastery"><span>Mastery</span><input type="number" min="0" max="100" inputmode="numeric" data-line="${l.line}" data-spec="m" value="${lv.m || ''}" placeholder="0"><small>all items</small></label>`}
      ${l.specs.map(s => `<label class="spec-cell${lit(s) ? ' hit' : ''}"><span>${esc(s.name)}</span><input type="number" min="0" max="100" inputmode="numeric" data-line="${l.line}" data-spec="${esc(s.spec)}" value="${specs[s.spec] || ''}" placeholder="0"><small data-eff="${esc(s.spec)}">${effectText(l.line, s.spec)}</small></label>`).join('')}
    </div>
  </div>`;
}

// After typing, refresh only the effect texts and counts (so the cursor stays put).
function updateLine(line) {
  const card = document.querySelector(`[data-card="${line}"]`);
  if (card) card.querySelectorAll('[data-eff]').forEach(el => { el.textContent = effectText(line, el.dataset.eff); });
  for (const g of groups) {
    const el = document.querySelector(`[data-count="${g.key}"]`);
    if (el) el.textContent = `${g.lines.filter(l => isSet(l.line)).length} of ${g.lines.length} ${g.lines.length === 1 ? 'mastery' : 'masteries'} set`;
  }
  const total = groups.reduce((a, g) => a + g.lines.length, 0), set = groups.reduce((a, g) => a + g.lines.filter(l => isSet(l.line)).length, 0);
  $('progress').textContent = `${set} of ${total} masteries have levels for ${P.loadChars().active || 'this browser'}. Everything saves as you type.`;
}

boot();
