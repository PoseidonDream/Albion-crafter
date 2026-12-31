// Refining planner: one resource at a time, every tier and enchantment, with live prices.
import * as C from './calc.js?v=25'; // ?v: a cached older copy can't be mixed in
import * as M from './market.js?v=5'; // ?v: picks up the checks on the API's data
import * as P from './profile.js?v=2';
import * as L from './levels.js';
import * as H from './haul.js?v=24';
import * as I from './i18n.js';
import { esc, ok, fmt, fmtS, fmt1, pct, cls, dd, debounce, dataAge, readJSON as read, writeJSON as write } from './util.js';

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const fmtS1 = n => (ok(n) ? (Math.abs(n) >= 100 ? fmtS(n) : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(1)) : '—');
// Selling to a buy order that pays far more than it sold for lately (calc marks it `jump`): shown, not changed
const jumpText = (name, x) => {
  const r = (x.p / x.jump.avg).toFixed(1), w = x.jump.aw ? '4 weeks' : '7 days';
  return x.city === 'Black Market'
    ? `The Black Market pays ${fmt(x.p)} for ${name} now, ${r} times what it paid on average over the last ${w} (${fmt(x.jump.avg)}): the price jumped lately and may fall back before you sell.`
    : `The top buy order for ${name} in ${x.city} is ${fmt(x.p)}, ${r} times what it sold for there on average over the last ${w} (${fmt(x.jump.avg)}): the price jumped lately and may fall back before you sell.`;
};
function ago(t) {
  if (!t) return '';
  const m = Math.max(0, (Date.now() - t) / 60e3);
  if (m < 1) return 'now';
  if (m < 60) return Math.round(m) + 'm';
  if (m < 48 * 60) return Math.round(m / 60) + 'h';
  return Math.round(m / 1440) + 'd';
}

/* ---------- state ---------- */
const SHARED = 'aoc.settings.v1', OWN = 'aoc.refine.v1';
const OWN_DEFAULTS = { res: 'ore', buyMode: 'order', buyWhere: 'craft', sellBasis: 'listing', sellWhere: 'craft', daily: 0, fee: 400, view: 'n', sel: null, budget: 1000000, sellDays: 7, useFocus: false, fpScope: 'ref', sv: 2, tripMount: '' };
const FOCUS_PER_DAY = 10000, FOCUS_MAX = 30000; // Premium focus: 10,000 a day, up to 30,000
const RESOURCES = [
  { key: 'ore', name: 'Metal bars', raw: 'ore' }, { key: 'wood', name: 'Planks', raw: 'logs' }, { key: 'fiber', name: 'Cloth', raw: 'fiber' },
  { key: 'hide', name: 'Leather', raw: 'hide' }, { key: 'rock', name: 'Stone blocks', raw: 'stone' }
];

let D = null, shared = null, own = null, MK = null, loading = null;
let fillValue = 100; // last quick-fill level
let haulKg = null;   // a load typed into the mount picker, instead of the batch's
let items = [];
const byId = new Map();
const resCity = {};

function saveShared() {
  const all = read(SHARED);
  for (const k of ['server', 'premium', 'focus', 'levels', 'fce', 'overrides', 'noCaerleon', 'noCaerleonBuy', 'noBrecilien']) all[k] = shared[k];
  write(SHARED, all);
  P.syncActive(shared);
  P.flashSaved(true);
}
const saveOwn = debounce(() => { write(OWN, own); P.flashSaved(true); }, 200);

// Settings for calc.js built from the shared and refining-only settings.
function settings(extra = {}) {
  return {
    ...C.DEFAULTS, maxAge: shared.maxAge ?? C.DEFAULTS.maxAge, premium: shared.premium, focus: shared.focus,
    levels: shared.levels, fce: shared.fce, overrides: shared.overrides,
    craftCity: 'auto', buyCity: own.buyWhere === 'cheapest' ? 'cheapest' : C.MARKETS.includes(own.buyWhere) ? own.buyWhere : 'craft', sellCity: own.sellWhere === 'best' ? 'best' : 'craft',
    sellBasis: own.sellBasis, buyMode: own.buyMode, daily: +own.daily || 0, stationFee: +own.fee || 0, journals: false,
    skipSell: shared.noCaerleon ? C.CAERLEON : [], skipBuy: shared.noCaerleonBuy ? C.CAERLEON : [], avoid: shared.noBrecilien ? C.BRECILIEN : [], priceCheck: shared.priceCheck !== false, ...extra
  };
}
const nameOf = id => D.names[id.replace(/@\d$/, '')] || id;
const resOf = it => it.c.replace('refine_', '');
const tag = it => `<span class="tag skip mono">${it.t}.${it.e}</span>`;
const UNITS = 1000; // refines shown when neither silver nor days are set, or a price is missing
// How many refines: as many as your silver pays for (materials and station fees), no more than the
// sell city sells in the days you set, and no more than one trip with the mount you chose carries the
// materials for. Returns { N, limit } with the cap that decided ('silver', 'sales' or 'mount'); { N: 1, over }
// when one refine costs more than the silver; { N: 1, stuck } ('slow' or 'nodata') when not even one
// refine's output sells in time; { N: 1, heavy } (kg) when one refine's materials outweigh the mount.
function unitsFor(e, s) {
  const u = unitsBy(e, s), mount = tripMount();
  if (!mount || u.over || u.stuck) return u;
  const t = C.tripCrafts(e, s, mount.kg, own.useFocus, D, 1e8);
  if (t == null) return u;
  if (t === 0) return { N: 1, heavy: C.loadKg(D, C.batch(e, s, 1, own.useFocus).rows.map(r => [r.id, r.buy])) };
  // with nothing else set, one trip is the batch (not 1,000 refines)
  return t < u.N || !u.limit ? { N: t, limit: 'mount' } : u;
}
const tripMount = () => (own.tripMount && D && (D.mounts || []).find(m => m.id === own.tripMount)) || null;
const mountText = m => `${nameOf(m.id)} (${H.kgText(m.kg)})`;
function unitsBy(e, s) {
  const silver = +own.budget || 0, days = +own.sellDays || 0;
  let N = Infinity, limit = null;
  if (silver > 0 && !e.missing.length) {
    const cost = n => C.batch(e, s, n, own.useFocus).cost;
    const one = cost(1);
    if (one > silver) return { N: 1, over: one };
    if (one > 0) { N = C.mostCrafts(silver, cost, 1e8).N; limit = 'silver'; }
  }
  if (days > 0 && e.sale) {
    const cap = C.salesCap(e, s, days, own.useFocus);
    if (!cap) return { N: 1, stuck: e.perDay > 0 ? 'slow' : 'nodata' };
    if (cap < N) { N = cap; limit = 'sales'; }
  }
  return Number.isFinite(N) ? { N, limit } : { N: UNITS, limit: null };
}

/* ---------- boot ---------- */
async function boot() {
  try {
    const res = await fetch('data/items.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    D = await res.json();
  } catch {
    setStatus('Couldn’t load data/items.json. Serve the folder over http.', 'err');
    return;
  }
  await I.localizeData(D);
  items = D.items.filter(i => i.rf);
  for (const it of items) byId.set(it.id, it);
  for (const r of RESOURCES) resCity[r.key] = Object.keys(D.cities).find(c => (D.cities[c].mods[r.key] || 0) >= 0.4) || 'Caerleon';
  shared = { ...C.DEFAULTS, server: 'europe', ...read(SHARED) };
  for (const k of ['levels', 'fce', 'overrides']) shared[k] = { ...(shared[k] || {}) };
  if (!M.SERVERS[shared.server]) shared.server = 'europe';
  const saved = read(OWN) || {};
  own = { ...OWN_DEFAULTS, ...saved };
  // As on the Crafting page: "Sell within" starts at 7 days; saved with the box blank, it gets 7 once
  if (!(+saved.sv >= 2)) { if (!(+own.sellDays > 0)) own.sellDays = 7; own.sv = 2; }
  if (typeof own.tripMount !== 'string' || !D.mounts.some(m => m.id === own.tripMount)) own.tripMount = '';
  // refining.html#item=ID (from today's plan on the Crafting page) opens that refined material
  let hash = location.hash;
  try { hash = decodeURIComponent(hash); } catch { /* keep it as it is */ }
  const linked = /^#item=([A-Za-z0-9_@]+)$/.exec(hash); // links encode @ as %40
  if (linked && byId.has(linked[1])) { own.sel = linked[1]; own.res = resOf(byId.get(linked[1])); saveOwn(); history.replaceState(null, '', location.pathname + location.search); }
  MK = M.loadMarket(shared.server);
  wire();
  render();
  if (linked && byId.has(linked[1]) && $('detail')) $('detail').scrollIntoView({ block: 'start' });
  fetchPrices(false);
}

function setStatus(text, kind) { const el = $('status'); el.textContent = text; el.className = 'status' + (kind ? ' ' + kind : ''); }

async function fetchPrices(force) {
  if (loading) loading.abort();
  const ctl = new AbortController();
  loading = ctl;
  const ids = new Set(), hist = new Set();
  for (const it of items) { ids.add(it.id); hist.add(it.id); for (const [r] of it.r) { ids.add(r); hist.add(r); } }
  for (const x of D.mounts || []) ids.add(x.id); // for the mount picker
  const server = shared.server;
  $('refresh').disabled = true;
  try {
    const r = await M.update(server, MK, {
      priceIds: [...ids], histIds: [...hist], force, signal: ctl.signal,
      onProgress: (done, total) => {
        if (!total) return;
        $('progress').hidden = false; $('progressBar').style.width = (100 * done / total) + '%';
        setStatus(`Loading ${M.SERVERS[server].name} prices ${done}/${total}`, '');
      }
    });
    if (ctl.signal.aborted) return;
    M.saveMarket(server, MK);
    let newest = 0;
    for (const id of ids) if (MK.pAt[id] > newest) newest = MK.pAt[id];
    setStatus(`${M.SERVERS[server].name} · prices ${r.requests ? 'just updated' : ago(newest) + ' old'}`, r.requests ? 'ok' : '');
  } catch (e) {
    if (ctl.signal.aborted) return;
    setStatus(e.kind === 'network' ? 'Couldn’t reach the Albion Online Data Project. Showing saved prices.' : 'Price service error: ' + e.message, 'err');
  } finally {
    if (loading === ctl) { loading = null; $('progress').hidden = true; $('refresh').disabled = false; render(); }
  }
}

/* ---------- events ---------- */
function wire() {
  $('server').innerHTML = Object.entries(M.SERVERS).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join('');
  $('char').innerHTML = P.charOptions();
  $('char').addEventListener('change', e => {
    const changed = P.onCharPick(e.target.value, shared);
    $('char').innerHTML = P.charOptions();
    if (!changed) return;
    saveShared();
    if (loading) loading.abort();
    MK = M.loadMarket(shared.server); render(); fetchPrices(false);
  });
  $('server').addEventListener('change', e => {
    shared.server = e.target.value; saveShared();
    MK = M.loadMarket(shared.server); render(); fetchPrices(false);
  });
  $('refresh').addEventListener('click', () => fetchPrices(true));
  document.addEventListener('click', e => {
    const segBtn = e.target.closest('.seg[data-key] button[data-v]');
    if (segBtn) { own[segBtn.parentElement.dataset.key] = segBtn.dataset.v; saveOwn(); render(); return; }
    const fill = e.target.closest('[data-fill]');
    if (fill) { quickFill(fill.dataset.fill); return; }
    const tab = e.target.closest('[data-res]');
    if (tab) { own.res = tab.dataset.res; own.sel = null; saveOwn(); render(); return; }
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      const fromPlan = !!pick.closest('#focusPlan'); // ask before render(): it redraws the plan, so the row leaves the page
      const it = byId.get(pick.dataset.pick);
      own.res = resOf(it); own.sel = it.id; saveOwn(); render();
      // the detail is below the grid and the plan: show it when picked from the plan, or when it's out of sight (phones)
      if (fromPlan || $('detail').getBoundingClientRect().top > innerHeight - 120) $('detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (e.target.closest('[data-togrid]')) { // back from the detail to its cell in the grid
      const c = document.querySelector('#matrix [aria-pressed="true"]');
      (c || $('matrix')).scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const one = e.target.closest('[data-onecity]');
    if (one) { own.buyWhere = one.dataset.onecity; saveOwn(); render(); return; }
    if (e.target.closest('[data-haulreset]')) { haulKg = null; render(true); return; }
    const fps = e.target.closest('[data-fpscope]');
    if (fps) { own.fpScope = fps.dataset.fpscope; saveOwn(); render(); return; }
    if (e.target.closest('[data-maxfocus]')) {
      const it = byId.get(own.sel), ev = C.evaluate(it, settings(), MK, D);
      // the silver that many refines with focus cost
      const n = C.focusCrafts(ev, settings());
      if (n > 0) own.budget = Math.ceil(C.batch(ev, settings(), n, true).cost);
      own.useFocus = true; saveOwn(); render();
    }
  });
  if ($('tripMount')) {
    $('tripMount').innerHTML = `<option value="">Not limited</option>` + [...D.mounts].sort((a, b) => a.kg - b.kg)
      .map(m => `<option value="${esc(m.id)}">${esc(nameOf(m.id))} · ${esc(H.kgText(m.kg))}</option>`).join('');
    $('tripMount').addEventListener('change', e => { own.tripMount = e.target.value; saveOwn(); render(); });
  }
  if ($('sellDays')) $('sellDays').addEventListener('input', debounce(e => { own.sellDays = Math.max(0, Math.floor(+e.target.value || 0)); saveOwn(); render(); }, 300));
  if ($('budget')) $('budget').addEventListener('input', debounce(e => { own.budget = Math.max(0, +e.target.value || 0); saveOwn(); render(); }, 300)); // missing in an older cached copy of the page
  $('fee').addEventListener('input', debounce(e => { own.fee = Math.max(0, +e.target.value || 0); saveOwn(); render(); }, 250));
  $('focus').addEventListener('input', debounce(e => { shared.focus = Math.max(0, +e.target.value || 0); saveShared(); render(); }, 250));
  $('premium').addEventListener('change', e => { shared.premium = e.target.checked; saveShared(); render(); });
  $('noCaerleon').addEventListener('change', e => { shared.noCaerleon = e.target.checked; saveShared(); render(); });
  if ($('noBrecilien')) $('noBrecilien').addEventListener('change', e => { shared.noBrecilien = e.target.checked; saveShared(); render(); });
  if ($('noCaerleonBuy')) $('noCaerleonBuy').addEventListener('change', e => { shared.noCaerleonBuy = e.target.checked; saveShared(); render(); });
  $('detail').addEventListener('input', debounce(onDetailInput, 500));
  $('detail').addEventListener('change', onDetailInput);
}

function quickFill(kind) {
  const it = byId.get(own.sel);
  if (!it) return;
  const box = $('detail').querySelector('[data-fillval]');
  fillValue = Math.min(100, Math.max(0, Math.floor(+(box && box.value) || 0)));
  if (kind === 'clear') L.clearLines(shared, [it.l]);
  else if (kind === 'line') L.fillLines(shared, D, [it.l], fillValue);
  else {
    const lines = L.linesInGroup(D, L.groupOf(D, it.c));
    if (!confirm(`Set the mastery and every tier for all ${lines.length} refining resources to ${fillValue}?`)) return;
    L.fillLines(shared, D, lines, fillValue);
  }
  saveShared();
  render();
}

function onDetailInput(ev) {
  const el = ev.target, it = byId.get(own.sel);
  if (!it || !el.matches('input')) return;
  if (el.dataset.haulkg != null) { const v = +el.value; haulKg = v > 0 ? v : null; render(true); return; }
  if (el.dataset.ov != null) {
    const v = +el.value;
    if (v > 0) shared.overrides[el.dataset.ov] = v; else delete shared.overrides[el.dataset.ov];
    saveShared();
  } else if (el.dataset.lv != null) {
    const lv = shared.levels[it.l] || (shared.levels[it.l] = { m: 0, s: {} });
    lv.s = lv.s || {};
    const v = Math.min(100, Math.max(0, Math.floor(+el.value || 0)));
    if (el.dataset.lv === 'm') lv.m = v; else if (v) lv.s[el.dataset.lv] = v; else delete lv.s[el.dataset.lv];
    saveShared();
  } else if (el.dataset.cal != null) {
    const v = +el.value, key = it.l + '|' + it.s;
    if (v > 0) shared.fce[key] = C.fceFromGame(it, v); else delete shared.fce[key];
    saveShared();
  } else if (el.id === 'd-focus') { own.useFocus = el.checked; saveOwn(); render(); return; } // the silver view of the grid follows it
  else return;
  render(true);
}

/* ---------- verdicts ---------- */
// What to do with this tier today, following the usual refining routine:
// profitable without focus -> refine it; only on a daily bonus day -> wait for the bonus;
// only with focus -> spend focus; otherwise skip.
function verdict(it, s) {
  const e = C.evaluate(it, s, MK, D);
  if (!e.priced) return { e, k: 'nodata', t: 'No price' };
  if (e.profitN > 0) return { e, k: 'go', t: 'No focus' };
  for (const add of [10, 20]) {
    if ((+own.daily || 0) >= add) continue;
    if (C.evaluate(it, { ...s, daily: add }, MK, D).profitN > 0) return { e, k: 'bonus', t: `+${add}% day` };
  }
  if (e.fc && e.profitF > 0) return { e, k: 'focus', t: 'Focus' };
  return { e, k: 'skip', t: 'Skip' };
}

/* ---------- render ---------- */
function render(detailOnly) {
  if (!D) return;
  const s = settings();
  const resItems = items.filter(i => resOf(i) === own.res);
  if (!own.sel || !byId.has(own.sel) || resOf(byId.get(own.sel)) !== own.res) {
    const best = resItems.map(i => C.evaluate(i, s, MK, D)).filter(e => e.priced).sort((a, b) => b.profitN - a.profitN)[0];
    own.sel = best ? best.item.id : (resItems.find(i => i.t === 4 && i.e === 0) || resItems[0]).id;
  }
  if (!detailOnly) {
    renderControls();
    renderMatrix(resItems, s);
    renderFocusPlan(s);
  }
  renderDetail(byId.get(own.sel), s);
}

function renderControls() {
  $('server').value = shared.server;
  $('tabs').innerHTML = RESOURCES.map(r => `<button type="button" class="tab" role="tab" data-res="${r.key}" aria-selected="${own.res === r.key}"><b>${r.name}</b><small>${esc(resCity[r.key])} +40%</small></button>`).join('');
  const buySeg = document.querySelector('.seg[data-key="buyWhere"]');
  buySeg.querySelectorAll('[data-onecityseg]').forEach(b => b.remove());
  if (C.MARKETS.includes(own.buyWhere)) buySeg.insertAdjacentHTML('beforeend', `<button type="button" data-v="${esc(own.buyWhere)}" data-onecityseg>Only ${esc(own.buyWhere)}</button>`);
  document.querySelectorAll('.seg[data-key]').forEach(seg => {
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(own[seg.dataset.key]) === b.dataset.v));
  });
  if (document.activeElement !== $('fee')) $('fee').value = own.fee;
  if ($('budget') && document.activeElement !== $('budget')) $('budget').value = +own.budget > 0 ? own.budget : '';
  if ($('sellDays') && document.activeElement !== $('sellDays')) $('sellDays').value = +own.sellDays > 0 ? own.sellDays : '';
  if ($('tripMount')) $('tripMount').value = own.tripMount || '';
  if ($('budget')) $('budget').placeholder = tripMount() ? 'one trip' : '1,000 refines'; // what an empty box gives
  if (document.activeElement !== $('focus')) $('focus').value = shared.focus;
  $('premium').checked = !!shared.premium;
  $('noCaerleon').checked = !!shared.noCaerleon;
  if ($('noBrecilien')) $('noBrecilien').checked = !!shared.noBrecilien;
  if ($('noCaerleonBuy')) $('noCaerleonBuy').checked = !!shared.noCaerleonBuy;
}

function renderMatrix(resItems, s) {
  const r = RESOURCES.find(x => x.key === own.res), city = resCity[own.res];
  const sample = resItems.find(i => i.t === 4) || resItems[0];
  const rt = C.rates(sample, city, s, D);
  $('mx-h').innerHTML = `${esc(r.name)} <span class="muted">· refined in ${esc(city)} · return ${pct(rt.rN)}, with focus ${pct(rt.rF)}</span>`;
  const tiers = [...new Set(resItems.map(i => i.t))].sort((a, b) => a - b);
  let html = '<span></span>' + [0, 1, 2, 3, 4].map(e => `<span class="h">.${e}</span>`).join('');
  for (const t of tiers) {
    html += `<span class="t">T${t}</span>`;
    for (let e = 0; e <= 4; e++) {
      const it = resItems.find(i => i.t === t && i.e === e);
      if (!it) { html += '<span class="cell none" aria-hidden="true">·</span>'; continue; }
      const v = verdict(it, s), ev = v.e;
      if (own.view === 'b') { // profit for your silver
        const u = unitsFor(ev, s), bb = C.batch(ev, s, u.N, own.useFocus), pv = ev.priced && !u.over && !u.stuck && !u.heavy ? bb.profit : null;
        const main = !ev.priced ? '—' : u.over ? 'over' : u.stuck ? 'slow' : u.heavy ? 'heavy' : fmtS(bb.profit);
        const sub = !ev.priced ? '' : u.over ? `one costs ${fmt(u.over)}` : u.stuck === 'nodata' ? 'no sales data' : u.stuck ? `~${fmt1(ev.perDay * own.sellDays)} in ${dd(own.sellDays)}` : u.heavy ? `one weighs ${H.kgText(u.heavy)}` : `× ${fmt(u.N)}`;
        html += `<button type="button" class="cell ${ok(pv) ? (pv > 0 ? 'up' : 'down') : ''}" data-pick="${esc(it.id)}" aria-pressed="${it.id === own.sel}" aria-label="${esc(nameOf(it.id))} ${t}.${e}: ${v.t}, ${main}">
          <span class="tag ${v.k}">${v.t}</span><span class="v ${cls(pv)}">${main}</span><span class="m">${sub}</span></button>`;
        continue;
      }
      const main = own.view === 'f' ? (ev.priced && ev.fc ? fmtS1(ev.profitF) : '—')
        : own.view === 'spf' ? (ev.priced && ev.fc ? fmt1(ev.spf) : '—') : (ev.priced ? fmtS1(ev.profitN) : '—');
      const sub = own.view === 'spf' ? (ev.fc ? fmt(ev.fc) + ' focus' : '') : ev.priced ? pct(own.view === 'f' ? ev.marginF : ev.marginN) : '';
      const color = own.view === 'spf' ? '' : cls(ev.priced ? (own.view === 'f' ? ev.profitF : ev.profitN) : null);
      const pv = ev.priced ? (own.view === 'f' ? ev.profitF : ev.profitN) : null;
      html += `<button type="button" class="cell ${ok(pv) && own.view !== 'spf' ? (pv > 0 ? 'up' : 'down') : ''}" data-pick="${esc(it.id)}" aria-pressed="${it.id === own.sel}" aria-label="${esc(nameOf(it.id))} ${t}.${e}: ${v.t}, ${main}">
        <span class="tag ${v.k}">${v.t}</span><span class="v ${color}">${main}</span><span class="m">${sub}</span></button>`;
    }
  }
  $('matrix').innerHTML = html;
  const unit = own.res === 'rock' ? 'block' : own.res === 'ore' ? 'bar' : own.res === 'wood' ? 'plank' : 'unit';
  const silver = +own.budget || 0, days = +own.sellDays || 0, mount = tripMount();
  const per = own.view !== 'b' ? `Per ${unit}` : !(silver > 0) && !(days > 0) && mount ? `Profit for one trip with ${esc(mountText(mount))}: as many ${unit}s as it carries the materials for (× how many)${own.useFocus ? ', focus first' : ''}` : silver > 0 ? `Profit for ${fmt(silver)} silver: as many ${unit}s as it buys (× how many)${own.useFocus ? ', focus first' : ''}`
    : days > 0 ? `Profit for all the ${unit}s that sell in ${dd(days)} (× how many)${own.useFocus ? ', focus first' : ''}` : `Profit for ${fmt(UNITS)} ${unit}s${own.useFocus ? ', focus first' : ''}`;
  $('legend').innerHTML = `<span>${per}, ${own.buyMode === 'order' ? 'buying with buy orders' : 'buying instantly'}, ${own.sellBasis === 'listing' ? 'selling with a sell order' : 'selling instantly'}, station fee ${fmt(+own.fee)}.</span>
    ${own.view === 'b' && days > 0 && silver > 0 ? `<span>No more than sells in ${dd(days)} at the last 7 days' pace.</span>` : ''}
    ${own.view === 'b' && mount && (silver > 0 || days > 0) ? `<span>${esc(`No more than one trip with your ${mountText(mount)} carries.`)}</span>` : ''}
    <span><span class="tag go">No focus</span> profitable as is</span><span><span class="tag bonus">+20% day</span> only on a daily bonus day</span>
    <span><span class="tag focus">Focus</span> only with focus</span><span><span class="tag skip">Skip</span> loses silver</span>`;
}

// Ranks what to spend focus on by silver per focus point: refining only, or crafting too (crafted
// items count once their prices have been loaded on the Crafting page, which shares this cache).
function renderFocusPlan(s) {
  const focus = +shared.focus || 0, all = own.fpScope === 'all';
  const pool = all ? D.items.filter(i => i.f) : items;
  const list = pool.map(i => C.evaluate(i, s, MK, D)).filter(e => e.priced && e.fc && e.profitF > 0).sort((a, b) => b.spf - a.spf).slice(0, all ? 12 : 8);
  const regen = shared.premium ? (focus >= FOCUS_MAX ? ' · full' : ` · +${fmt(FOCUS_PER_DAY)} a day, full in ${Math.ceil((FOCUS_MAX - focus) / FOCUS_PER_DAY)} day${Math.ceil((FOCUS_MAX - focus) / FOCUS_PER_DAY) === 1 ? '' : 's'}`) : ' · focus refills only with Premium';
  $('fpSub').innerHTML = `${fmt(focus)} focus${regen}
    <span class="seg" style="margin-top:6px" role="group" aria-label="What to rank"><button type="button" data-fpscope="ref" aria-pressed="${!all}">Refining</button><button type="button" data-fpscope="all" aria-pressed="${all}">Refining and crafting</button></span>`;
  const where = e => (e.item.rf ? resCity[resOf(e.item)] : e.craftCity);
  $('focusPlan').innerHTML = list.length ? list.map(e => {
    const n = Math.floor(focus / e.fc), it = e.item;
    const slow = ok(e.perDay) && n > e.perDay * 3;
    const inner = `<span style="display:grid;gap:1px;min-width:0"><span><b>${esc(nameOf(it.id))}</b> ${tag(it)}${it.rf ? '' : ' <span class="tag focus">craft</span>'}</span>
        <span class="muted">${esc(where(e))} · ${fmt(e.fc)} focus each · ${fmt(n)} with your focus${slow ? ' · <span class="neg">sells ~' + fmt1(e.perDay) + '/day</span>' : ''}</span></span>
      <span style="display:grid;justify-items:end"><span class="mono big">${fmt1(e.spf)}</span><span class="muted mono">${fmtS(n * e.profitF)}</span></span>`;
    return it.rf ? `<button type="button" class="focus-row rowline" data-pick="${esc(it.id)}">${inner}</button>`
      : `<a class="focus-row rowline" href="index.html#item=${encodeURIComponent(it.id)}" style="text-decoration:none;color:inherit">${inner}</a>`;
  }).join('') + `<p class="note" style="padding-top:8px">Silver per focus point. Spend focus from the top; flat T4–T6 usually pay without it.${all ? ' Crafted items count once their prices are loaded on the Crafting page; click one to open it there.' : ''}</p>`
    : `<p class="note">Nothing pays with focus at these prices yet.${all ? ' Load some categories on the Crafting page to include crafted items.' : ''}</p>`;
}

function renderDetail(it, s) {
  const e = C.evaluate(it, s, MK, D);
  const city = resCity[resOf(it)];
  const name = nameOf(it.id);
  const recipe = it.r.map(([id, q]) => `${q} × ${esc(nameOf(id))}`).join(' + ');

  // Price table: every kind of price in every city, labeled
  const usingBuy = own.buyMode === 'order' ? 'buyorder' : 'listing';
  const plainS = { ...s, overrides: {} };
  const head = `<span class="h">Item</span><span class="h">Price</span>` + C.MARKETS.map(c => `<span class="h">${esc(c)}</span>`).join('');
  const row = (id, kind, label, used, sell) => {
    const vals = C.MARKETS.map(c => ({ c, x: C.marketPrice(MK, id, c, kind, plainS) }));
    const off = c => ((sell ? shared.noCaerleon : shared.noCaerleonBuy) && C.CAERLEON.includes(c)) || (shared.noBrecilien && C.BRECILIEN.includes(c)); // skipped
    const have = vals.filter(v => v.x && !off(v.c)).map(v => v.x.p), best = have.length ? (sell ? Math.max(...have) : Math.min(...have)) : 0;
    return `<span class="rl${used ? ' used' : ''}">${label}${used ? ' \u2713' : ''}</span>` +
      vals.map(v => `<span class="pc${v.x && v.x.p === best && !off(v.c) ? ' best' : ''}${off(v.c) ? ' off' : ''}${v.c === city ? ' home' : ''}" title="${esc(v.c)}${v.x && v.x.at ? ', ' + ago(v.x.at) + ' old' : ''}${off(v.c) ? (C.BRECILIEN.includes(v.c) ? ' (you avoid Brecilien)' : sell ? ' (you skip Caerleon when selling)' : ' (you skip Caerleon when buying)') : ''}">${v.x ? fmt(v.x.p) : '\u2014'}</span>`).join('');
  };
  const vol = id => {
    const vals = C.MARKETS.map(c => (MK.hist[id] || {})[c] || null);
    const top = Math.max(0, ...vals.map(h => (h ? h.n : 0)));
    return '<span class="rl" title="How many sold a day on average over the last 7 days (4 weeks if none sold in 7). For items that sell most days: the last 7 days with data.">Sold / day</span>' +
      vals.map((h, i) => `<span class="pc vol${h && h.n === top && top > 0 ? ' best' : ''}${C.MARKETS[i] === city ? ' home' : ''}" title="${esc(C.MARKETS[i])}${h ? ': ' + fmt1(h.n) + ' sold a day' + (h.w ? ' over the last 4 weeks' : '') + dataAge(h.at) : ''}">${h ? fmt1(h.n) : '\u2014'}</span>`).join('');
  };
  const nmCell = (id, sub) => `<div class="nm" style="grid-row:span 3"><b>${esc(nameOf(id))}</b><small>${sub}</small>
    <input type="number" min="0" step="1" inputmode="numeric" data-ov="${esc(id)}" value="${shared.overrides[id] || ''}" placeholder="your own price" aria-label="Your own price for ${esc(nameOf(id))}"></div>`;
  const gridHtml = head + it.r.map(([id, q]) => nmCell(id, `${q} per refine`) + row(id, 'listing', 'Buy now', usingBuy === 'listing') + row(id, 'buyorder', 'Buy order', usingBuy === 'buyorder') + vol(id)).join('<span class="sep thin"></span>') +
    '<span class="sep"></span>' + nmCell(it.id, 'what you make') + row(it.id, 'listing', 'Sell order', own.sellBasis === 'listing', true) + row(it.id, 'buyorder', 'Sell now', own.sellBasis === 'buyorder', true) + vol(it.id);
  let local = 0, cheap = 0;
  for (const [id, q] of it.r) {
    const l = C.resourceUnit(MK, id, city, s), c = C.resourceUnit(MK, id, 'cheapest', s);
    if (l && c) { local += q * l.u; cheap += q * c.u; }
  }
  const saving = (local - cheap) * (1 - e.rN) * 1000;

  // Scenarios
  const scen = [['Your settings', {}, false], ['Your settings, with focus', {}, true]];
  if ((+own.daily || 0) < 10) scen.push(['Daily bonus +10%', { daily: 10 }, false]);
  if ((+own.daily || 0) < 20) scen.push(['Daily bonus +20%', { daily: 20 }, false], ['Daily bonus +20%, with focus', { daily: 20 }, true]);
  const scenRows = scen.map(([label, extra, focus], i) => {
    const x = Object.keys(extra).length ? C.evaluate(it, settings(extra), MK, D) : e;
    const cost = focus ? x.costF : x.costN, pr = focus ? x.profitF : x.profitN, m = focus ? x.marginF : x.marginN;
    if (focus && !x.fc) return '';
    return `<tr class="${i === 0 ? 'cur' : ''}"><td>${label}</td><td>${pct(focus ? x.rF : x.rN)}</td><td>${fmt1(cost)}</td><td class="${cls(x.priced ? pr : null)}">${x.priced ? fmtS1(pr) : '—'}</td><td>${x.priced ? pct(m) : '—'}</td><td class="${cls(x.priced ? pr : null)}">${x.priced ? fmtS(pr * 1000) : '—'}</td></tr>`;
  }).join('');

  // Batch
  const silver = +own.budget || 0, u = unitsFor(e, s), N = u.N;
  const b = C.batch(e, s, N, own.useFocus);
  const byCity = {};
  b.rows.forEach(r => {
    const c = r.unit ? r.unit.city : '—';
    (byCity[c] || (byCity[c] = [])).push(`${fmt(r.buy)} × ${esc(nameOf(r.id))} <span class="muted mono">${r.unit ? '@ ' + fmt(r.unit.u) : 'no price'}</span>`);
  });
  const stops = Object.entries(byCity).map(([c, lines]) => `<div class="stop${c === city ? ' home' : ''}"><b>${esc(c)}${c === city ? ' · refine here' : ''}</b>
    <span class="muted">${own.buyMode === 'order' ? 'Place buy orders' : 'Buy'}</span>${lines.map(l => `<span>${l}</span>`).join('')}</div>`).join('');
  const sellAt = e.sale ? e.sale.city : city;
  const days = ok(e.perDay) && e.perDay > 0 ? b.items / e.perDay : null;

  // Buying everything in one city, and carrying it
  const buyCitySet = new Set(b.rows.filter(r => r.unit && C.MARKETS.includes(r.unit.city)).map(r => r.unit.city));
  const oneCity = H.oneCityTable({ rows: b.rows, s, m: MK, home: city, profit: e.priced ? b.profit : null, mat: b.mat,
    chosen: buyCitySet.size === 1 ? [...buyCitySet][0] : null, name: nameOf });
  const matKg = C.loadKg(D, b.rows.map(r => [r.id, r.buy]));
  const farKg = C.loadKg(D, b.rows.filter(r => r.unit && C.MARKETS.includes(r.unit.city) && r.unit.city !== city).map(r => [r.id, r.buy]));
  const haul = H.mountSection({ data: D, m: MK, s, kg: matKg, far: farKg, home: city, kgOverride: haulKg, chosen: own.tripMount,
    products: { kg: C.weightOf(D, it.id) * b.items, to: sellAt !== city ? sellAt : null } });

  // Levels
  const lv = shared.levels[it.l] || {}, calKey = it.l + '|' + it.s;
  const tiers = L.specsOf(D, it.l).sort();

  // Keep the cursor in the input being typed in across the re-render
  const act = document.activeElement;
  const keep = act && act.closest && act.closest('#detail') && act.matches('input')
    ? (act.id ? '#' + act.id : act.dataset.ov != null ? `[data-ov="${act.dataset.ov}"]` : act.dataset.lv != null ? `[data-lv="${act.dataset.lv}"]` : act.dataset.cal != null ? '[data-cal]' : act.dataset.haulkg != null ? '[data-haulkg]' : null) : null;
  $('detail').innerHTML = `
    <button type="button" class="linkbtn backlink" data-togrid>↑ Back to the grid</button>
    <div class="card-head">
      <h2 id="d-h">${esc(name)} ${tag(it)}</h2>
      <span class="muted">${recipe} · refine in ${esc(city)} · ${fmt(e.fc)} focus each · station fee ${fmt1(e.fee)} each</span>
    </div>

    <div class="scroll"><div class="mkt mkt7">${gridHtml}</div></div>
    <p class="note">Green is the best price in each row. Outlined is ${esc(city)}, where you refine. \u2713 marks the price the calculator uses; change it with <b>How you buy</b> and <b>How you sell</b> above.
      ${saving > 1 ? `Buying in the cheapest cities instead of ${esc(city)} saves about <b class="pos">${fmt(saving)}</b> per 1,000.` : ''}</p>
    <details class="help"><summary>What do these prices mean?</summary>
      <dl>
        <dt>Buy now</dt><dd>The cheapest price someone is selling for. You get it instantly.</dd>
        <dt>Buy order</dt><dd>The highest price someone is offering. Post your own order at about this price and wait for sellers. Usually cheaper; adds a 2.5% fee.</dd>
        <dt>Sell order</dt><dd>List at about the cheapest current price and wait for buyers. 2.5% fee plus tax.</dd>
        <dt>Sell now</dt><dd>Sell instantly to the highest buy order. Tax only, usually less money.</dd>
      </dl>
    </details>

    <div class="split" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">
      <div class="card" style="padding:0">
        <h3 style="font-size:13px">Profit per unit</h3>
        <div class="scroll"><table><thead><tr><th>Scenario</th><th>Return</th><th>Cost</th><th>Profit</th><th>Margin</th><th>Per 1,000</th></tr></thead><tbody>${scenRows}</tbody></table></div>
        <p class="note">Sells in ${esc(sellAt)} for ${e.sale ? fmt(e.sale.p) : '—'}${ok(e.perDay) ? ` · about ${fmt1(e.perDay)} sold a day${e.perW === 28 ? ' over the last 4 weeks' : ''}${dataAge(e.perAt)}` : ''}. Refining doesn’t fill laborer journals: in the game files they fill from gathering or from crafting gear, so there is no journal profit here.</p>
        ${e.sale && e.sale.listed ? `<p class="note">${esc(nameOf(e.item.id))} is listed at ${fmt(e.sale.listed)} in ${esc(sellAt)}, but ${e.sale.hiq ? `only Excellent and Masterpiece sold there over the last ${e.sale.aw ? '4 weeks' : '7 days'}, for ${fmt(e.sale.p)} on average, so this counts ${fmt(e.sale.p)} (Normal sells for less).` : `it sold for ${fmt(e.sale.p)} on average there over the last ${e.sale.aw ? '4 weeks' : '7 days'}, so this counts ${fmt(e.sale.p)}.`}</p>` : ''}
        ${e.sale && e.sale.jump ? `<p class="note">${esc(jumpText(nameOf(e.item.id), e.sale))}</p>` : ''}
      </div>
      <div class="card" style="padding:0">
        <h3 style="font-size:13px">Plan a batch: ${fmt(N)} refine${N === 1 ? '' : 's'}</h3>
        <p class="note">${u.over ? `One refine costs ${fmt(u.over)}, more than the ${fmt(silver)} silver you set, so this shows one.`
          : u.stuck === 'nodata' ? `No sales data in ${esc(sellAt)}, so none counts as selling within ${dd(own.sellDays)}. This shows one.`
          : u.stuck ? `Only about ${fmt1(e.perDay * own.sellDays)} sell in ${dd(own.sellDays)} in ${esc(sellAt)}, less than one refine makes. This shows one.`
          : u.heavy ? esc(`One refine's materials weigh ${H.kgText(u.heavy)}, more than your ${mountText(tripMount())} carries. This shows one.`)
          : u.limit === 'mount' ? esc(`As many as one trip with your ${mountText(tripMount())} carries the materials for: ${H.kgText(C.loadKg(D, b.rows.map(r => [r.id, r.buy])))}.`)
          : u.limit === 'sales' ? `All that sells in ${dd(own.sellDays)} in ${esc(sellAt)} (${fmt1(e.perDay)} a day)${silver > 0 ? `; your ${fmt(silver)} silver would buy more` : ''}.`
          : !(silver > 0) ? `Type the silver to spend at the top and this shows as many refines as it buys.`
          : e.missing.length ? `Prices are missing, so this shows ${fmt(N)} refines.`
          : `As many as your ${fmt(silver)} silver buys (set at the top).`}</p>
        ${e.fc ? `<div class="specs"><label><input type="checkbox" id="d-focus"${own.useFocus ? ' checked' : ''}><span>Use focus</span></label>
          <button type="button" class="btn" data-maxfocus title="Sets the silver to what that many refines cost">As many as my focus allows</button></div>` : ''}
        <div class="stops">${stops}</div>
        <div class="kv"><span>Total cost (resources ${fmt(b.mat)} + station ${fmt(b.extra)})</span><span class="mono">${fmt(b.cost)}</span></div>
        ${silver > 0 && !u.over && !u.stuck && !e.missing.length ? `<div class="kv"><span>Left of your ${fmt(silver)} silver</span><span class="mono">${fmt(silver - b.cost)}</span></div>` : ''}
        <div class="kv"><span>Sell ${fmt(b.items)} in ${esc(sellAt)}, after tax</span><span class="mono">${e.sale ? fmt(b.revenue) : '—'}</span></div>
        <div class="kv big"><span>Profit</span><span class="mono ${cls(e.priced ? b.profit : null)}">${e.priced ? fmtS(b.profit) : '—'}</span></div>
        <div class="kv"><span>Focus used</span><span class="mono">${b.focusUsed ? fmt(b.focusUsed) + ' of ' + fmt(shared.focus) : 'none'}</span></div>
        ${days ? `<div class="kv"><span>Days to sell at the current pace</span><span class="mono${days > (+own.sellDays || 3) ? ' neg' : ''}">${fmt1(days)}</span></div>` : ''}
      </div>
    </div>

    <div class="split" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">
      <div class="card" style="padding:0">
        <h3 style="font-size:13px">Buy everything in one city</h3>
        <p class="note">All materials for ${fmt(N)} ${esc(name)} from one market, then carry them to ${esc(city)}. Click a city to plan with it.</p>
        ${oneCity}
      </div>
      <div class="card" style="padding:0">
        <h3 style="font-size:13px">Carry it: which mount</h3>
        ${haul}
      </div>
    </div>

    ${it.f ? `<div class="specs" style="padding:10px 12px;background:var(--panel2);border-radius:8px">
      <span class="lbl">Quick fill</span>
      <label>Level <input type="number" min="0" max="100" data-fillval value="${fillValue}" aria-label="Level to fill"></label>
      <button type="button" class="btn" data-fill="line">All ${esc(D.lines[it.l].name)} tiers</button>
      <button type="button" class="btn quiet" data-fill="group">All five resources</button>
      <button type="button" class="btn quiet" data-fill="clear">Clear ${esc(D.lines[it.l].name)}</button>
    </div>
    <div class="specs" aria-label="Refining levels">
      <span class="muted">${esc(D.lines[it.l].name)} levels</span>
      ${tiers.map(t => `<label${t === it.s ? ' style="color:var(--accent)"' : ''}>${t} <input type="number" min="0" max="100" data-lv="${t}" value="${(lv.s || {})[t] || ''}" placeholder="0"></label>`).join('')}
      ${it.s ? '' : `<span class="note">T${it.t} has no Destiny Board node; only T4 to T8 do.</span>`}
      <label>Focus per T${it.t} refine in game <input type="number" min="1" data-cal value="${shared.fce[calKey] != null ? e.fc : ''}" placeholder="${e.fc}"></label>
      <a href="profile.html">All your levels →</a>
    </div>` : ''}`;
  if (keep) { const el = $('detail').querySelector(keep); if (el) el.focus({ preventScroll: true }); }
}

boot();
