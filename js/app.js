// Crafting page: rank crafts for the trip you're willing to make (left), work out one item in detail (right).
import * as C from './calc.js?v=25'; // ?v: a cached older copy can't be mixed in
import * as M from './market.js?v=5'; // ?v: picks up the checks on the API's data
import * as P from './profile.js?v=2';
import * as L from './levels.js';
import * as H from './haul.js?v=24';
import * as I from './i18n.js';
import * as T from './ledger.js?v=3';
import { esc, ok, fmt, fmtS, fmt1, pct, cls, dd, debounce, dataAge, readJSON } from './util.js';

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
function ago(t) {
  if (!t) return '';
  const m = Math.max(0, (Date.now() - t) / 60e3);
  if (m < 1) return 'just now';
  if (m < 60) return Math.round(m) + 'm ago';
  if (m < 48 * 60) return Math.round(m / 60) + 'h ago';
  return Math.round(m / 1440) + 'd ago';
}
const iconUrl = id => `https://render.albiononline.com/v1/item/${encodeURIComponent(id)}.png?size=80&quality=1`;
const icon = (id, size = '') => `<img class="ic ${size}" src="${iconUrl(id)}" alt="" loading="lazy" decoding="async">`;
// An icon that fails to load is hidden (a listener, not an onerror attribute: the Content Security Policy blocks inline script)
document.addEventListener('error', e => { if (e.target instanceof HTMLImageElement && e.target.classList.contains('ic')) e.target.style.visibility = 'hidden'; }, true);
const tierTag = it => `<span class="tier">${it.t}.${it.e}</span>`;
const STATUS = { profit: ['profit', 'Profitable'], focus: ['focus', 'Only with focus'], loss: ['loss', 'Loss'], nodata: ['nodata', 'No price'] };
const STATUS_HELP = { profit: 'Makes money even without focus', focus: 'Only makes money if you spend focus', loss: 'Loses money at these prices', nodata: 'Some prices are missing' };

/* ---------- state ---------- */
const STORE = 'aoc.settings.v1';
const DEFAULTS = {
  server: 'europe', cat: 'all', q: '', tiers: [4, 5, 6, 7, 8], enchants: [0], extra: 1, sellWhere: 'craft', budget: 1000000, sellDays: 7, sv: 2,
  useFocus: false, journals: true, show: 'all', sort: 'profit', sel: null,
  craftCity: 'auto', customBonus: 25, buyMode: 'instant', sellBasis: 'listing', daily: 0, stationFee: 0, focus: 10000,
  maxAge: 48, premium: true, noCaerleon: false, noCaerleonBuy: false, noBrecilien: false, favs: [], tripMin: 30, planSilver: 5000000, planDays: 1, planCraft: false, planOpen: false, rawDeep: false, rawFocus: false, rawSilver: 0, estimate: true, fallbackSell: true, priceCheck: true, levels: {}, fce: {}, overrides: {},
  onlyMine: true, goal: 'profit', fameN: 10, makeParts: false, tripMount: ''
};
const FOCUS_PER_DAY = 10000; // Premium focus a day
const PAGE = 60;
let D = null, S = null, MK = null, loading = null;
let EN = {}; // English item names: the Tracker is English only
let ranked = [], shown = PAGE;
const byId = new Map(), byBase = new Map(), catName = {};
let bench = { id: null, picks: {}, sellPin: null, haulKg: null, trendCity: null };
const detail = new Map();   // 'server|id' -> { q: quality prices, series: 30-day sales } for the open item
const refItems = new Map(); // refined material id -> its refining recipe
const SLOW_DAYS = 3;        // a batch that takes longer than this to sell gets a warning
const SOLD_HELP = 'How many sold a day, every quality, on average over the last 7 days (4 weeks if none sold in 7). For items that sell most days: the last 7 days with data.';
// Market data only exists where players with the data client have looked; this says how to add more.
const gapNote = () => `<p class="note">Prices come from players who browse the market with the Albion Data Client running. Run it, look at the missing items in that city’s market in game, then press Refresh prices. <a href="https://github.com/ao-data/albiondata-client" target="_blank" rel="noopener">Get the Albion Data Client</a></p>`;
let autoSel = false;
let fillValue = 100; // last quick-fill level // true while the selection is ours, not the user's: it follows the top of the list

function loadSettings() {
  const saved = readJSON(STORE);
  const s = { ...DEFAULTS, ...saved };
  // Settings version 2: "Sell within" starts at 7 days, so the list ranks what sells in a week, not what a
  // year of sales would earn. Settings saved before that with the box blank get it once; clearing it sticks.
  if (!(+saved.sv >= 2)) { if (!(+s.sellDays > 0)) s.sellDays = 7; s.sv = 2; }
  for (const k of ['levels', 'fce', 'overrides']) s[k] = { ...(s[k] || {}) };
  if (!M.SERVERS[s.server]) s.server = 'europe';
  if (s.cat === 'factioncape') s.cat = 'cape'; // city and artifact capes now sit with the other capes
  if (!['profit', 'spf', 'margin', 'perDay', 'roiDay', 'sph', 'fame'].includes(s.sort)) s.sort = 'profit';
  if (!['profit', 'fame'].includes(s.goal)) s.goal = 'profit';
  s.fameN = Math.min(100000, Math.max(1, Math.floor(+s.fameN || DEFAULTS.fameN)));
  if (typeof s.tripMount !== 'string' || !/^[A-Z0-9_@]{0,80}$/.test(s.tripMount)) s.tripMount = ''; // checked against the mounts once they load
  if (!['all', 'profit', 'focus'].includes(s.show)) s.show = 'all';
  if (![0, 1, 2, 6].includes(+s.extra)) s.extra = 1;
  if (!['craft', 'best'].includes(s.sellWhere)) s.sellWhere = 'craft';
  if (!Array.isArray(s.tiers) || !s.tiers.length) s.tiers = DEFAULTS.tiers;
  if (!Array.isArray(s.enchants) || !s.enchants.length) s.enchants = DEFAULTS.enchants;
  if (!Array.isArray(s.favs)) s.favs = [];
  return s;
}
const save = debounce(() => {
  let ok = true;
  try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { ok = false; }
  P.syncActive(S);
  P.flashSaved(ok);
}, 300);

// Settings in the shape calc.js expects
function calcS(extra = {}) {
  return {
    ...C.DEFAULTS, premium: S.premium, focus: S.focus, levels: S.levels, fce: S.fce, overrides: S.overrides, journals: S.journals,
    daily: +S.daily || 0, stationFee: +S.stationFee || 0, maxAge: +S.maxAge, buyMode: S.buyMode, sellBasis: S.sellBasis,
    craftCity: S.craftCity, customBonus: S.customBonus, buyCity: 'craft', sellCity: S.sellWhere === 'best' ? 'best' : 'craft',
    skipSell: S.noCaerleon ? C.CAERLEON : [], skipBuy: S.noCaerleonBuy ? C.CAERLEON : [], avoid: S.noBrecilien ? C.BRECILIEN : [], estimate: S.estimate !== false, fallbackSell: S.fallbackSell !== false, priceCheck: S.priceCheck !== false, ...extra
  };
}

// Settings for today's plan, which is refining: the buy and sell choices saved on the Refining page,
// so the plan matches that page, refining each resource in its bonus city.
const REFINE_STORE = 'aoc.refine.v1';
const REFINE_DEFAULTS = { buyMode: 'order', buyWhere: 'craft', sellBasis: 'listing', sellWhere: 'craft', daily: 0, fee: 400 };
function refineS() {
  let r = {};
  r = readJSON(REFINE_STORE);
  r = { ...REFINE_DEFAULTS, ...r };
  return {
    ...C.DEFAULTS, premium: S.premium, focus: S.focus, levels: S.levels, fce: S.fce, overrides: S.overrides, maxAge: +S.maxAge,
    craftCity: 'auto', buyCity: r.buyWhere === 'cheapest' ? 'cheapest' : C.MARKETS.includes(r.buyWhere) ? r.buyWhere : 'craft',
    sellCity: r.sellWhere === 'best' ? 'best' : 'craft', sellBasis: r.sellBasis, buyMode: r.buyMode, daily: +r.daily || 0,
    stationFee: +r.fee || 0, journals: false, skipSell: S.noCaerleon ? C.CAERLEON : [], skipBuy: S.noCaerleonBuy ? C.CAERLEON : [], avoid: S.noBrecilien ? C.BRECILIEN : [], estimate: S.estimate !== false, priceCheck: S.priceCheck !== false
  };
}
const planOpen = () => !!($('planBox') && $('planBox').open);
let planFetched = false; // refining prices have been asked for since the plan was opened

// One item on a trip: buy each resource in the cheapest allowed city, then price it. An item with the same bonus
// everywhere is crafted where the trip makes the most (or in `city`, to compare trips in one place).
// opt.parts: 'buy' every material, 'make' the parts you can craft (base capes, flour, meat, alcohol: see partMade),
// or 'auto' (the default when "Craft base items yourself" is on), whichever trip makes more. e.made lists the parts made.
function trip(it, extra = +S.extra, picks = null, sellPin = null, city = null, opt = {}) {
  const s = calcS(sellPin ? { sellCity: sellPin } : {});
  const mode = opt.parts || (S.makeParts ? 'auto' : 'buy');
  const made = mode === 'buy' ? null : madeParts(it);
  if (!made) return tripCities(it, s, extra, picks, city);
  const alt = tripCities(it, { ...s, overrides: { ...s.overrides, ...made.o } }, extra, picks, city);
  alt.made = made.parts;
  if (mode === 'make') return alt;
  const buy = tripCities(it, s, extra, picks, city);
  return betterTrip(alt, buy) ? alt : buy;
}
function tripCities(it, s, extra, picks, city) {
  const cities = city ? [city] : C.tieCities(it, s, D);
  if (!cities) return tripIn(it, s, extra, picks);
  let best = null;
  for (const c of cities) {
    const e = tripIn(it, { ...s, craftCity: c }, extra, picks);
    if (!best || betterTrip(e, best)) best = e;
  }
  return best;
}
// Priced beats missing prices; then the most profit for the trip (estimates count, as in the list)
const betterTrip = (a, b) => (a.priced !== b.priced ? a.priced : ok(a.b.profit) && (!ok(b.b.profit) || a.b.profit > b.b.profit));
function tripIn(it, s, extra, picks) {
  const route = C.routePlan(it, s, D, MK, extra);
  const plan = { ...(route ? route.plan : {}), ...(picks || {}) };
  const ss = { ...s, buyPlan: plan };
  const e = C.evaluate(it, ss, MK, D);
  e.route = route; e.ss = ss; e.plan = plan;
  e.b = C.batch(e, ss, craftsFor(e, ss), S.useFocus);
  // return on the silver you put in, per day it takes to sell; and silver per hour of your time
  e.roi = e.b.cost > 0 ? e.b.profit / e.b.cost : null;
  e.days = ok(e.perDay) && e.perDay > 0 ? Math.max(1, e.b.items / e.perDay) : null;
  e.roiDay = ok(e.roi) && e.days ? e.roi / e.days : null;
  e.sph = e.b.profit / (Math.max(1, +S.tripMin || 30) / 60);
  return e;
}
// Parts in a recipe that are crafted, not refined (refined materials are on "Make the materials yourself"): the
// base cape of a city or Avalonian cape, flour, meat and alcohol for cooking. What one costs to make on its own trip,
// crafted in its bonus city with its own return rate and station fee (with focus when you use focus). `can` is false
// when your levels can't craft it (before you enter levels, anything counts). Cleared whenever prices or settings change.
const partCache = new Map();
function partMade(id) {
  if (partCache.has(id)) return partCache.get(id);
  const p = byId.get(id), can = !C.hasLevels(S) || C.canCraft(p, S, D);
  let out = { item: p, can, e: null, unit: null, focus: 0 };
  if (can) {
    const pe = trip(p, +S.extra, null, null, null, { parts: 'buy' }); // a part's own parts are bought
    const f = S.useFocus && pe.fc > 0;
    out = { ...out, e: pe, unit: pe.missing.length ? null : (f ? pe.costF / pe.outF : pe.costN / pe.outN), focus: f ? pe.fc / pe.outF : 0 };
  }
  partCache.set(id, out);
  return out;
}
const isPart = id => byId.has(id) && !refItems.has(id);
// Your own price for a part wins; parts with no price to make them, or that your levels can't craft, are bought.
function madeParts(it) {
  const o = {}, parts = {};
  for (const [id] of it.r) {
    if (!isPart(id) || S.overrides[id] > 0) continue;
    const mk = partMade(id);
    if (!mk.can || mk.unit == null) continue;
    o[id] = mk.unit; parts[id] = mk;
  }
  return Object.keys(o).length ? { o, parts } : null;
}

// Crafting fame: what each craft puts in a laborer journal, from the game files (by tier, times the item's fame
// factor for artifacts). null for items no journal takes (city capes, food, potions, mounts, refining).
const famePer = it => (it.j ? it.j[1] : null);
const fameOf = e => (famePer(e.item) ? famePer(e.item) * e.b.N : null);
// Silver each point of fame costs you: what the batch loses after selling it (below 0 when it makes money)
const silverPerFame = e => (fameOf(e) && e.priced ? -e.b.profit / fameOf(e) : null);
// Shown like profit: + when the crafts make silver as well, − for what each point of fame costs
const fameText = x => `${x <= 0 ? '+' : '−'}${fmt1(Math.abs(x))}`;

// Silver a batch takes up front: materials and fees, plus the empty journals it fills.
const spendOf = (e, b) => b.cost + (S.journals && e.journal && e.journal.value > 0 ? Math.floor(b.journalCount + 1e-9) * e.journal.empty.u : 0);
// How many crafts: as many as your silver pays for, and no more than the sell city sells in the
// days you set. One when neither is set (or a material has no price and no days are set). When not
// even one fits, one is shown and `e.over` (what one craft costs, more than your silver) or
// `e.stuck` ('slow' or 'nodata': not one craft's output sells in time) says why. `e.limit` is the
// cap that decided ('silver' or 'sales'); `e.cap` the most crafts that sell in time (null: no limit).
function craftsFor(e, ss) {
  const silver = +S.budget || 0, days = +S.sellDays || 0, mount = tripMount();
  e.over = e.stuck = e.limit = e.cap = e.heavy = e.byTrip = null;
  if (S.goal === 'fame') { e.limit = 'fame'; return tripCap(e, ss, S.fameN, mount); } // crafting for fame: as many as you said
  let N = Infinity;
  if (silver > 0 && !e.missing.length) {
    const spend = n => spendOf(e, C.batch(e, ss, n, S.useFocus));
    const one = spend(1);
    if (one > silver) { e.over = one; return 1; }
    if (one > 0) { N = C.mostCrafts(silver, spend, 1e6).N; e.limit = 'silver'; }
  }
  if (days > 0 && e.sale) {
    e.cap = C.salesCap(e, ss, days, S.useFocus);
    if (!e.cap) { e.stuck = e.perDay > 0 ? 'slow' : 'nodata'; return 1; }
    if (e.cap < N) { N = e.cap; e.limit = 'sales'; }
  }
  N = tripCap(e, ss, N, mount);
  return Number.isFinite(N) ? N : 1;
}
// One trip with your mount (next to Sell within): no more crafts than one load of it carries the materials for.
// e.byTrip when that decided; e.heavy (one craft's materials, in kg) when not even one craft fits.
const tripMount = () => (S.tripMount && D && (D.mounts || []).find(m => m.id === S.tripMount)) || null;
function tripCap(e, ss, N, mount) {
  if (!mount) return N;
  const t = C.tripCrafts(e, ss, mount.kg, S.useFocus, D);
  if (t == null) return N;
  if (t === 0) { e.heavy = C.loadKg(D, C.batch(e, ss, 1, S.useFocus).rows.map(r => [r.id, r.buy])); return 1; }
  if (t < N) { e.byTrip = true; if (e.limit !== 'fame') e.limit = 'mount'; return t; }
  return N;
}
const mountText = m => `${nm(m.id)} (${H.kgText(m.kg)})`;
const budgetHint = () => { if ($('budget')) $('budget').placeholder = tripMount() ? 'one trip' : '1 craft'; }; // what an empty box gives
const cant = e => !!(e.over || e.stuck || e.heavy); // not even one craft fits your silver, sells in time or fits your mount
const slowAt = () => (+S.sellDays > 0 ? +S.sellDays : SLOW_DAYS);
const perCraft = e => (S.useFocus && e.fc ? e.profitF : e.profitN);
const homeOf = e => (e.route ? e.route.home : e.craftCity);
function routeText(e) {
  const stops = [];
  for (const r of e.rows) { const c = r.unit && r.unit.city; if (c && C.MARKETS.includes(c) && c !== homeOf(e) && !stops.includes(c)) stops.push(c); }
  stops.push(e.craftCity === 'custom' ? 'hideout' : e.craftCity);
  const sell = e.sale && e.sale.city;
  if (sell && sell !== e.craftCity && C.SELL_MARKETS.includes(sell)) stops.push('sell ' + sell + (e.sale.insteadOf ? ` (no price in ${e.sale.insteadOf})` : ''));
  return stops.join(' → ');
}

/* ---------- boot ---------- */
// First visit with no levels anywhere: start on the Your levels page, once.
function firstVisit() {
  try {
    if (localStorage.getItem('aoc.onboarded')) return false;
    const saved = readJSON(STORE);
    if (Object.keys(saved.levels || {}).length || Object.keys(saved.fce || {}).length) { localStorage.setItem('aoc.onboarded', '1'); return false; }
    return true;
  } catch { return false; }
}

async function boot() {
  if (firstVisit()) { location.replace('profile.html?welcome=1'); return; }
  try {
    const res = await fetch('data/items.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    D = await res.json();
  } catch {
    setStatus('Couldn’t load data/items.json. Serve the folder over http.', 'err');
    return;
  }
  EN = { ...D.names };
  const en = I.lang === 'tr' ? EN : null; // English names stay searchable in Turkish
  await I.localizeData(D);
  for (const it of D.items) {
    const key = it.id.replace(/@\d$/, '');
    it.name = D.names[key] || it.id;
    it.lc = fold([it.name, en && en[key], it.id].filter(Boolean).join(' | '));
    it.base = it.id.replace(/^T\d_/, '').replace(/@\d$/, '');
    byId.set(it.id, it);
    if (!byBase.has(it.base)) byBase.set(it.base, []);
    byBase.get(it.base).push(it);
  }
  for (const g of D.groups) for (const c of g.cats) catName[c.key] = c.name;
  for (const it of D.items) if (it.rf) refItems.set(it.id, it);
  $('dataInfo').textContent = `${D.items.length.toLocaleString('en-US')} recipes, ${D.generated}`;
  S = loadSettings();
  let hash = location.hash;
  try { hash = decodeURIComponent(hash); } catch { /* keep it as it is */ }
  const linked = /^#item=([A-Za-z0-9_@]+)$/.exec(hash); // links encode @ as %40
  if (linked && byId.has(linked[1])) { S.sel = linked[1]; autoSel = false; history.replaceState(null, '', location.pathname + location.search); }
  MK = M.loadMarket(S.server);
  wire();
  writeControls();
  recompute();
  fetchPrices(false);
}

function setStatus(text, kind) { const el = $('status'); el.textContent = text; el.className = 'status' + (kind ? ' ' + kind : ''); }

/* ---------- controls ---------- */
const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
function wire() {
  $('server').innerHTML = Object.entries(M.SERVERS).map(([k, v]) => opt(k, v.name)).join('');
  $('char').innerHTML = P.charOptions();
  $('char').addEventListener('change', e => {
    const changed = P.onCharPick(e.target.value, S);
    $('char').innerHTML = P.charOptions();
    if (!changed) return;
    try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* ignore */ }
    if (loading) loading.abort();
    MK = M.loadMarket(S.server);
    writeControls(); recompute(); fetchPrices(false);
  });
  let cat = opt('all', 'All categories') + opt('fav', '★ Favorites');
  for (const g of D.groups) cat += `<optgroup label="${esc(g.name)}">${opt('g:' + g.key, 'All ' + g.name.toLowerCase())}${g.cats.map(c => opt(c.key, c.name)).join('')}</optgroup>`;
  $('cat').innerHTML = cat;
  const rests = Object.keys(D.cities).filter(c => D.cities[c].rest);
  $('craftCity').innerHTML = opt('auto', 'Bonus city for each item') + `<optgroup label="Cities">${C.MARKETS.map(c => opt(c, c)).join('')}</optgroup><optgroup label="Rests">${rests.map(c => opt(c, c)).join('')}</optgroup>` + opt('custom', 'Hideout or island');
  $('tiers').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(t => `<button type="button" class="chip" data-tier="${t}">T${t}</button>`).join('');
  $('enchants').innerHTML = [0, 1, 2, 3, 4].map(e => `<button type="button" class="chip" data-ench="${e}">.${e}</button>`).join('');

  $('server').addEventListener('change', e => { if (loading) loading.abort(); S.server = e.target.value; save(); MK = M.loadMarket(S.server); recompute(); fetchPrices(false); });
  $('refresh').addEventListener('click', () => fetchPrices(true));
  $('cat').addEventListener('change', e => { S.cat = e.target.value; viewChanged(); });
  $('q').addEventListener('input', debounce(e => { S.q = e.target.value; viewChanged(); }, 250));
  $('sort').addEventListener('change', e => { S.sort = e.target.value; save(); shown = PAGE; renderList(); });
  $('more').addEventListener('click', () => { shown += PAGE; renderList(); });
  if ($('csv')) $('csv').addEventListener('click', downloadCsv); // missing in an older cached copy of the page
  if ($('copyMissing')) $('copyMissing').addEventListener('click', copyMissing);
  const num = (id, key, min = 0) => $(id) && $(id).addEventListener('input', debounce(e => { S[key] = Math.max(min, +e.target.value || min); save(); recompute(); }, 300));
  num('budget', 'budget'); num('sellDays', 'sellDays'); num('stationFee', 'stationFee'); num('focus', 'focus'); num('customBonus', 'customBonus');
  num('tripMin', 'tripMin', 1); num('planSilver', 'planSilver'); num('planDays', 'planDays', 1);
  if ($('planTable')) $('planTable').addEventListener('click', e => {
    const r = e.target.closest('[data-sel]');
    if (r) { select(r.dataset.sel); showBench(); return; }
    const ref = e.target.closest('[data-ref]');
    if (ref && !e.target.closest('a')) location.href = 'refining.html#item=' + encodeURIComponent(ref.dataset.ref);
  });
  if ($('planBox')) $('planBox').addEventListener('toggle', () => {
    if (S.planOpen !== planOpen()) { S.planOpen = planOpen(); save(); }
    if (planOpen()) { renderPlan(); if (!planFetched) fetchSoon(); }
  });
  if ($('planCraft')) $('planCraft').addEventListener('change', e => { S.planCraft = e.target.checked; save(); renderPlan(); });
  $('maxAge').addEventListener('change', e => { S.maxAge = +e.target.value; save(); recompute(); });
  $('craftCity').addEventListener('change', e => { S.craftCity = e.target.value; $('f-custom').hidden = S.craftCity !== 'custom'; save(); recompute(); });
  for (const k of ['useFocus', 'journals', 'premium', 'noCaerleon']) $(k).addEventListener('change', e => { S[k] = e.target.checked; save(); recompute(); });
  if ($('noBrecilien')) $('noBrecilien').addEventListener('change', e => { S.noBrecilien = e.target.checked; save(); recompute(); }); // missing in an older cached page
  if ($('noCaerleonBuy')) $('noCaerleonBuy').addEventListener('change', e => { S.noCaerleonBuy = e.target.checked; save(); recompute(); });
  if ($('estimate')) $('estimate').addEventListener('change', e => { S.estimate = e.target.checked; save(); recompute(); });
  if ($('fallbackSell')) $('fallbackSell').addEventListener('change', e => { S.fallbackSell = e.target.checked; save(); recompute(); });
  if ($('priceCheck')) $('priceCheck').addEventListener('change', e => { S.priceCheck = e.target.checked; save(); recompute(); });
  if ($('onlyMine')) $('onlyMine').addEventListener('change', e => { S.onlyMine = e.target.checked; viewChanged(); });
  if ($('makeParts')) $('makeParts').addEventListener('change', e => { S.makeParts = e.target.checked; save(); recompute(); });
  if ($('tripMount')) {
    if (S.tripMount && !D.mounts.some(m => m.id === S.tripMount)) S.tripMount = '';
    $('tripMount').innerHTML = `<option value="">Not limited</option>` + [...D.mounts].sort((a, b) => a.kg - b.kg)
      .map(m => `<option value="${esc(m.id)}">${esc(nm(m.id))} · ${esc(H.kgText(m.kg))}</option>`).join('');
    $('tripMount').addEventListener('change', e => { S.tripMount = e.target.value; save(); budgetHint(); recompute(); });
  }
  if ($('fameN')) $('fameN').addEventListener('input', debounce(e => { S.fameN = Math.min(100000, Math.max(1, Math.floor(+e.target.value || 1))); save(); recompute(); }, 300));

  document.addEventListener('click', e => {
    if (e.target.closest('[data-tolist]')) { // back from the item panel to its row in the list (narrow screens)
      const r = document.querySelector('#list .rank[aria-current="true"]');
      (r || $('list')).scrollIntoView({ behavior: 'smooth', block: r ? 'center' : 'start' });
      return;
    }
    const star = e.target.closest('[data-fav]');
    if (star) { toggleFav(star.dataset.fav); return; }
    const seg = e.target.closest('.seg[data-key] button[data-v]');
    if (seg && !seg.closest('#bench')) {
      const k = seg.parentElement.dataset.key, v = seg.dataset.v;
      S[k] = ['extra', 'daily'].includes(k) ? +v : v;
      if (k === 'goal') { // fame sorts by the cheapest fame, profit by the most profit
        if (v === 'fame' && S.sort === 'profit') S.sort = 'fame';
        if (v === 'profit' && S.sort === 'fame') S.sort = 'profit';
        $('sort').value = S.sort; goalFields();
      }
      save(); writeSegs(); shown = PAGE; recompute(); return;
    }
    const tier = e.target.closest('[data-tier]'), ench = e.target.closest('[data-ench]');
    if (tier || ench) {
      const key = tier ? 'tiers' : 'enchants', v = +(tier ? tier.dataset.tier : ench.dataset.ench);
      const set = new Set(S[key]);
      if (e.shiftKey || e.ctrlKey || e.metaKey) { set.clear(); set.add(v); } else if (set.has(v)) { if (set.size > 1) set.delete(v); } else set.add(v);
      S[key] = [...set].sort((a, b) => a - b);
      viewChanged(); return;
    }
    const row = e.target.closest('[data-sel]');
    if (row) {
      const fromList = !!row.closest('#list'); // ask before select(): it redraws the list, so the row leaves the page
      select(row.dataset.sel);
      if (fromList) showBench();
    }
  });

  $('bench').addEventListener('click', onBenchClick);
  $('bench').addEventListener('input', debounce(onBenchInput, 500));
  $('bench').addEventListener('change', onBenchInput);

  $('loadPaste').addEventListener('click', () => {
    const st = $('pasteStatus');
    try {
      const r = M.importPasted($('paste').value.trim(), MK);
      M.saveMarket(S.server, MK);
      st.textContent = `Loaded ${r.kind} for ${r.count} items.`; $('paste').value = '';
      recompute();
    } catch { st.textContent = 'That doesn’t look like data from one of the links. Copy the whole page and try again.'; }
  });
  $('clearCache').addEventListener('click', () => { M.clearMarket(S.server); MK = M.emptyMarket(); recompute(); setStatus('Saved prices cleared.', ''); });
}

function writeSegs() {
  document.querySelectorAll('.seg[data-key]').forEach(seg => {
    if (seg.closest('#bench')) return;
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(S[seg.dataset.key]) === b.dataset.v));
  });
  document.querySelectorAll('[data-tier]').forEach(b => b.setAttribute('aria-pressed', S.tiers.includes(+b.dataset.tier)));
  document.querySelectorAll('[data-ench]').forEach(b => b.setAttribute('aria-pressed', S.enchants.includes(+b.dataset.ench)));
}
function writeControls() {
  $('server').value = S.server;
  $('cat').value = S.cat;
  if ($('cat').value !== S.cat) { S.cat = 'all'; $('cat').value = 'all'; }
  $('q').value = S.q; $('sort').value = S.sort;
  if ($('budget')) $('budget').value = S.budget || ''; // missing in an older cached copy of the page
  if ($('sellDays')) $('sellDays').value = +S.sellDays > 0 ? S.sellDays : '';
  $('stationFee').value = S.stationFee; $('focus').value = S.focus; $('customBonus').value = S.customBonus;
  for (const k of ['tripMin', 'planSilver', 'planDays']) if ($(k)) $(k).value = S[k];
  if ($('planCraft')) $('planCraft').checked = !!S.planCraft;
  if ($('planBox') && S.planOpen && !planOpen()) $('planBox').open = true;
  $('maxAge').value = String(S.maxAge); $('craftCity').value = S.craftCity; $('f-custom').hidden = S.craftCity !== 'custom';
  for (const k of ['useFocus', 'journals', 'premium', 'noCaerleon']) $(k).checked = !!S[k];
  if ($('noBrecilien')) $('noBrecilien').checked = !!S.noBrecilien;
  if ($('noCaerleonBuy')) $('noCaerleonBuy').checked = !!S.noCaerleonBuy;
  if ($('estimate')) $('estimate').checked = S.estimate !== false;
  if ($('fallbackSell')) $('fallbackSell').checked = S.fallbackSell !== false;
  if ($('priceCheck')) $('priceCheck').checked = S.priceCheck !== false;
  if ($('onlyMine')) $('onlyMine').checked = S.onlyMine !== false;
  if ($('makeParts')) $('makeParts').checked = !!S.makeParts;
  if ($('fameN')) $('fameN').value = S.fameN;
  if ($('tripMount')) $('tripMount').value = S.tripMount || '';
  budgetHint();
  goalFields();
  writeSegs();
}
// Crafting for fame takes the number of crafts you type; silver and sell days only matter for profit
function goalFields() {
  const fame = S.goal === 'fame';
  if ($('f-fameN')) $('f-fameN').hidden = !fame;
  for (const k of ['f-budget', 'f-sellDays']) if ($(k)) $(k).hidden = fame;
}
function viewChanged() { shown = PAGE; save(); writeSegs(); recompute(); fetchSoon(); }

/* ---------- items in view ---------- */
function toggleFav(id) {
  const set = new Set(S.favs);
  if (set.has(id)) set.delete(id); else set.add(id);
  S.favs = [...set];
  save();
  if (S.cat === 'fav') recompute(); else { renderList(); renderBench(); }
}
const isFav = id => S.favs.includes(id);

function catSet() {
  if (S.cat === 'all' || S.cat === 'fav') return null;
  if (S.cat.startsWith('g:')) { const g = D.groups.find(x => x.key === S.cat.slice(2)); return new Set(g ? g.cats.map(c => c.key) : []); }
  return new Set([S.cat]);
}
// Search text: lower case the Turkish way, with accents, apostrophes and Turkish letters folded (ı→i, ç→c, ş→s, ğ→g,
// ö→o, ü→u), so "kilic", "KILIÇ" and "Kılıç" find the same items and "adepts" finds "Adept's".
const fold = s => String(s).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/['’]/g, '');
// Every word of the query, in any order
const words = q => fold(q).split(/\s+/).filter(Boolean);
// Only what your Destiny Board levels craft, once you've entered some (a switch next to the tiers). Favorites
// always show: you picked them. `levelHidden` counts what the switch keeps out of the list.
let levelHidden = 0;
const onlyMine = () => S.onlyMine !== false && C.hasLevels(S);
function viewItems() {
  const cats = catSet(), q = words(S.q), tiers = new Set(S.tiers), ench = new Set(S.enchants);
  const hit = it => q.every(w => it.lc.includes(w));
  levelHidden = 0;
  if (S.cat === 'fav') { const f = new Set(S.favs); return D.items.filter(it => f.has(it.id) && hit(it)); }
  const mine = onlyMine();
  return D.items.filter(it => {
    if (!((!cats || cats.has(it.c)) && tiers.has(it.t) && ench.has(it.e) && hit(it))) return false;
    if (mine && !C.canCraft(it, S, D)) { levelHidden++; return false; }
    return true;
  });
}
// What a tier your levels can't craft yet needs, as a sentence; '' when you can craft it.
function needText(it) {
  if (!C.hasLevels(S) || C.canCraft(it, S, D)) return '';
  const need = C.craftNeed(it, D), line = D.lines[it.l] || { name: it.l }, lv = S.levels[it.l] || {};
  if (need.node) return `Refining tier ${it.t} needs the ${line.name} T${it.t} node: the T${it.t - 1} node at 100 unlocks it.`;
  const have = Math.max(Math.floor(+lv.m || 0), ...Object.values(lv.s || {}).map(v => Math.floor(+v || 0)));
  return `Tier ${it.t} needs ${line.name} mastery ${need.level} on the Destiny Board; yours is ${have}.`;
}
function idsFor(items) {
  const price = new Set(), hist = new Set();
  for (const it of items) {
    price.add(it.id); hist.add(it.id);
    for (const [id] of it.r) { price.add(id); hist.add(id); }
    if (it.j) { price.add(it.j[0] + '_EMPTY'); price.add(it.j[0] + '_FULL'); }
  }
  if (items.length) for (const x of D.mounts || []) price.add(x.id); // for the mount picker
  return { priceIds: [...price], histIds: [...hist] };
}

// Prices the open item's extra sections need: what its refined materials are made from, and the
// runes, souls and relics to enchant it.
function benchExtraIds(it) {
  const ids = new Set();
  for (const v of byBase.get(it.base) || [it]) {
    for (const [id] of v.r) { const ref = refItems.get(id); if (ref) for (const [rid] of ref.r) ids.add(rid); }
    if (v.up) ids.add(v.up[0]);
  }
  // the open item's whole chain down to T2, for refining the lower tiers from raw too
  const down = id => { const ref = refItems.get(id); if (ref) for (const [rid] of ref.r) if (!ids.has(rid) || refItems.has(rid)) { ids.add(rid); down(rid); } };
  for (const [id] of it.r) down(id);
  return [...ids];
}

/* ---------- prices ---------- */
const fetchSoon = debounce(() => fetchPrices(false), 600);
async function fetchPrices(force) {
  if (!D) return;
  if (loading) loading.abort();
  const ctl = new AbortController();
  loading = ctl;
  const items = viewItems();
  const sel = byId.get(S.sel);
  if (sel) items.push(...(byBase.get(sel.base) || []));
  planFetched = planOpen();
  if (planFetched) items.push(...refItems.values()); // today's plan is refining
  const { priceIds, histIds } = idsFor(items);
  if (sel) priceIds.push(...benchExtraIds(sel));
  const server = S.server;
  renderLinks(priceIds, histIds);
  $('refresh').disabled = true;
  try {
    const r = await M.update(server, MK, {
      priceIds, histIds, force, signal: ctl.signal,
      onProgress: (done, total) => {
        if (!total) return;
        $('progress').hidden = false; $('progressBar').style.width = (100 * done / total) + '%';
        setStatus(`Loading ${M.SERVERS[server].name} prices ${done}/${total}`, '');
        if (done && done % 4 === 0) recompute();
      }
    });
    if (ctl.signal.aborted) return;
    M.saveMarket(server, MK);
    let newest = 0;
    for (const id of priceIds) if (MK.pAt[id] > newest) newest = MK.pAt[id];
    setStatus(`${M.SERVERS[server].name} · prices ${r.requests ? 'just updated' : 'from ' + ago(newest)}`, r.requests ? 'ok' : '');
  } catch (e) {
    if (ctl.signal.aborted) return;
    M.saveMarket(server, MK);
    setStatus(e.kind === 'network' ? 'Couldn’t reach the Albion Online Data Project. Showing saved prices; see “Prices not loading?” below.' : 'Price service error: ' + e.message, 'err');
  } finally {
    if (loading === ctl) { loading = null; $('progress').hidden = true; $('refresh').disabled = false; recompute(); }
  }
}
function renderLinks(priceIds, histIds) {
  const reqs = [...M.priceRequests(S.server, priceIds).map((r, i) => [r.url, `Prices ${i + 1}`]), ...M.historyRequests(S.server, histIds).map((r, i) => [r.url, `Sales history ${i + 1}`])];
  $('links').innerHTML = reqs.map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join('') || '<span class="note">Nothing to load.</span>';
}

/* ---------- ranked list ---------- */
function recompute() {
  if (!D) return;
  partCache.clear();
  const items = viewItems();
  ranked = items.map(it => trip(it));
  if (!S.sel || !byId.has(S.sel) || autoSel) {
    const top = sortList(ranked.filter(e => e.priced))[0];
    S.sel = top ? top.item.id : (items[0] && items[0].id) || null;
    autoSel = !top;
  }
  renderList();
  renderBench();
  renderPlan();
}

// Today's plan: the best mix of refining for your focus and silver, within what sells. Focus goes
// further on refining unless your crafting levels are high, so crafted items join only if you ask.
function renderPlan() {
  if (!$('planBox')) return;
  const s = refineS();
  const refs = [...refItems.values()].map(it => C.evaluate(it, s, MK, D));
  const craft = !!S.planCraft && !!$('planCraft'); // an older cached page has no switch: refining only
  const crafts = craft ? ranked.filter(e => !e.item.rf) : [];
  const p = C.dayPlan(refs.concat(crafts), { focus: +S.focus || 0, silver: +S.planSilver || 0, days: +S.planDays || 1 });
  const n = p.picks.reduce((a, x) => a + x.nf + x.nn, 0);
  const anyPriced = refs.some(e => e.priced) || crafts.some(e => e.priced);
  $('planSum').textContent = p.picks.length
    ? `${fmtS(p.profit)} from ${fmt(n)} ${craft ? 'crafts' : 'refines'} of ${fmt(p.picks.length)} item${p.picks.length === 1 ? '' : 's'}, using ${fmt(p.focus)} focus and ${fmt(p.silver)} silver`
    : !planOpen() && !anyPriced ? 'refining: open to load prices' : anyPriced ? 'nothing pays within your silver and what sells' : 'load prices first';
  $('planNote').textContent = `Refining only: unless your crafting levels are high, focus earns more on refining. Every refined material, T2–T8 and all enchantments, refined in its bonus city with the buy and sell choices from the Refining page.${craft ? ` Plus the ${fmt(crafts.length)} crafts in view.` : ''} Uses your ${fmt(S.focus)} focus${S.premium ? `; Premium adds ${fmt(FOCUS_PER_DAY)} a day` : ''}. Items without sales data are left out.`;
  $('planTable').innerHTML = `<thead><tr><th>${craft ? 'Refine or craft' : 'Refine'}</th><th>With focus</th><th>Without</th><th>Focus</th><th>Silver needed</th><th>Profit</th></tr></thead><tbody>` +
    (p.picks.length ? p.picks.slice(0, 15).map(x => {
      const it = x.e.item, sub = `${esc(x.e.craftCity)} · sells ~${fmt1(x.e.perDay)}/day in ${esc(x.e.sellCity)}`;
      const name = it.rf ? `<a href="refining.html#item=${encodeURIComponent(it.id)}" title="Open on the Refining page">${esc(it.name)}</a>` : `<b>${esc(it.name)}</b> <span class="tag focus">craft</span>`;
      return `<tr class="rowlink" ${it.rf ? 'data-ref' : 'data-sel'}="${esc(it.id)}"><td>${name} ${tierTag(it)}<small class="muted">${sub}</small></td>
        <td>${x.nf ? fmt(x.nf) : '—'}</td><td>${x.nn ? fmt(x.nn) : '—'}</td><td>${x.focus ? fmt(x.focus) : '—'}</td><td>${fmt(x.silver)}</td><td class="pos"><b>${fmtS(x.profit)}</b></td></tr>`;
    }).join('') : `<tr><td colspan="6" class="muted" style="text-align:left">${loading && planOpen() ? 'Loading refining prices…' : 'Nothing to plan yet.'}</td></tr>`) + '</tbody>';
}
function sortList(list) {
  const key = { profit: e => e.b.profit, spf: e => e.spf, margin: e => (S.useFocus && e.fc ? e.marginF : e.marginN), perDay: e => e.perDay,
    roiDay: e => e.roiDay, sph: e => e.sph, fame: e => { const x = silverPerFame(e); return ok(x) ? -x : null; } }[S.sort];
  return list.slice().sort((a, b) => {
    if (a.priced !== b.priced) return a.priced ? -1 : 1;
    if (cant(a) !== cant(b)) return cant(a) ? 1 : -1; // what doesn't fit your silver or days goes last
    const x = key(a), y = key(b);
    if (!ok(x) && !ok(y)) return 0;
    if (!ok(x)) return 1;
    if (!ok(y)) return -1;
    return y - x;
  });
}
function listed() {
  let list = ranked.filter(e => e.priced);
  if (S.show === 'profit') list = list.filter(e => e.status === 'profit');
  else if (S.show === 'focus') list = list.filter(e => e.status === 'focus');
  return sortList(list);
}
const daysToSell = e => (ok(e.perDay) && e.perDay > 0 ? e.b.items / e.perDay : null);
function renderList() {
  const list = listed();
  // Items without a price still show, at the end, with what's missing, so you can click one and type a price.
  const unpriced = S.show === 'all' ? ranked.filter(e => !e.priced) : [];
  const all = list.concat(unpriced);
  const fame = S.goal === 'fame';
  $('list-h').textContent = S.cat === 'fav' ? 'Your favorites' : fame ? 'Cheapest crafts for fame' : 'Best crafts for this trip';
  const total = all.length;
  const silverEach = +S.budget > 0 ? `${fmt(S.budget)} silver each` : '', inDays = +S.sellDays > 0;
  const mount = tripMount();
  const what = (fame ? `${fmt(S.fameN)} craft${S.fameN === 1 ? '' : 's'} each` : silverEach && inDays ? `${silverEach}, sold within ${dd(S.sellDays)}` : silverEach || (inDays ? `all that sells in ${dd(S.sellDays)}` : mount ? '' : '1 craft each'))
    + (mount ? `${fame || silverEach || inDays ? ', at most ' : ''}one trip with ${mountText(mount)}${fame || silverEach || inDays ? '' : ' each'}` : '');
  $('listSub').textContent = `${list.length.toLocaleString('en-US')} items · ${what}${unpriced.length ? ` · ${fmt(unpriced.length)} without prices` : ''}${levelHidden ? ` · ${fmt(levelHidden)} beyond your levels` : ''}`;
  levelNote();
  missingButton();
  if (!all.length) {
    $('list').innerHTML = `<p class="empty">${S.cat === 'fav' && !S.favs.length ? 'No favorites yet. Click the ☆ next to an item to add it here.' : !ranked.length && levelHidden ? 'Your levels can’t craft anything here yet. Pick lower tiers, or turn off “Only what my levels craft”.' : !ranked.length ? 'Nothing matches. Pick another category or more tiers.' : loading ? 'Loading prices…' : 'Nothing in this group. Try All.'}</p>`;
    $('more').hidden = true;
    return;
  }
  const hint = !list.length && unpriced.length
    ? `<p class="note" style="padding:8px 14px">${loading ? 'Loading prices…' : `None of these has a price where you buy and sell${S.sellWhere === 'craft' ? ', and you sell in the craft city: try Best city' : ''}. Click one to see what's missing or type your own price.`}</p>` : '';
  $('list').innerHTML = hint + all.slice(0, shown).map(e => {
    const it = e.item, st = STATUS[e.status], days = daysToSell(e), fav = isFav(it.id), est = e.priced && e.est.length;
    return `<button type="button" class="rank" data-sel="${esc(it.id)}" aria-current="${it.id === S.sel}">
      ${icon(it.id)}
      <span class="main"><span class="name"><span class="star${fav ? ' on' : ''}" data-fav="${esc(it.id)}" title="${fav ? 'Remove from favorites' : 'Add to favorites'}" aria-hidden="true">${fav ? '★' : '☆'}</span>${esc(it.name)} ${tierTag(it)} <span class="tag ${st[0]}" title="${STATUS_HELP[e.status]}">${st[1]}</span>${est ? ` <span class="tag est" title="${esc(estText(e))}">≈ estimate</span>` : ''}${e.priced && e.sale && e.sale.listed ? ` <span class="tag est" title="${esc(listedText(e))}">listed high</span>` : ''}${e.priced && e.sale && e.sale.jump ? ` <span class="tag est" title="${esc(jumpText(it.name, e.sale))}">price jumped</span>` : ''}</span>
        <span class="sub">${!e.priced ? esc(missingText(e)) : (cant(e) ? `<span class="neg">${esc(e.over ? overText(e) : e.heavy ? heavyText(e) : stuckText(e))}</span> · ` : `${fmt(e.b.N)} craft${e.b.N === 1 ? '' : 's'}${e.limit === 'sales' ? `, all that sells in ${dd(S.sellDays)}` : e.byTrip ? ', one full trip' : ''} · `) + esc(routeText(e)) + `${ok(e.perDay) ? ' · ' + fmt1(e.perDay) + '/day' : ''}${S.sort === 'roiDay' && ok(e.roiDay) ? ` · ${pct(e.roiDay)} a day on your silver` : ''}${S.sort === 'sph' ? ` · ${fmtS(e.sph)}/hour` : ''}${fame && fameOf(e) ? ` · ${fmt(fameOf(e))} fame` : ''}${e.made ? ' · base item crafted' : ''}${days > slowAt() && !e.stuck ? ` · <span class="neg" title="Your ${fmt(e.b.items)} take about ${fmt1(days)} days to sell at the current pace">slow: ~${fmt1(days)} days</span>` : ''}`}</span></span>
      <span class="right">${e.priced ? `<span class="p ${cant(e) ? 'muted' : cls(e.b.profit)}">${est ? '≈' : ''}${fmtS(e.b.profit)}</span><span class="pp">${fame ? (ok(silverPerFame(e)) ? `${fameText(silverPerFame(e))} silver / fame` : 'no fame data') : `${fmtS(perCraft(e))} / craft`}</span>` : '<span class="p muted">—</span>'}</span>
    </button>`;
  }).join('');
  $('more').hidden = total <= shown;
  $('more').textContent = `Show more (${(total - shown).toLocaleString('en-US')} left)`;
}
const overText = e => `one craft costs ${fmt(e.over)}, more than your ${fmt(S.budget)} silver`;
const heavyText = e => `one craft's materials weigh ${H.kgText(e.heavy)}, more than your mount carries`;
const stuckText = e => (e.stuck === 'nodata' ? `no sales data in ${e.sale.city}, so none sells within ${dd(S.sellDays)}`
  : `only ~${fmt1(e.perDay * S.sellDays)} sell in ${dd(S.sellDays)} in ${e.sale.city}`);
// What an unpriced craft is missing, and which prices of a priced one are estimates.
function missingText(e) {
  const city = c => (c === 'best' ? 'any city' : c === 'cheapest' ? 'any city' : c);
  const parts = [];
  if (e.missing.length) parts.push(`no price for ${e.missing.map(nm).join(', ')} in ${city(e.buyCity)}`);
  if (!e.sale) parts.push(`no sell price in ${city(e.sellCity)}`);
  return parts.join('; ') || 'no price';
}
// The sell price was checked against recent sales (More settings: "Check listings against recent sales")
// When only Excellent and Masterpiece sold there (hiq), their average is the yardstick; Normal sells for less.
const listedText = e => (e.sale.hiq
  ? `${e.item.name} is listed at ${fmt(e.sale.listed)} in ${e.sale.city}, but only Excellent and Masterpiece sold there over the last ${e.sale.aw ? '4 weeks' : '7 days'}, for ${fmt(e.sale.p)} on average, so this counts ${fmt(e.sale.p)} (Normal sells for less).`
  : `${e.item.name} is listed at ${fmt(e.sale.listed)} in ${e.sale.city}, but it sold for ${fmt(e.sale.p)} on average there over the last ${e.sale.aw ? '4 weeks' : '7 days'}, so this counts ${fmt(e.sale.p)}.`);
// Selling to a buy order that pays far more than it sold for lately (calc marks it `jump`): shown, not changed
const jumpText = (name, x) => {
  const r = (x.p / x.jump.avg).toFixed(1), w = x.jump.aw ? '4 weeks' : '7 days';
  return x.city === 'Black Market'
    ? `The Black Market pays ${fmt(x.p)} for ${name} now, ${r} times what it paid on average over the last ${w} (${fmt(x.jump.avg)}): the price jumped lately and may fall back before you sell.`
    : `The top buy order for ${name} in ${x.city} is ${fmt(x.p)}, ${r} times what it sold for there on average over the last ${w} (${fmt(x.jump.avg)}): the price jumped lately and may fall back before you sell.`;
};
function estText(e) {
  const sale = e.sale && e.sale.est;
  const parts = [];
  if (sale) parts.push(`${e.item.name} has no current ${e.sale.basis === 'buyorder' ? 'buy order' : 'sell order'} in ${e.sale.city}: ${sale === 'avg' ? `this uses the ${e.sale.aw ? '4-week' : '7-day'} average it sold for there (${fmt1(e.sale.n)} a day)` : 'this uses the last price seen there, older than your price age limit'}.`);
  const mats = e.rows.filter(r => r.unit && r.unit.est);
  if (mats.length) parts.push(`No current price in ${[...new Set(mats.map(r => r.unit.city))].join(', ')} for ${mats.map(r => nm(r.id)).join(', ')}: estimated from recent sales.`);
  return parts.join(' ');
}

/* ---------- spreadsheet export ---------- */
function downloadCsv() {
  const rows = [['Item', 'Tier', 'Status', 'Route', 'Crafts', 'Silver spent', 'Profit per craft', S.goal === 'fame' ? `Profit for ${fmt(S.fameN)} crafts` : +S.budget > 0 ? `Profit for ${fmt(S.budget)} silver` : +S.sellDays > 0 ? `Profit for what sells in ${dd(S.sellDays)}` : tripMount() ? `Profit for one trip with ${mountText(tripMount())}` : 'Profit for 1 craft', 'Margin %', 'Silver per focus', 'Sold per day', 'Days to sell', 'Return per day %', 'Silver per hour', 'Fame', 'Silver per fame', 'Item id']];
  for (const e of listed()) {
    const it = e.item, days = daysToSell(e), m = S.useFocus && e.fc ? e.marginF : e.marginN;
    rows.push([it.name, `${it.t}.${it.e}`, STATUS[e.status][1], routeText(e), cant(e) ? 0 : e.b.N, cant(e) ? 0 : Math.round(spendOf(e, e.b)), Math.round(perCraft(e)), cant(e) ? '' : Math.round(e.b.profit),
      (m * 100).toFixed(1), ok(e.spf) ? e.spf.toFixed(1) : '', ok(e.perDay) ? e.perDay.toFixed(1) : '', ok(days) ? days.toFixed(1) : '',
      ok(e.roiDay) ? (e.roiDay * 100).toFixed(2) : '', Math.round(e.sph), fameOf(e) || '', ok(silverPerFame(e)) ? silverPerFame(e).toFixed(2) : '', it.id]);
  }
  const cell = v => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const csv = '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `albion-crafts-${S.server}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- missing prices, to look up in game ---------- */
// Prices only exist where someone running the Albion Data Client opened that market. This lists, city by city,
// what has no price in the current list, so you can open those in game and fill the gaps.
const unpricedAll = () => ranked.filter(e => !e.priced);
function missingListText() {
  const where = c => I.tr(C.SELL_MARKETS.includes(c) ? c : 'Any market');
  const enchant = id => { const m = /@(\d)$/.exec(id); return m ? ` .${m[1]}` : ''; };
  const groups = new Map();
  const add = (city, kind, line) => {
    const key = city + '\u0000' + kind;
    if (!groups.has(key)) groups.set(key, { city, kind, lines: new Set() });
    groups.get(key).lines.add(line);
  };
  for (const e of unpricedAll()) {
    if (!e.sale) add(where(e.sellCity), 'sell', `${e.item.name} ${e.item.t}.${e.item.e}`);
    for (const id of e.missing) add(where(e.buyCity), 'buy', nm(id) + enchant(id));
  }
  const date = new Date().toISOString().slice(0, 10);
  const out = [I.tr(`Albion Crafter: prices to check in game (${I.tr(M.SERVERS[S.server].name)}, ${date})`),
    I.tr('With the Albion Data Client running, open each one in that city’s market in game, then press Refresh prices.')];
  const sorted = [...groups.values()].sort((a, b) => a.city.localeCompare(b.city) || (a.kind === 'sell' ? -1 : 1));
  for (const g of sorted) out.push('', I.tr(`${g.city}, ${g.kind === 'sell' ? 'to sell' : 'to buy'}:`), ...[...g.lines].map(l => '- ' + l));
  return out.join('\n');
}
async function copyMissing() {
  const btn = $('copyMissing'), text = missingListText();
  let how = null;
  try { await navigator.clipboard.writeText(text); how = 'Copied'; } catch { /* not allowed here */ }
  if (!how) {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(t); t.select();
    try { if (document.execCommand('copy')) how = 'Copied'; } catch { /* ignore */ }
    t.remove();
  }
  if (!how) { // last resort: a text file
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = `albion-missing-prices-${S.server}-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    how = 'Saved as a file';
  }
  btn.textContent = how;
  clearTimeout(copyMissing.t);
  copyMissing.t = setTimeout(missingButton, 1600);
}
function missingButton() {
  const b = $('copyMissing');
  if (!b) return; // an older cached copy of the page
  const n = unpricedAll().length;
  b.hidden = !n;
  b.textContent = `Copy missing list (${fmt(n)})`;
}

// Under the list: how to make it show only what you can craft, until you've entered levels
function levelNote() {
  const el = $('levelNote');
  if (!el) return; // an older cached copy of the page
  const none = !C.hasLevels(S) && S.cat !== 'fav' && S.onlyMine !== false;
  el.hidden = !none;
  if (none && !el.childNodes.length) el.innerHTML = '<span>Enter your Destiny Board levels to list only what you can craft.</span> <a href="profile.html">Your levels →</a>';
}

/* ---------- workbench ---------- */
// On narrow screens the item panel sits below the list (thousands of pixels on a phone): bring it into view
function showBench() { if (matchMedia('(max-width: 1179px)').matches) $('bench').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function select(id) {
  if (!byId.has(id)) return;
  autoSel = false;
  if (bench.id !== id) bench = { id, picks: {}, sellPin: null, haulKg: null, trendCity: null };
  S.sel = id; save();
  renderList(); renderBench();
  const it = byId.get(id), need = idsFor(byBase.get(it.base) || [it]);
  need.priceIds.push(...benchExtraIds(it));
  if (need.priceIds.some(x => !MK.pAt[x])) {
    M.update(S.server, MK, need).then(() => { M.saveMarket(S.server, MK); recompute(); }).catch(() => {});
  }
}
const nm = id => D.names[id.replace(/@\d$/, '')] || id;

/* ---------- extra sections for the open item ---------- */

// Quality prices and 30 days of sales for the open item, fetched once per item and server.
function loadDetail(it) {
  const key = S.server + '|' + it.id;
  if (detail.has(key)) return detail.get(key);
  const d = { loading: true };
  detail.set(key, d);
  Promise.all([M.qualityPrices(S.server, it.id), M.salesSeries(S.server, it.id, 30)])
    .then(([q, series]) => { d.q = q; d.series = series; })
    .catch(() => { d.err = true; })
    .finally(() => { d.loading = false; if (S.sel === it.id) renderBench(); });
  return d;
}

// Refined materials you could refine yourself instead of buying.
function chainSection(it, e, b) {
  const rs = { ...calcS(), craftCity: 'auto', buyCity: 'craft', sellCity: 'craft', journals: false };
  const ch = C.chainPlan(b.rows, refItems, rs, MK, D);
  if (!ch.rows.length) return '';
  const rows = ch.rows.map(r => {
    const u = r.refine, recipe = r.ref.r.map(([id, q]) => `${q} × ${esc(nm(id))}`).join(' + ');
    return `<tr><td><b>${esc(nm(r.id))}</b><small class="muted">${recipe}</small></td><td>${fmt(r.buy)}</td><td>${fmt1(r.unit)}</td>
      <td>${u ? `${fmt1(u.n)}<small class="muted">in ${esc(u.city)}</small>` : '<span class="muted">no price</span>'}</td>
      <td>${u && u.f != null ? `${fmt1(u.f)}<small class="muted">${fmt1(u.fpu)} focus each</small>` : '—'}</td>
      <td class="${cls(u ? Math.max(r.saveN, r.saveF) : null)}">${u ? fmtS(Math.max(r.saveN, r.saveF)) : '—'}</td></tr>`;
  }).join('');
  const total = e.priced ? b.profit + ch.save : null, totalF = e.priced ? b.profit + ch.saveF : null;
  return `<section class="sec">
    <div class="sec-head"><h3>Make the materials yourself</h3><span class="note">Refine them from raw resources in their bonus city instead of buying them.</span></div>
    <div class="scroll"><table class="chain"><thead><tr><th>Material</th><th>You need</th><th>Buy at</th><th>Refine, no focus</th><th>Refine with focus</th><th>Saves</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">${ch.save > 0.5 ? `Refining them yourself adds <b class="pos">${fmtS(ch.save)}</b> without focus${ch.saveF > ch.save + 0.5 ? `, or <b class="pos">${fmtS(ch.saveF)}</b> using ${fmt(ch.focus)} focus` : ''}. Whole chain: <b class="${cls(total)}">${fmtS(total)}</b>${ch.saveF > ch.save + 0.5 ? ` (${fmtS(totalF)} with focus)` : ''}.` : 'Buying the refined materials is cheaper than refining them at these prices.'}</p>
  </section>`;
}

// Parts that are crafted (the base cape of a city or Avalonian cape, flour, meat, alcohol): buy them, or craft them
// yourself first. Both trips, side by side; the switch makes the list craft them too whenever that pays more.
function partsSection(it, e) {
  const ids = it.r.map(([id]) => id).filter(isPart);
  if (!ids.length) return '';
  const buy = trip(it, +S.extra, bench.picks, bench.sellPin, null, { parts: 'buy' });
  const make = trip(it, +S.extra, bench.picks, bench.sellPin, null, { parts: 'make' });
  const rows = ids.map(id => {
    const mk = partMade(id), p = mk.item, i = it.r.findIndex(([x]) => x === id), bu = buy.rows[i].unit;
    const where = mk.e ? (mk.e.craftCity === 'custom' ? 'your hideout' : mk.e.craftCity) : '';
    const recipe = p.r.map(([x, q]) => `${q} × ${esc(nm(x))}`).join(' + ');
    const craft = !mk.can ? `<span class="muted">${esc(needText(p))}</span>`
      : mk.unit == null ? `<span class="muted">no price for ${esc(mk.e.missing.map(nm).join(', '))}</span>`
      : `${fmt1(mk.unit)}<small class="muted">in ${esc(where)}${mk.focus ? `, ${fmt(mk.focus)} focus each` : ''}</small>`;
    const save = bu && mk.can && mk.unit != null ? bu.u - mk.unit : null;
    return `<tr><td><b>${esc(nm(id))}</b> ${idTag(id)}<small class="muted">${recipe}</small></td><td>${fmt(buy.b.rows[i].buy)}</td>
      <td>${bu ? `${fmt1(bu.u)}<small class="muted">${esc(bu.how === 'manual' ? 'your price' : bu.city)}</small>` : '<span class="muted">no price</span>'}</td>
      <td>${craft}</td><td class="${cls(save)}">${ok(save) ? fmtS(save) + '<small class="muted">each</small>' : '—'}</td></tr>`;
  }).join('');
  const madeAny = !!make.made, tile = (label, ev, on) => `<div class="tot"><span>${label}</span><b class="${cls(ev.priced ? ev.b.profit : null)}">${ev.priced ? fmtS(ev.b.profit) : '—'}</b><span>${ev.priced ? `${fmt(ev.b.N)} craft${ev.b.N === 1 ? '' : 's'}, ${fmtS(perCraft(ev))} each` : 'prices missing'}${on ? ' · in use' : ''}</span></div>`;
  const using = e.made ? 'make' : 'buy';
  const better = madeAny && buy.priced && make.priced ? (make.b.profit > buy.b.profit + 0.5 ? 'make' : buy.b.profit > make.b.profit + 0.5 ? 'buy' : null) : null;
  return `<section class="sec">
    <div class="sec-head"><h3>Buy the base item or craft it</h3><span class="note">${esc(nm(ids[0]))}${ids.length > 1 ? ' and more' : ''} can be bought, or crafted first in its own bonus city with its own return rate and station fee.</span></div>
    <div class="scroll"><table class="chain"><thead><tr><th>Base item</th><th>You need</th><th>Buy at</th><th>Craft it for</th><th>Crafting saves</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="totals">${tile('Buying it', buy, using === 'buy')}${madeAny ? tile('Crafting it yourself', make, using === 'make') : ''}</div>
    ${better ? `<p class="note">${better === 'make' ? 'Crafting the base item yourself pays more at these prices.' : 'Buying the base item pays more at these prices.'}</p>` : ''}
    ${madeAny && make.b.focusUsed === buy.b.focusUsed && ids.some(id => partMade(id).focus) ? '<p class="note">Crafting the base item with focus uses focus on top of the focus shown for the trip.</p>' : ''}
    <label class="check" title="Everywhere on this page: the list and this panel use whichever pays more, buying the base item or crafting it"><input type="checkbox" data-makeparts${S.makeParts ? ' checked' : ''}><span>Craft base items myself when that pays more</span></label>
  </section>`;
}

// Buy raw resources, refine them in their bonus city, then craft: how much raw to buy for your
// crafts, or for the silver you set, with the refining and crafting returns at every step.
const idTag = id => { const t = /^T(\d)/.exec(id), x = /@(\d)$/.exec(id); return t ? `<span class="tier">${t[1]}.${x ? x[1] : 0}</span>` : ''; };
function rawSection(it, e, b) {
  if (!b.rows.some(r => refItems.has(r.id) && !(r.unit && r.unit.how === 'manual'))) return '';
  const rs = { ...calcS(), craftCity: 'auto', buyCity: 'craft', sellCity: 'craft', journals: false };
  const craftAt = e.craftCity === 'custom' ? 'your hideout' : e.craftCity;
  const memo = new Map();
  const planFor = N => {
    if (!memo.has(N)) {
      const bb = N === b.N ? b : C.batch(e, e.ss, N, S.useFocus);
      const focus = S.rawFocus ? Math.max(0, (+S.focus || 0) - bb.focusUsed) : 0;
      memo.set(N, { bb, p: C.rawPlan(e, bb, refItems, rs, MK, D, { deep: !!S.rawDeep, focus }) });
    }
    return memo.get(N);
  };
  const silver = +S.rawSilver || +S.budget || 0; // the silver set at the top unless you type your own here
  let x = planFor(b.N), most = null;
  const priced = !x.p.missing.length;
  if (silver > 0 && priced) {
    most = C.mostCrafts(silver, N => planFor(N).p.cost, 100000);
    if (most.N > 0) x = planFor(e.cap > 0 ? Math.min(most.N, e.cap) : e.cap === 0 ? b.N : most.N); // no more than sells in time
  }
  const { bb, p } = x;
  const kg = C.loadKg(D, p.buys.map(y => [y.id, y.count]));
  const cities = [...new Set(p.steps.map(y => y.e.craftCity))];
  const lower = p.steps.some(y => y.e.item.r.some(([id]) => refItems.has(id)));
  const other = bb.rows.filter(r => !(refItems.has(r.id) && !(r.unit && r.unit.how === 'manual')));
  const buyRows = p.buys.map(y => `<tr><td><b>${esc(nm(y.id))}</b> ${idTag(y.id)}${refItems.has(y.id) ? '<small class="muted">lower tier, bought refined</small>' : ''}</td>
      <td><b>${fmt(y.count)}</b></td><td>${y.unit ? fmt1(y.unit.u) + `<small class="muted">${esc(y.unit.city)}</small>` : '<span class="neg">no price</span>'}</td><td>${y.unit ? fmt(y.cost) : '—'}</td></tr>`).join('')
    + (other.length ? `<tr><td><b>Other materials</b><small class="muted">${other.map(r => `${fmt(r.buy)} × ${esc(nm(r.id))}`).join(', ')}</small></td><td>—</td><td>—</td><td>${fmt(p.other)}</td></tr>` : '');
  const ret = (ev, bt) => (bt.Nf && bt.Nn ? `${pct(ev.rF)} / ${pct(ev.rN)}<small class="muted">${fmt(bt.Nf)} with focus / ${fmt(bt.Nn)} without</small>`
    : pct(bt.Nf ? ev.rF : ev.rN) + (bt.Nf ? '<small class="muted">with focus</small>' : ''));
  const stepRows = p.steps.map(y => `<tr><td>Refine <b>${esc(nm(y.id))}</b> ${idTag(y.id)}<small class="muted">${y.e.item.r.map(([id, q]) => `${q} × ${esc(nm(id))}`).join(' + ')}</small></td>
      <td>${fmt(y.count)}</td><td>${esc(y.e.craftCity)}</td><td>${ret(y.e, y.b)}</td><td>${y.b.focusUsed ? fmt(y.b.focusUsed) : '—'}</td></tr>`).join('')
    + `<tr class="cur"><td>Craft <b>${esc(it.name)}</b> ${tierTag(it)}<small class="muted">${it.r.map(([id, q]) => `${q} × ${esc(nm(id))}`).join(' + ')}</small></td>
      <td>${fmt(bb.N)}${bb.items !== bb.N ? `<small class="muted">${fmt1(bb.items)} items</small>` : ''}</td><td>${esc(craftAt)}</td><td>${ret(e, bb)}</td><td>${bb.focusUsed ? fmt(bb.focusUsed) : '—'}</td></tr>`;
  // whole sentences, one text node each, so the Turkish switch can translate them
  const head = silver > 0
    ? (!priced ? `Prices are missing, so the most crafts for ${fmt(silver)} silver can't be worked out yet.`
      : most && most.N > 0 && e.cap === 0 ? `For your ${fmt(bb.N)} crafts.`
      : most && most.N > bb.N ? `${fmt(bb.N)} crafts sell in ${dd(S.sellDays)}, spending ${fmt(p.cost)} (your ${fmt(silver)} silver would make ${fmt(most.N)}).`
      : most && most.N > 0 ? `With ${fmt(silver)} silver you can make ${fmt(bb.N)} crafts, spending ${fmt(p.cost)}.`
      : `${fmt(silver)} silver isn't enough for one craft from raw (one costs about ${fmt(planFor(1).p.cost)}). Showing your ${fmt(b.N)} crafts.`)
    : `For your ${fmt(bb.N)} crafts.`;
  const how = `Buy the amounts below, refine in ${cities.join(' and ')}, then carry the refined materials to ${craftAt} and craft. Everything you buy weighs ${H.kgText(kg)}.`;
  const diff = p.profit - bb.profit;
  return `<section class="sec">
    <div class="sec-head"><h3>From raw resources</h3><span class="note">Buy the raw resources, refine them in their bonus city, then craft. The return rates count at every step, so you buy less than the recipes add up to.</span></div>
    <div class="specs">
      ${lower ? `<div class="seg" role="group" aria-label="Lower tier material"><button type="button" data-rawdeep="0" aria-pressed="${!S.rawDeep}">Buy the lower tier refined</button><button type="button" data-rawdeep="1" aria-pressed="${!!S.rawDeep}">Refine it from raw too</button></div>` : ''}
      <label class="check" title="Refine with the focus your crafting leaves over"><input type="checkbox" data-rawfocus${S.rawFocus ? ' checked' : ''}><span>Use focus to refine</span></label>
      <label>Silver to spend <input type="number" min="0" step="100000" inputmode="numeric" data-rawsilver value="${+S.rawSilver > 0 ? S.rawSilver : ''}" placeholder="${+S.budget > 0 ? fmt(S.budget) : `for ${fmt(b.N)} crafts`}" style="width:130px"></label>
    </div>
    <p><b>${esc(head)}</b> ${p.buys.length ? esc(how) : ''}</p>
    <div class="scroll"><table class="chain"><thead><tr><th>Buy</th><th>Amount</th><th>Price each</th><th>Cost</th></tr></thead><tbody>${buyRows}</tbody></table></div>
    <div class="scroll"><table class="chain"><thead><tr><th>Then</th><th>How many</th><th>Where</th><th>Return rate</th><th>Focus</th></tr></thead><tbody>${stepRows}</tbody></table></div>
    <div class="totals">
      <div class="tot"><span>You spend</span><b>${priced ? fmt(p.cost) : '—'}</b><span>raw ${fmt(p.raw)}${p.other ? ` · other ${fmt(p.other)}` : ''} · fees ${fmt(p.fees + bb.extra)}</span></div>
      <div class="tot"><span>Profit</span><b class="${cls(priced && e.sale ? p.profit : null)}">${priced && e.sale ? fmtS(p.profit) : '—'}</b></div>
      <div class="tot"><span>Against buying refined</span><b class="${cls(priced && e.priced ? diff : null)}">${priced && e.priced ? fmtS(diff) : '—'}</b><span>${priced && e.priced ? (diff >= 0 ? 'more from refining yourself' : 'buying refined pays more') : 'needs refined prices'}</span></div>
      <div class="tot"><span>Focus to refine</span><b>${p.focus ? fmt(p.focus) : 'none'}</b></div>
    </div>
    ${p.left > 0.5 ? `<p class="note">Refining leaves about ${fmt(p.left)} of raw resources over (the last refine's returns, and rounding up); that's counted in the profit.</p>` : ''}
  </section>`;
}

// Craft the plain item and enchant it up, against crafting each enchantment directly. Bought like the trip:
// through as many cities as it shops in, crafted where it crafts.
function enchantSection(it, e) {
  const baseId = it.id.replace(/@\d$/, ''), first = byId.get(baseId + '@1');
  if (!first || !first.up) return '';
  const sp = calcS({ craftCity: e.craftCity }), rows = [];
  for (let k = 1; k <= 4; k++) {
    const v = byId.get(`${baseId}@${k}`);
    if (!v || !v.up) break;
    const ep = C.enchantPath(v, byId, sp, MK, D, Date.now(), +S.extra), ev = C.evaluate(v, sp, MK, D);
    const net = ev.sale ? ev.sale.net : null;
    const bestCost = [ep && ep.total, ep && ep.direct].filter(ok).reduce((a, x) => Math.min(a, x), Infinity);
    const cheaper = ep && ok(ep.total) && ok(ep.direct) ? (ep.total < ep.direct ? 'Enchant' : 'Craft') : ok(ep && ep.total) ? 'Enchant' : ok(ep && ep.direct) ? 'Craft' : null;
    const mats = ep ? ep.steps.map(x => `${fmt(x.count)} × ${esc(nm(x.id))}${x.unit ? ` @ ${fmt(x.unit.u)}` : ' (no price)'}`).join(' + ') : '';
    rows.push(`<tr class="${v.id === it.id ? 'cur' : ''}"><td><b>.${k}</b><small class="muted">${mats}</small></td>
      <td>${ok(ep && ep.direct) ? fmt(ep.direct) : '—'}</td><td>${ok(ep && ep.total) ? fmt(ep.total) : '—'}</td>
      <td>${cheaper ? `<b>${cheaper === 'Enchant' ? 'Enchant .0' : 'Craft .' + k}</b>` : '—'}</td>
      <td>${ok(net) ? fmt(net) : '—'}</td><td class="${cls(ok(net) && Number.isFinite(bestCost) ? net - bestCost : null)}">${ok(net) && Number.isFinite(bestCost) ? fmtS(net - bestCost) : '—'}</td></tr>`);
  }
  return `<section class="sec">
    <div class="sec-head"><h3>Enchant it yourself</h3><span class="note">Craft the plain .0 item and use runes (.1), souls (.2) and relics (.3), instead of crafting with enchanted materials. Per item, buying in as many cities as your trip.</span></div>
    <div class="scroll"><table class="chain"><thead><tr><th>Enchantment</th><th>Craft directly</th><th>Craft .0 + enchant</th><th>Cheaper</th><th>Sells for, after tax</th><th>Profit</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
  </section>`;
}

// Average sale counting the chance of crafting a better quality.
function qualitySection(it, e, b, sellCity, d) {
  if (it.pq) return `<section class="sec"><div class="sec-head"><h3>Quality</h3></div><p class="note">It keeps the quality of the item it’s made from, so it never comes out better than that.</p></section>`;
  let body;
  if (!d || d.loading) body = '<p class="note">Loading prices for each quality…</p>';
  else if (d.err) body = '<p class="note">Couldn’t load prices for each quality.</p>';
  else {
    const city = C.SELL_MARKETS.includes(sellCity) ? sellCity : 'Caerleon';
    const row = d.q[city] || [], key = S.sellBasis === 'buyorder' || city === 'Black Market' ? 'b' : 's';
    const prices = C.QUALITY.map((_, i) => (row[i] && row[i][key] > 0 ? row[i][key] : null));
    const qv = C.qualityValue(prices);
    const netF = e.sale ? e.sale.net / e.sale.p : 1 - C.tax(e.ss);
    const cells = C.QUALITY.map((c, i) => `<tr><td>${C.QUALITY_NAMES[i]}</td><td>${(c * 100).toFixed(c < 0.01 ? 1 : 0)}%</td><td>${prices[i] ? fmt(prices[i]) : qv && qv.used[i] ? `<span class="muted">${fmt(qv.used[i])}*</span>` : '—'}</td></tr>`).join('');
    body = `<div class="split2"><div class="scroll"><table><thead><tr><th>Quality</th><th>Chance</th><th>${key === 'b' ? 'Sell now' : 'Sell order'} in ${esc(city)}</th></tr></thead><tbody>${cells}</tbody></table></div>
      <p class="note">${qv ? `Counting the chance of a better quality, one sells for about <b>${fmt(qv.ev)}</b> on average instead of ${fmt(qv.used[0])} (${qv.gain >= 0 ? '+' : ''}${pct(qv.gain)}). For your ${fmt(b.items)} that is about <b class="${cls(b.items * (qv.ev - qv.used[0]))}">${fmtS(b.items * (qv.ev - qv.used[0]) * netF)}</b> more after tax.` : `No Normal-quality price in ${esc(city)} yet.`}
      Chances are the game's base ones; your specialization and focus raise them a little. * no listing for that quality, so it counts at the price of the quality below.</p></div>`;
  }
  return `<section class="sec"><div class="sec-head"><h3>Quality</h3><span class="note">Crafted items sometimes come out better than Normal and sell for more.</span></div>${body}</section>`;
}

// 30 days of average price (line) and sold per day (bars) in one city.
function trendChart(pts) {
  const W = 640, H = 170, top = 12, priceH = 96, volTop = 120, volH = 38;
  const prices = pts.map(p => p.avg).filter(v => v > 0), maxN = Math.max(1, ...pts.map(p => p.n));
  if (!prices.length && !pts.some(p => p.n > 0)) return '<p class="note">No sales in this city in the last 30 days.</p>';
  const lo = prices.length ? Math.min(...prices) : 0, hi = prices.length ? Math.max(...prices) : 1, span = hi - lo || hi * 0.1 || 1;
  const L = 64, t0 = pts[0].t, t1 = pts[pts.length - 1].t || t0 + 1, x = t => L + (W - L - 10) * ((t - t0) / Math.max(1, t1 - t0));
  const y = v => top + priceH - (v - lo) / span * priceH;
  const bw = Math.max(2, (W - L - 10) / Math.max(1, pts.length) - 2);
  const bars = pts.map(p => `<rect x="${(x(p.t) - bw / 2).toFixed(1)}" y="${(volTop + volH - p.n / maxN * volH).toFixed(1)}" width="${bw.toFixed(1)}" height="${(p.n / maxN * volH).toFixed(1)}" class="tv"><title>${new Date(p.t).toISOString().slice(5, 10)}: ${fmt(p.n)} sold</title></rect>`).join('');
  const line = pts.filter(p => p.avg > 0).map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.avg).toFixed(1)}`).join('');
  const dots = pts.filter(p => p.avg > 0).map(p => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.avg).toFixed(1)}" r="2.6" class="tp"><title>${new Date(p.t).toISOString().slice(5, 10)}: ${fmt(p.avg)}</title></circle>`).join('');
  const d = t => new Date(t).toISOString().slice(5, 10);
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Average price and sales over 30 days">
    ${prices.length ? `<text x="0" y="${top + 4}" class="tl">${fmt(hi)}</text><text x="0" y="${top + priceH}" class="tl">${fmt(lo)}</text>` : ''}
    <line x1="${L}" x2="${W - 10}" y1="${top + priceH}" y2="${top + priceH}" class="tg"/>
    ${bars}<path d="${line}" class="tline"/>${dots}
    <text x="${L}" y="${H - 2}" class="tl">${d(t0)}</text><text x="${W - 10}" y="${H - 2}" class="tl" text-anchor="end">${d(t1)}</text>
    <text x="0" y="${volTop + volH}" class="tl">sold</text></svg>`;
}
function trendSection(sellCity, d) {
  let body;
  if (!d || d.loading) body = '<p class="note">Loading 30 days of sales…</p>';
  else if (d.err) body = '<p class="note">Couldn’t load the sales history.</p>';
  else {
    const cities = C.SELL_MARKETS.filter(c => (d.series[c] || []).some(p => p.n > 0));
    if (!cities.length) body = '<p class="note">No sales recorded in the last 30 days.</p>';
    else {
      const city = cities.includes(bench.trendCity) ? bench.trendCity : cities.includes(sellCity) ? sellCity : cities[0];
      const pts = d.series[city], cut = Date.now() - 7 * 864e5;
      // Prices are from Normal to Outstanding; days when only better qualities sold have none
      const avg = list => { const q = list.filter(p => p.avg > 0), n = q.reduce((a, p) => a + p.n, 0); return n ? q.reduce((a, p) => a + p.avg * p.n, 0) / n : null; };
      const a7 = avg(pts.filter(p => p.t >= cut)), a30 = avg(pts), perDay = pts.reduce((a, p) => a + p.n, 0) / 30;
      const ch = ok(a7) && ok(a30) && a30 ? a7 / a30 - 1 : null;
      body = `<div class="chips">${cities.map(c => `<button type="button" class="chip" data-trend="${esc(c)}" aria-pressed="${c === city}">${esc(c)}</button>`).join('')}</div>
        ${trendChart(pts)}
        <p class="note">${ok(a30) ? `Last 7 days: ${ok(a7) ? fmt(a7) : '—'} on average${ok(ch) ? `, <b class="${ch >= 0 ? 'pos' : 'neg'}">${ch >= 0 ? '+' : ''}${pct(ch)}</b> against the 30-day ${fmt(a30)}` : ''}. About ${fmt1(perDay)} sold a day over 30 days.` : `Only Excellent or Masterpiece quality sold here in the last 30 days, so there is no price line. About ${fmt1(perDay)} sold a day.`}</p>`;
    }
  }
  return `<section class="sec"><div class="sec-head"><h3>Price trend</h3><span class="note">Average price (line) and how many sold of every quality (bars) each day, last 30 days.</span></div>${body}</section>`;
}
const journalName = id => nm(id + '_EMPTY').replace(/ \(Empty\)$/, '');

function renderBench() {
  const it = byId.get(S.sel);
  if (!it) { $('bench').innerHTML = '<p class="empty">Pick an item on the left.</p>'; return; }
  if (bench.id !== it.id) bench = { id: it.id, picks: {}, sellPin: null, haulKg: null, trendCity: null };
  partCache.clear();
  const e = trip(it, +S.extra, bench.picks, bench.sellPin), b = e.b, s = e.ss;
  const N = b.N;
  const craftAt = e.craftCity === 'custom' ? 'your hideout' : e.craftCity, home = homeOf(e);
  const st = STATUS[e.status];
  const bonus = Math.round((e.pb - (+S.daily || 0) / 100) * 100);
  const j = e.journal, jOn = !!(S.journals && j && j.value > 0), jLoses = !!(S.journals && j && j.value != null && j.value <= 0);
  const sellCity = e.sale ? e.sale.city : e.sellCity;

  // Tier x enchantment grid for this item
  const variants = byBase.get(it.base) || [it];
  const tiers = [...new Set(variants.map(v => v.t))].sort((a, c) => a - c);
  let mx = '<span></span>' + [0, 1, 2, 3, 4].map(x => `<span class="h">.${x}</span>`).join('');
  for (const t of tiers) {
    const lock = needText(variants.find(y => y.t === t));
    mx += `<span class="t"${lock ? ` title="${esc(lock)}"` : ''}>T${t}${lock ? ' <span aria-label="locked">🔒</span>' : ''}</span>`;
    for (let x = 0; x <= 4; x++) {
      const v = variants.find(y => y.t === t && y.e === x);
      if (!v) { mx += '<span class="cell none" aria-hidden="true">·</span>'; continue; }
      const ev = v.id === it.id ? e : trip(v);
      const p = ev.priced ? perCraft(ev) : null, approx = ev.priced && ev.est.length ? '≈' : '';
      mx += `<button type="button" class="cell ${ok(p) ? (p > 0 ? 'up' : 'down') : ''}${lock ? ' locked' : ''}" data-sel="${esc(v.id)}" aria-pressed="${v.id === it.id}" aria-label="${esc(v.name)} ${t}.${x}: ${ok(p) ? fmtS(p) : 'no price'} per craft">
        <span class="v ${cls(p)}">${ok(p) ? approx + fmtS(p) : '—'}</span><span class="m">${ok(p) ? pct(S.useFocus && ev.fc ? ev.marginF : ev.marginN) : ''}</span></button>`;
    }
  }

  // Stops on the trip, grouped by city
  const groups = new Map();
  const add = (city, text, silver, kind) => { if (!groups.has(city)) groups.set(city, []); groups.get(city).push({ text, silver, kind }); };
  for (const r of b.rows) {
    const u = r.unit, mk = e.made && e.made[r.id];
    if (!u) { add('No price yet', `${fmt(r.buy)} × ${nm(r.id)}`, null, 'buy'); continue; }
    if (mk) { add(mk.e.craftCity === 'custom' ? 'Your hideout' : mk.e.craftCity, `Craft first: ${fmt(r.buy)} × ${nm(r.id)}, about ${fmt(u.u)} each (see Buy the base item or craft it)`, r.total, 'make'); continue; }
    const how = u.how === 'manual' ? 'Use your own' : u.how === 'order' ? 'Buy order' : 'Buy now';
    const top = u.how === 'order' ? Math.round(u.u / 1.025) : u.u;
    const at = u.how === 'manual' ? '' : ` at ${fmt(top)}${u.how === 'order' ? ` (top bid; post at ${fmt(top + 1)})` : ''}`;
    // A buy order only fills as fast as people sell that material there, and the cheapest listing is often only
    // a few: more than a day of that city's trading takes time, or costs more than this price
    const order = u.how === 'order', traded = u.how === 'manual' ? null : ((MK.hist[r.id] || {})[u.city] || null);
    const fillDays = traded && traded.n > 0 ? r.buy / traded.n : null;
    const fill = ok(fillDays) ? (fillDays > 1 ? ` · ~${fmt1(fillDays)} days of trading here${fillDays > SLOW_DAYS ? (order ? ', may fill slowly' : ', likely not all at this price') : ''}` : '')
      : u.how !== 'manual' && r.buy > 1 ? ` · none sold here in 4 weeks${order ? ', may not fill' : ', likely few at this price'}` : '';
    add(u.how === 'manual' ? 'Your own stock' : u.city, `${how}: ${fmt(r.buy)} × ${nm(r.id)}${at}${fill}`, r.total, 'buy');
  }
  const jCount = Math.floor(b.journalCount + 1e-9);
  const craftKey = e.craftCity === 'custom' ? 'Your hideout' : e.craftCity;
  if (jOn && jCount > 0) add(C.MARKETS.includes(j.empty.city) ? j.empty.city : home, `Buy ${jCount} empty ${journalName(j.id)}${jCount > 1 ? 's' : ''}`, jCount * j.empty.u, 'buy');
  add(craftKey, `Craft ${fmt(N)} × ${it.name}${b.Nf ? ` (${fmt(b.Nf)} with focus)` : ''}`, null, 'craft');
  const sellHow = !e.sale ? 'Sell' : e.sale.basis === 'buyorder' ? 'Sell now' : e.sale.basis === 'listing' ? 'Sell order' : 'Sell';
  add(sellCity, `${sellHow}: ${fmt(b.items)}${e.sale ? ' at ' + (e.sale.est ? '≈' : '') + fmt(e.sale.p) : ''}${e.sale && e.sale.listed ? ` (the ${e.sale.aw ? '4-week' : '7-day'} average sale${e.sale.hiq ? ' of Excellent and Masterpiece' : ''}; cheapest listing ${fmt(e.sale.listed)})` : e.sale && e.sale.basis === 'listing' && e.sale.p > 1 ? ` (cheapest listing; list at ${fmt(e.sale.p - 1)})` : ''}`, e.sale ? b.revenue : null, 'sell');
  if (jOn && jCount > 0) add(sellCity === 'Black Market' ? home : sellCity, `Sell ${jCount} full journal${jCount > 1 ? 's' : ''}`, jCount * j.full.net, 'sell');
  const order = (c) => (c === 'Your own stock' ? 0 : c === 'No price yet' ? 1 : c === craftKey ? 3 : groups.get(c).every(l => l.kind === 'sell') ? 4 : 2);
  const stops = [...groups.keys()].sort((a, c) => order(a) - order(c)).map((c, i) => {
    const lines = groups.get(c), kinds = new Set(lines.map(l => l.kind));
    const role = kinds.has('craft') ? (kinds.has('sell') ? 'Craft and sell' : 'Craft') : kinds.has('make') ? 'Craft the base item' : kinds.has('sell') && !kinds.has('buy') ? 'Sell' : c === 'Your own stock' ? 'Already have' : 'Buy materials';
    return `<li class="stop${kinds.has('craft') ? ' home' : ''}"><div class="stop-h"><span class="dot">${i + 1}</span><span><b>${esc(c)}</b><small>${role}${kinds.has('craft') ? ` · +${bonus}% bonus` : ''}</small></span></div>
      ${lines.map(l => `<div class="ln"><span>${esc(l.text)}</span><span class="${l.kind === 'sell' ? 'pos' : 'muted'}">${l.silver != null ? fmt(l.silver) : l.kind === 'buy' ? '<span class="neg">no price</span>' : ''}</span></div>`).join('')}</li>`;
  }).join('');

  const days = ok(e.perDay) && e.perDay > 0 ? b.items / e.perDay : null;
  const lefts = b.rows.filter(r => r.left >= 0.5 && r.unit);
  const det = loadDetail(it);
  const spend = spendOf(e, b);
  const get = b.revenue + (jOn ? jCount * j.full.net : 0);
  const anyPick = Object.keys(bench.picks).length > 0 || !!bench.sellPin;
  const here = S.craftCity === 'auto' ? e.craftCity : null; // compare buying routes in the city this trip crafts in
  const local = trip(it, 0, null, bench.sellPin, here);
  const gain = b.profit - local.b.profit;
  const cmp = [[0, S.noCaerleonBuy && C.CAERLEON.includes(home) ? 'Buy everything in one city' : `Buy everything in ${home}`], [1, 'Shop in 1 more city'], [2, 'Shop in 2 more cities'], [6, 'Shop in any city']].map(([k, label]) => {
    const ev = k === +S.extra && !anyPick ? e : trip(it, k, null, bench.sellPin, here);
    return `<button type="button" class="cmp-row${k === +S.extra ? ' cur' : ''}" data-extra="${k}" style="width:100%;border:none;border-top:1px solid var(--line2);background:transparent;text-align:left;cursor:pointer;min-height:40px">
      <span>${label}</span><span class="muted">${esc(routeText(ev))}</span><span class="${cls(ev.priced ? ev.b.profit : null)}" style="text-align:right">${ev.priced ? fmtS(ev.b.profit) : '<span class="muted">prices missing</span>'}</span></button>`;
  }).join('');

  // Market prices: every city and every kind of price, labeled. Click a price to use it.
  const plain = { ...s, overrides: {} };
  const ageOf = at => (at ? ', ' + ago(at) : '');
  const mktHead = `<span class="h">Material</span><span class="h">Price</span>` + C.SELL_MARKETS.map(c => `<span class="h">${esc(c)}</span>`).join('');
  const usingBuy = S.buyMode === 'order' ? 'buyorder' : 'listing';
  const priceRow = (kind, label, cities, opts) => {
    const vals = cities.map(c => ({ c, x: C.SELL_MARKETS.includes(c) && (opts.sell || c !== 'Black Market') ? C.marketPrice(MK, opts.id, c, kind, plain) : null }));
    const off = c => ((opts.sell ? S.noCaerleon : S.noCaerleonBuy) && C.CAERLEON.includes(c)) || (S.noBrecilien && C.BRECILIEN.includes(c)); // skipped
    const have = vals.filter(v => v.x && !off(v.c)).map(v => v.x.p);
    const best = have.length ? (opts.sell ? Math.max(...have) : Math.min(...have)) : 0;
    return `<span class="rl${opts.used ? ' used' : ''}" title="${esc(opts.help)}">${label}${opts.used ? ' ✓' : ''}</span>` + vals.map(v => v.x
      ? `<button type="button" class="pcb${v.x.p === best && !off(v.c) ? ' best' : ''}${off(v.c) ? ' off' : ''}" ${opts.attr(v.c)} data-mode="${kind}" aria-pressed="${!!opts.used && v.c === opts.chosen}" title="${esc(v.c)}${ageOf(v.x.at)}${off(v.c) ? (C.BRECILIEN.includes(v.c) ? ' (you avoid Brecilien; click to use it anyway)' : opts.sell ? ' (you skip Caerleon when selling; click to sell here anyway)' : ' (you skip Caerleon when buying; click to buy here anyway)') : ''}" aria-label="${label} in ${esc(v.c)}: ${fmt(v.x.p)}">${fmt(v.x.p)}</button>`
      : '<span class="pcb empty" aria-hidden="true">—</span>').join('');
  };
  // Sold per day in each city, every quality, from the sales history (7 days, or 4 weeks if none sold in 7)
  const volRow = (id, sell) => {
    const vals = C.SELL_MARKETS.map(c => (sell || c !== 'Black Market' ? ((MK.hist[id] || {})[c] || null) : null));
    const top = Math.max(0, ...vals.map(h => (h ? h.n : 0)));
    return `<span class="rl" title="${esc(SOLD_HELP)}">Sold / day</span>` +
      vals.map((h, i) => h ? `<span class="pcb vol${h.n === top && top > 0 ? ' best' : ''}" title="${esc(C.SELL_MARKETS[i])}: ${fmt1(h.n)} sold a day${h.w ? ' over the last 4 weeks' : ''}${dataAge(h.at)}${h.avg ? ' at about ' + fmt(h.avg) : ''}">${fmt1(h.n)}</span>`
        : '<span class="pcb vol empty" aria-hidden="true">—</span>').join('');
  };
  const matRows = it.r.map(([id, qty, noReturn], i) => {
    const chosen = e.rows[i].unit && e.rows[i].unit.city;
    const o = { id, chosen, attr: c => `data-pick="${esc(id)}" data-city="${esc(c)}"` };
    return `<div class="nm" style="grid-row:span 3"><b>${esc(nm(id))}${/@\d$/.test(id) ? ' <span class="tier">.' + id.slice(-1) + '</span>' : ''}</b>
        <small>${qty} per craft · you need ${fmt(b.rows[i].buy)}${noReturn ? ' · never returned' : ''}</small>
        <input type="number" min="0" step="1" inputmode="numeric" data-ov="${esc(id)}" value="${S.overrides[id] || ''}" placeholder="your own price" aria-label="Your own price for ${esc(nm(id))}"></div>` +
      priceRow('listing', 'Buy now', C.SELL_MARKETS, { ...o, used: usingBuy === 'listing', help: 'Cheapest seller: you get it instantly' }) +
      priceRow('buyorder', 'Buy order', C.SELL_MARKETS, { ...o, used: usingBuy === 'buyorder', help: 'Highest buy order: post yours at this price and wait' }) +
      volRow(id, false);
  }).join('<span class="sep thin"></span>');
  const saleKind = e.sale ? (e.sale.basis === 'manual' ? null : e.sale.basis) : null;
  const so = { id: it.id, sell: true, chosen: e.sale && e.sale.city, attr: c => `data-sellpin="${esc(c)}"` };
  const sellRows = `<div class="nm" style="grid-row:span 4"><b>Sell ${esc(it.name)}</b><small>${fmt(b.items)} to sell</small>
      <input type="number" min="0" step="1" inputmode="numeric" data-ov="${esc(it.id)}" value="${S.overrides[it.id] || ''}" placeholder="your own price" aria-label="Your own sell price"></div>` +
    priceRow('listing', 'Sell order', C.SELL_MARKETS, { ...so, used: saleKind === 'listing', help: 'List at the cheapest current price and wait for a buyer' }) +
    priceRow('buyorder', 'Sell now', C.SELL_MARKETS, { ...so, used: saleKind === 'buyorder', help: 'Sell instantly to the highest buy order' }) +
    priceRow('average', 'Sold for', C.SELL_MARKETS, { ...so, used: saleKind === 'average', help: 'Average price it actually sold for over the last 7 days (4 weeks if none sold in 7)' }) +
    volRow(it.id, true);
  const hist = (MK.hist[it.id] || {})[sellCity];
  const modeSeg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, t]) => `<button type="button" data-benchset="${key}" data-v="${v}" aria-pressed="${S[key] === v}">${t}</button>`).join('')}</div>`;

  // Buying everything in one city, and carrying it
  const buyCitySet = new Set(b.rows.filter(r => r.unit && C.MARKETS.includes(r.unit.city)).map(r => r.unit.city));
  const oneCity = H.oneCityTable({ rows: b.rows, s, m: MK, home: e.craftCity === 'custom' ? craftAt : e.craftCity,
    profit: e.priced ? b.profit : null, mat: b.mat, chosen: buyCitySet.size === 1 ? [...buyCitySet][0] : null, name: nm });
  const matKg = C.loadKg(D, b.rows.map(r => [r.id, r.buy]));
  const farKg = C.loadKg(D, b.rows.filter(r => r.unit && C.MARKETS.includes(r.unit.city) && r.unit.city !== e.craftCity).map(r => [r.id, r.buy]));
  const haul = H.mountSection({ data: D, m: MK, s, kg: matKg, far: farKg, home: craftAt, kgOverride: bench.haulKg, chosen: S.tripMount,
    products: { kg: C.weightOf(D, it.id) * b.items, to: sellCity !== e.craftCity ? sellCity : null } });

  // One plain sentence for the whole plan
  const buyCities = [...new Set(e.rows.filter(r => r.unit && C.MARKETS.includes(r.unit.city)).map(r => r.unit.city))];
  const summary = e.priced
    ? `Buy materials in ${buyCities.length ? buyCities.map(esc).join(' and ') : 'your own stock'}, craft ${fmt(N)} in ${esc(craftAt)}${sellCity === e.craftCity ? ' and sell there' : `, sell in ${esc(sellCity)}`}. <b class="${cls(b.profit)}">${b.profit >= 0 ? 'Profit' : 'Loss'} ${fmtS(b.profit)}</b> (${fmtS(b.profit / N)} each).`
    : `Some prices are missing (${esc(missingText(e))}${S.estimate === false ? '' : ', and no recent sales there to estimate from'}), so the profit can’t be worked out yet. ${S.sellWhere === 'craft' && !e.sale ? 'Try selling in the Best city, or type' : 'Type'} your own price in the table below.`;
  const estNote = e.priced && e.est.length ? `<p class="callout">≈ ${esc(estText(e))} Type your own price in the table below to replace it.</p>` : '';
  // Where the sell price came from when the sell city had none (More settings: "When the sell city has no price")
  const fallNote = (!e.sale ? '' : e.sale.insteadOf
    ? `<p class="callout">${esc(it.name)} has no price in ${esc(e.sale.insteadOf)}, so this sells in ${esc(e.sale.city)} instead, ${e.sale.basis === 'buyorder' || e.perDay > 0 ? 'the best city where it sells' : 'the best city that has one'}.</p>`
    : e.sale.now ? `<p class="callout">No sell order is up for ${esc(it.name)} in ${esc(e.sale.city)}, so this sells now to the highest buy order.</p>` : '')
    + (e.sale && e.sale.listed ? `<p class="callout">${esc(listedText(e))}</p>` : '')
    + (e.sale && e.sale.jump ? `<p class="callout">${esc(jumpText(it.name, e.sale))}</p>` : '');

  // Your levels can't craft this tier yet (shown when "Only what my levels craft" is off, or for a favorite)
  const lock = needText(it);
  const lockNote = lock ? `<p class="callout"><span>${esc(lock)}</span> <a href="profile.html">Your levels →</a></p>` : '';
  // Crafting for fame: exactly the crafts you asked for, what to buy for them, and the fame
  const fameMode = S.goal === 'fame', fame = fameOf(e), spfame = silverPerFame(e);
  const listOf = rows => rows.filter(r => r.buy > 0).map(r => `${fmt(r.buy)} × ${nm(r.id)}`).join(', ');
  const buyList = listOf(b.rows.filter(r => !(e.made && e.made[r.id]))), makeList = listOf(b.rows.filter(r => e.made && e.made[r.id]));
  const fameNote = fameMode ? `<p><b>${esc(`To craft ${fmt(N)}, buy ${buyList || 'nothing else'}${makeList ? ` and craft ${makeList} first` : ''}.`)}</b> <span class="note">${esc(`The return rate (${pct(b.Nf && !b.Nn ? e.rF : e.rN)}) gives back part of each craft's materials, so this is less than ${fmt(N)} recipes add up to.`)}</span></p>` : '';
  const fameTiles = fameMode ? `<div class="tot"><span>Fame</span><b>${fame ? fmt(fame) : '—'}</b><span>${fame ? `${fmt(famePer(it))} a craft` : 'not in the game files'}</span></div>
        <div class="tot"><span>Silver per fame</span><b class="${ok(spfame) ? (spfame <= 0 ? 'pos' : 'neg') : 'muted'}">${ok(spfame) ? fameText(spfame) : '—'}</b><span>${ok(spfame) ? (spfame <= 0 ? 'you make silver as well' : 'what the fame costs after you sell') : ''}</span></div>` : '';

  // Levels
  const lv = S.levels[it.l] || {}, line = D.lines[it.l] || { name: it.l }, calKey = it.l + '|' + it.s;
  const group = L.groupOf(D, it.c);
  const specs = Object.keys(D.specs).filter(k => k.startsWith(it.l + '|')).map(k => ({ spec: k.split('|')[1], name: D.specs[k] }))
    .sort((a, c) => (c.spec === it.s) - (a.spec === it.s) || a.name.localeCompare(c.name, I.lang));

  // Keep the cursor in the input being typed in across the re-render
  const act = document.activeElement;
  const keep = act && act.closest && act.closest('#bench') && act.matches('input')
    ? (act.dataset.ov != null ? `[data-ov="${act.dataset.ov}"]` : act.dataset.lv != null ? `[data-lv="${act.dataset.lv}"]` : act.dataset.cal != null ? '[data-cal]' : act.dataset.haulkg != null ? '[data-haulkg]' : act.dataset.rawsilver != null ? '[data-rawsilver]' : null) : null;
  const levelsOpen = $('bench').querySelector('details.levels') ? $('bench').querySelector('details.levels').open : (lv.m || Object.keys(lv.s || {}).length || S.fce[calKey] != null);

  $('bench').innerHTML = `
    <button type="button" class="linkbtn backlink narrow-only" data-tolist>↑ Back to the list</button>
    <div class="bench-head">
      <div style="display:flex;gap:12px;align-items:center;min-width:0">${icon(it.id, 'lg')}
        <div style="display:grid;gap:2px;min-width:0"><h2><button type="button" class="star-btn${isFav(it.id) ? ' on' : ''}" data-fav="${esc(it.id)}" aria-pressed="${isFav(it.id)}" title="${isFav(it.id) ? 'Remove from favorites' : 'Add to favorites'}">${isFav(it.id) ? '★' : '☆'}</button> ${esc(it.name)} ${tierTag(it)}</h2>
          <span class="muted">${esc(catName[it.c] || '')} · craft in ${esc(craftAt)} (+${bonus}%) · ${it.r.every(r => r[2]) ? 'no resources returned' : `return ${pct(e.rN)}`}${e.fc ? `, with focus ${pct(e.rF)} · ${fmt(e.fc)} focus per craft` : ''}</span></div></div>
      <span class="tag ${st[0]}" style="font-size:13px;padding:3px 10px">${st[1]}</span>
    </div>
    <p class="summary">${summary}</p>
    ${lockNote}${estNote}${fallNote}${e.priced ? '' : gapNote()}

    <section class="sec">
      <div class="sec-head"><h3>Every tier and enchantment</h3><span class="note">Profit per craft ${S.useFocus ? 'with' : 'without'} focus on this trip. Click one to switch.</span></div>
      <div class="scroll"><div class="matrix">${mx}</div></div>
    </section>

    <section class="sec">
      <div class="sec-head"><h3>${fameMode ? 'For fame' : 'Your trip'}: ${fmt(N)} craft${N === 1 ? '' : 's'}</h3><span class="ctl" style="flex-wrap:wrap"><span class="note">${esc(routeText(e))}</span><button type="button" class="btn" data-track lang="en" data-no-tr title="Start a run on the Tracker with these buys filled in, to record what it really costs and sells for">Track this craft</button></span></div>
      ${e.over ? `<p class="callout">One craft costs ${fmt(e.over)}, more than the ${fmt(S.budget)} silver you set, so this shows one craft.</p>` : ''}
      ${e.stuck ? `<p class="callout">${e.stuck === 'nodata' ? `No sales data for ${esc(it.name)} in ${esc(sellCity)}, so none counts as selling within ${dd(S.sellDays)}.` : `Only about ${fmt1(e.perDay * S.sellDays)} ${esc(it.name)} sell in ${dd(S.sellDays)} in ${esc(sellCity)}, less than one craft makes.`} This shows one craft.</p>` : ''}
      ${e.limit === 'sales' ? `<p class="note">All that sells in ${dd(S.sellDays)} in ${esc(sellCity)} (${fmt1(e.perDay)} a day)${+S.budget > 0 ? `; your ${fmt(S.budget)} silver would buy more` : ''}.</p>` : ''}
      ${e.byTrip && tripMount() ? `<p class="note">${esc(`As many as one trip with your ${mountText(tripMount())} carries: the materials weigh ${H.kgText(matKg)}.`)}</p>` : ''}
      ${e.heavy && tripMount() ? `<p class="callout">${esc(`One craft's materials weigh ${H.kgText(e.heavy)}, more than your ${mountText(tripMount())} carries, so this shows one craft.`)}</p>` : ''}
      ${fameNote}
      <ol class="stops">${stops}</ol>
      <div class="totals">${fameTiles}
        <div class="tot"><span>You spend</span><b>${fmt(spend)}</b>${+S.budget > 0 && !fameMode && !e.over && !e.missing.length ? `<span>of your ${fmt(S.budget)}</span>` : ''}</div>
        <div class="tot"><span>You get after tax</span><b>${e.sale ? fmt(get) : '—'}</b></div>
        ${j ? `<div class="tot"><span>Journals</span><b class="${jOn ? cls(b.journals) : 'muted'}">${jOn ? fmtS(b.journals) : j.value == null ? 'no price' : jLoses ? 'left out' : 'off'}</b></div>` : ''}
        <div class="tot"><span>Profit</span><b class="${cls(e.priced ? b.profit : null)}">${e.priced ? fmtS(b.profit) : '—'}</b></div>
        <div class="tot"><span>Focus used</span><b>${b.focusUsed ? fmt(b.focusUsed) : 'none'}</b>${S.useFocus && e.fc && !b.Nf ? `<span>one craft needs ${fmt(e.fc)}, you have ${fmt(S.focus)}</span>` : ''}</div>
        <div class="tot"><span>Days to sell</span><b class="${days > slowAt() ? 'neg' : ''}">${ok(days) ? fmt1(days) : '—'}</b><span>${ok(e.perDay) ? `${fmt1(e.perDay)} sell a day in ${esc(sellCity)}${e.perW === 28 ? ', last 4 weeks' : ''}${dataAge(e.perAt)}` : 'no sales data'}</span></div>
        <div class="tot"><span>Return on silver</span><b class="${cls(e.priced ? e.roi : null)}">${e.priced && ok(e.roi) ? pct(e.roi) : '—'}</b><span>${e.priced && ok(e.roiDay) ? `${pct(e.roiDay)} a day while it sells` : ''}</span></div>
        <div class="tot"><span>Silver per hour</span><b class="${cls(e.priced ? e.sph : null)}">${e.priced ? fmtS(e.sph) : '—'}</b><span>for a ${fmt(S.tripMin)}-minute trip</span></div>
      </div>
      ${e.priced && gain > 0.5 ? `<p class="callout">Buying on the way earns <b>${fmtS(gain)}</b> more than buying everything in ${esc(home)}.</p>` : ''}
      ${lefts.length ? `<p class="note">Left over after the batch (the last craft's returns, and rounding up): ${lefts.map(r => `${fmt1(r.left)} × ${esc(nm(r.id))}`).join(', ')}, worth about ${fmt(b.leftValue)}. That's counted in the profit; use it in your next batch.</p>` : ''}
      ${j ? `<p class="note">Each craft fills ${fmt1(j.share * 100)}% of ${/^[AEIOU]/.test(journalName(j.id)) ? 'an' : 'a'} ${esc(journalName(j.id))} (${fmt1(j.perJournal)} crafts per journal)${j.empty && j.full ? `: empty ${fmt(j.empty.u)}, full sells for ${fmt(j.full.p)}` : ''}.</p>` : ''}
      ${jLoses ? `<p class="note">Filling journals loses silver at these prices: a full one sells for ${fmt(j.full.net)} after tax, less than the ${fmt(j.empty.u)} an empty one costs. So this leaves them out.</p>` : ''}
      <div>${cmp}</div>
    </section>

    ${partsSection(it, e)}
    ${chainSection(it, e, b)}
    ${rawSection(it, e, b)}
    ${enchantSection(it, e)}

    <section class="sec">
      <div class="sec-head"><h3>Buy everything in one city</h3><span class="note">All materials for ${fmt(N)} crafts from one market, then carry them to ${esc(craftAt)}. Click a city to plan with it.</span></div>
      ${oneCity}
    </section>

    <section class="sec">
      <div class="sec-head"><h3>Carry it: which mount</h3><span class="note">Mount prices are the cheapest in any city.</span></div>
      ${haul}
    </section>

    <section class="sec">
      <div class="sec-head"><h3>Prices in every city</h3>
        <span class="ctl">${anyPick ? '<button type="button" class="btn quiet" data-reset>Back to the best route</button>' : ''}<span class="note">Green is the best price in each row. Click a price to buy or sell there.</span></span></div>
      <div class="ctl" style="flex-wrap:wrap;gap:8px 18px">
        <span class="ctl"><span class="lbl">How you buy materials</span>${modeSeg('buyMode', [['instant', 'Buy now (instant)'], ['order', 'Buy order (wait, cheaper)']])}</span>
        <span class="ctl"><span class="lbl">How you sell</span>${modeSeg('sellBasis', [['listing', 'Sell order (wait)'], ['buyorder', 'Sell now (instant)'], ['average', '7-day average']])}</span>
      </div>
      <div class="scroll"><div class="mkt">${mktHead}${matRows}<span class="sep"></span>${sellRows}</div></div>
      <details class="help"><summary>What do these prices mean?</summary>
        <dl>
          <dt>Buy now</dt><dd>The cheapest price someone is selling for. You get the items instantly.</dd>
          <dt>Buy order</dt><dd>The highest price someone is offering. Post your own order at about this price and wait for sellers. Usually cheaper; adds a 2.5% fee.</dd>
          <dt>Sell order</dt><dd>List your items at about the cheapest current price and wait for buyers. 2.5% fee plus tax.</dd>
          <dt>Sell now</dt><dd>Sell instantly to the highest buy order. Tax only, usually less money.</dd>
          <dt>Sold for</dt><dd>What it actually sold for on average over the last 7 days, from Normal to Outstanding quality (they sell for about the same). If none sold in 7 days, the last 4 weeks.</dd>
          <dt>Sold / day</dt><dd>How many sold a day in that city, every quality, on average over the last 7 days (or 4 weeks if none sold in 7). Market history only goes up to the last time a player with the data client looked, often days ago, so for items that sell most days it is the last 7 days with data (“data 6 days old”). Selling more than this takes longer; for materials it shows where they're traded most.</dd>
          <dt>✓</dt><dd>The kind of price the calculator is using. Switch it with the buttons above the table.</dd>
          <dt>Posting orders</dt><dd>Your trip suggests 1 silver above the top buy order and 1 below the cheapest listing, so yours is first in line.</dd>
        </dl>
      </details>
      <p class="note">${hist && hist.avg ? `About ${fmt1(hist.n)} sell a day in ${esc(sellCity)}${hist.w ? ', last 4 weeks' : ''}${dataAge(hist.at)}. ` : ''}${e.fee ? `Station fee ${fmt(e.fee)} per craft. ` : ''}Tax ${S.premium ? '4% with Premium' : '8% without Premium'}.</p>
    </section>

    ${qualitySection(it, e, b, sellCity, det)}
    ${trendSection(sellCity, det)}

    ${it.f && !line.noLevels ? `<details class="sec levels"${levelsOpen ? ' open' : ''}>
      <summary style="cursor:pointer;min-height:40px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h3>Your levels: ${esc(line.name)}</h3><span class="note">${fmt(e.fc)} focus per craft, base ${fmt(it.f)}</span></summary>
      <div class="specs" style="margin-top:10px;padding:10px 12px;background:var(--panel2);border-radius:8px">
        <span class="lbl">Quick fill</span>
        <label>Level <input type="number" min="0" max="100" data-fillval value="${fillValue}" aria-label="Level to fill"></label>
        <button type="button" class="btn" data-fill="line">All of ${esc(line.name)}</button>
        ${group ? `<button type="button" class="btn quiet" data-fill="group">Every ${esc(group.name)} mastery</button>` : ''}
        <button type="button" class="btn quiet" data-fill="clear">Clear ${esc(line.name)}</button>
      </div>
      <div class="specs" style="margin-top:10px">
        ${line.mastery === false ? '' : `<label>Mastery <input type="number" min="0" max="100" data-lv="m" value="${lv.m || ''}" placeholder="0"></label>`}
        ${specs.map(sp => `<label${sp.spec === it.s ? ' style="color:var(--accent);font-weight:600"' : ''}>${esc(sp.name)} <input type="number" min="0" max="100" data-lv="${esc(sp.spec)}" value="${(lv.s || {})[sp.spec] || ''}" placeholder="0"></label>`).join('')}
      </div>
      <div class="specs" style="margin-top:8px"><label>Focus per craft shown in game <input type="number" min="1" data-cal value="${S.fce[calKey] != null ? e.fc : ''}" placeholder="${e.fc}"></label>
        <span class="note">Type it to match the game exactly for every tier and enchantment of ${esc(D.specs[calKey] || it.name)}.</span></div>
      ${levelNextHtml(it, e, line, calKey)}
      <p class="note" style="margin-top:8px"><a href="profile.html">Enter all your levels on one page →</a></p>
    </details>` : ''}`;
  if (keep) { const el = $('bench').querySelector(keep); if (el) el.focus({ preventScroll: true }); }
}

// What 10 more levels in the mastery, this item's specialization or another one would save.
function levelNextHtml(it, e, line, calKey) {
  if (S.fce[calKey] != null) return '<p class="note">You typed the focus cost from the game, so the level table is off for this item.</p>';
  const gains = C.specGains(it, e.ss, D, 10);
  if (!gains.length) return '';
  const label = g => (g.what === 'mastery' ? `${line.name} mastery` : g.what === 'own' ? (D.specs[calKey] || it.name) : `Another ${line.name} specialization`);
  const perDay = fc => (fc > 0 ? FOCUS_PER_DAY / fc : 0); // crafts a day, fractions kept so costly items show their gain
  const rows = gains.map(g => {
    const maxed = g.now >= 100, more = perDay(g.fcAfter) - perDay(g.fc);
    const silver = e.priced && e.profitF > 0 ? more * e.profitF : null;
    return `<tr><td><b>${esc(label(g))}</b></td><td>${maxed ? 'maxed' : `${g.now} → ${g.after}`}</td><td>${fmt(g.fc)} → ${fmt(g.fcAfter)}</td>
      <td>${g.fc ? pct(1 - g.fcAfter / g.fc) : '—'}</td><td>${maxed ? '—' : '+' + fmt1(more)}</td><td class="${cls(silver)}">${ok(silver) ? fmtS(silver) : '—'}</td></tr>`;
  }).join('');
  return `<div style="margin-top:10px"><h3 style="font-size:13px">Which level to raise next</h3>
    <div class="scroll"><table class="chain"><thead><tr><th>Raise</th><th>Levels</th><th>Focus per craft</th><th>Less focus</th><th>More crafts a day</th><th>More silver a day</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">For 10 more levels, with ${fmt(FOCUS_PER_DAY)} focus a day (Premium) spent on this item. This item's own specialization saves the most here; the mastery and the other ${esc(line.name)} specializations save a little on every item in it.</p></div>`;
}

function onBenchClick(ev) {
  const t = ev.target;
  const setMode = (key, v) => { if (S[key] !== v) { S[key] = v; save(); writeSegs(); recompute(); return true; } return false; };
  const pick = t.closest('[data-pick]');
  if (pick) {
    bench.picks = { ...bench.picks, [pick.dataset.pick]: pick.dataset.city };
    if (!setMode('buyMode', pick.dataset.mode === 'buyorder' ? 'order' : 'instant')) renderBench();
    return;
  }
  const pin = t.closest('[data-sellpin]');
  if (pin) { bench.sellPin = pin.dataset.sellpin; if (!setMode('sellBasis', pin.dataset.mode)) renderBench(); return; }
  const bs = t.closest('[data-benchset]');
  if (bs) { setMode(bs.dataset.benchset, bs.dataset.v); return; }
  if (t.closest('[data-reset]')) { bench.picks = {}; bench.sellPin = null; renderBench(); return; }
  const one = t.closest('[data-onecity]');
  if (one) { const it = byId.get(S.sel); bench.picks = Object.fromEntries(it.r.map(([id]) => [id, one.dataset.onecity])); renderBench(); return; }
  if (t.closest('[data-haulreset]')) { bench.haulKg = null; renderBench(); return; }
  const rd = t.closest('[data-rawdeep]');
  if (rd) { S.rawDeep = rd.dataset.rawdeep === '1'; save(); renderBench(); return; }
  const tr = t.closest('[data-trend]');
  if (tr) { bench.trendCity = tr.dataset.trend; renderBench(); return; }
  const ex = t.closest('[data-extra]');
  if (ex) { S.extra = +ex.dataset.extra; bench.picks = {}; save(); writeSegs(); recompute(); return; }
  const fill = t.closest('[data-fill]');
  if (fill) quickFill(fill.dataset.fill);
  if (t.closest('[data-track]')) trackCraft();
}

// Start a run on the Tracker with this trip's buys, station fee, journals and focus filled in, and its
// estimate to compare against. Order prices go in without the 2.5% fee: the Tracker adds it. Names go in
// English, as the Tracker is English only.
function trackCraft() {
  const it = byId.get(S.sel);
  if (!it) return;
  const nm = id => EN[id.replace(/@\d$/, '')] || id;
  const e = trip(it, +S.extra, bench.picks, bench.sellPin), b = e.b;
  const j = e.journal, jOn = !!(S.journals && j && j.value > 0), jCount = jOn ? Math.floor(b.journalCount + 1e-9) : 0;
  const before = u => (u.how === 'order' ? u.u / (1 + C.SETUP_FEE) : u.u);
  const city = c => (T.CITIES.includes(c) ? c : '');
  const rows = b.rows.map(r => {
    const u = r.unit;
    if (!u) return { item: r.id, label: nm(r.id), qty: r.buy, price: 0, city: '', how: 'now' };
    return { item: r.id, label: nm(r.id), qty: r.buy, price: Math.round(before(u)), city: city(u.city), how: u.how === 'manual' ? '' : u.how === 'order' ? 'order' : 'now' };
  });
  const sale = e.sale, home = e.craftCity === 'custom' ? 'Hideout' : e.craftCity;
  const { run, entries } = T.runFromTrip({
    name: `${nm(it.id)} ${it.t}.${it.e} × ${fmt(b.N)}`, item: it.id, prem: S.premium, rows, station: b.extra, focus: b.focusUsed,
    journals: jCount > 0 ? { item: j.id + '_EMPTY', label: nm(j.id + '_EMPTY'), n: jCount, price: Math.round(before(j.empty)), city: city(j.empty.city) || city(home), how: j.empty.how } : null,
    plan: { crafts: b.N, items: b.items, mat: b.mat, station: b.extra, jBuy: jCount * (jOn ? j.empty.u : 0), jSell: jCount * (jOn ? j.full.net : 0),
      revenue: sale ? b.revenue : 0, left: b.leftValue, profit: e.priced ? b.profit : 0, focus: b.focusUsed, price: sale ? sale.p : 0,
      sellCity: sale ? city(sale.city) : '', sellHow: sale ? (sale.basis === 'buyorder' ? 'now' : 'order') : '', craftCity: home, est: !!e.priced }
  });
  const db = T.load();
  if (db.runs.length >= T.MAX_RUNS || db.entries.length + entries.length > T.MAX_ENTRIES) { alert('The Tracker is full. Delete old runs there first.'); return; }
  db.runs.push(run); db.entries.push(...entries);
  if (!T.save(db)) { alert('Couldn’t save: browser storage is off or full.'); return; }
  location.href = 'tracker.html#run=' + run.id;
}

function quickFill(kind) {
  const it = byId.get(S.sel);
  if (!it) return;
  const box = $('bench').querySelector('[data-fillval]');
  fillValue = Math.min(100, Math.max(0, Math.floor(+(box && box.value) || 0)));
  if (kind === 'clear') L.clearLines(S, [it.l]);
  else if (kind === 'line') L.fillLines(S, D, [it.l], fillValue);
  else {
    const group = L.groupOf(D, it.c);
    if (!group) return;
    const lines = L.linesInGroup(D, group);
    if (!confirm(`Set every mastery and specialization in ${group.name} (${lines.length} masteries) to ${fillValue}?`)) return;
    L.fillLines(S, D, lines, fillValue);
  }
  save();
  recompute();
}

function onBenchInput(ev) {
  const el = ev.target, it = byId.get(S.sel);
  if (!it || !el.matches('input')) return;
  if (el.dataset.haulkg != null) { const v = +el.value; bench.haulKg = v > 0 ? v : null; renderBench(); return; }
  if (el.dataset.rawsilver != null) { S.rawSilver = Math.max(0, +el.value || 0); save(); renderBench(); return; }
  if (el.dataset.rawfocus != null) { if (S.rawFocus !== el.checked) { S.rawFocus = el.checked; save(); renderBench(); } return; }
  if (el.dataset.makeparts != null) { if (S.makeParts !== el.checked) { S.makeParts = el.checked; save(); writeControls(); recompute(); } return; }
  if (el.dataset.ov != null) {
    const v = +el.value;
    if (v > 0) S.overrides[el.dataset.ov] = v; else delete S.overrides[el.dataset.ov];
  } else if (el.dataset.lv != null) {
    const lv = S.levels[it.l] || (S.levels[it.l] = { m: 0, s: {} });
    lv.s = lv.s || {};
    const v = Math.min(100, Math.max(0, Math.floor(+el.value || 0)));
    if (el.dataset.lv === 'm') lv.m = v; else if (v) lv.s[el.dataset.lv] = v; else delete lv.s[el.dataset.lv];
  } else if (el.dataset.cal != null) {
    const v = +el.value, key = it.l + '|' + it.s;
    if (v > 0) S.fce[key] = C.fceFromGame(it, v); else delete S.fce[key];
  } else return;
  save();
  recompute();
}

boot();
