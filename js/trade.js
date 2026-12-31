// Trade page: buy in one city, carry it, sell in another. Ranks items by profit per trip with the
// mount, silver and sales you have.
import * as C from './calc.js?v=25'; // ?v: trades take prices you typed and cities you chose
import * as M from './market.js?v=5'; // ?v: picks up the checks on the API's data
import * as P from './profile.js?v=2';
import * as I from './i18n.js';
import { esc, ok, fmt, fmtS, fmt1, pct, debounce, readJSON as read, writeJSON as write } from './util.js';

const $ = id => document.getElementById(id);

const SHARED = 'aoc.settings.v1', OWN = 'aoc.trade.v1', SHOW = 100;
const OWN_DEFAULTS = { cat: 'refined', tiers: [4, 5, 6], enchants: [0, 1], buyMode: 'instant', sellBasis: 'listing', mount: 'T8_MOUNT_OX', kg: 3200, budget: 5000000, days: 3, sort: 'trip', mine: {} };
let D = null, shared = null, own = null, MK = null, loading = null;
const byId = new Map(), raw = [], rawIds = new Set();

function saveShared() {
  const all = read(SHARED);
  for (const k of ['server', 'premium', 'noCaerleon', 'noCaerleonBuy', 'noBrecilien']) all[k] = shared[k];
  write(SHARED, all);
  P.syncActive({ ...all });
  P.flashSaved(true);
}
const saveOwn = debounce(() => { write(OWN, own); P.flashSaved(true); }, 250);
const nameOf = id => D.names[id.replace(/@\d$/, '')] || id;
const tierOf = id => +((/^T(\d)/.exec(id) || [])[1] || 0), enchOf = id => +((/@(\d)$/.exec(id) || [])[1] || 0);

async function boot() {
  try {
    const res = await fetch('data/items.json');
    if (!res.ok) throw new Error();
    D = await res.json();
  } catch { setStatus('Couldn’t load data/items.json. Serve the folder over http.', 'err'); return; }
  await I.localizeData(D);
  for (const it of D.items) byId.set(it.id, it);
  // Raw resources: what refining recipes use that isn't itself made at a station
  const seen = new Set();
  for (const it of D.items) if (it.rf) for (const [id] of it.r) if (!byId.has(id) && !seen.has(id)) { seen.add(id); rawIds.add(id); raw.push({ id, t: tierOf(id), e: enchOf(id) }); }
  shared = { ...C.DEFAULTS, server: 'europe', ...read(SHARED) };
  if (!M.SERVERS[shared.server]) shared.server = 'europe';
  own = { ...OWN_DEFAULTS, ...read(OWN) };
  if (own.cat === 'factioncape') own.cat = 'cape'; // city and artifact capes now sit with the other capes
  MK = M.loadMarket(shared.server);
  wire();
  render();
  fetchPrices(false);
}
function setStatus(text, kind) { const el = $('status'); el.textContent = text; el.className = 'status' + (kind ? ' ' + kind : ''); }

/* ---------- what's in view ---------- */
function universe() {
  const c = own.cat;
  if (c === 'raw') return raw;
  const list = c === 'refined' ? D.items.filter(i => i.rf)
    : c.startsWith('g:') ? (g => D.items.filter(i => g && g.cats.some(x => x.key === i.c)))(D.groups.find(x => x.key === c.slice(2)))
      : D.items.filter(i => i.c === c);
  return list.map(i => ({ id: i.id, t: i.t, e: i.e }));
}
const viewItems = () => universe().filter(x => own.tiers.includes(x.t) && own.enchants.includes(x.e));

async function fetchPrices(force) {
  if (!D) return;
  if (loading) loading.abort();
  const ctl = new AbortController();
  loading = ctl;
  const ids = viewItems().map(x => x.id), server = shared.server;
  $('refresh').disabled = true;
  try {
    const r = await M.update(server, MK, {
      priceIds: ids, histIds: ids, force, signal: ctl.signal,
      onProgress: (done, total) => {
        if (!total) return;
        $('progress').hidden = false; $('progressBar').style.width = (100 * done / total) + '%';
        setStatus(`Loading ${M.SERVERS[server].name} prices ${done}/${total}`, '');
      }
    });
    if (ctl.signal.aborted) return;
    M.saveMarket(server, MK);
    setStatus(`${M.SERVERS[server].name} · prices ${r.requests ? 'just updated' : 'saved'}`, r.requests ? 'ok' : '');
  } catch (e) {
    if (ctl.signal.aborted) return;
    setStatus(e.kind === 'network' ? 'Couldn’t reach the Albion Online Data Project. Showing saved prices.' : 'Price service error: ' + e.message, 'err');
  } finally {
    if (loading === ctl) { loading = null; $('progress').hidden = true; $('refresh').disabled = false; render(); }
  }
}
const fetchSoon = debounce(() => fetchPrices(false), 500);

/* ---------- controls ---------- */
const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
function wire() {
  $('server').innerHTML = Object.entries(M.SERVERS).map(([k, v]) => opt(k, v.name)).join('');
  $('char').innerHTML = P.charOptions();
  $('char').addEventListener('change', e => { P.onCharPick(e.target.value, shared); $('char').innerHTML = P.charOptions(); saveShared(); render(); });
  let cat = `<optgroup label="Resources">${opt('refined', 'Refined resources (bars, planks, cloth…)')}${opt('raw', 'Raw resources (ore, logs, fiber…)')}</optgroup>`;
  for (const g of D.groups) if (g.key !== 'refining') cat += `<optgroup label="${esc(g.name)}">${opt('g:' + g.key, 'All ' + g.name.toLowerCase())}${g.cats.map(c => opt(c.key, c.name)).join('')}</optgroup>`;
  $('cat').innerHTML = cat;
  $('tiers').innerHTML = [2, 3, 4, 5, 6, 7, 8].map(t => `<button type="button" class="chip" data-tier="${t}">T${t}</button>`).join('');
  $('enchants').innerHTML = [0, 1, 2, 3, 4].map(e => `<button type="button" class="chip" data-ench="${e}">.${e}</button>`).join('');
  $('mount').innerHTML = D.mounts.map(m => opt(m.id, `${nameOf(m.id)} · ${fmt(m.kg)} kg`)).join('') + opt('custom', 'Another weight');

  $('server').addEventListener('change', e => { shared.server = e.target.value; saveShared(); MK = M.loadMarket(shared.server); render(); fetchPrices(false); });
  $('refresh').addEventListener('click', () => fetchPrices(true));
  $('cat').addEventListener('change', e => { own.cat = e.target.value; saveOwn(); render(); fetchSoon(); });
  $('sort').addEventListener('change', e => { own.sort = e.target.value; saveOwn(); render(); });
  $('mount').addEventListener('change', e => {
    own.mount = e.target.value;
    const m = D.mounts.find(x => x.id === own.mount);
    if (m) own.kg = m.kg;
    saveOwn(); render();
  });
  const num = (id, key) => $(id).addEventListener('input', debounce(e => {
    own[key] = Math.max(0, +e.target.value || 0);
    if (key === 'kg') { const m = D.mounts.find(x => x.kg === own.kg); own.mount = m ? m.id : 'custom'; }
    saveOwn(); render();
  }, 300));
  num('kg', 'kg'); num('budget', 'budget'); num('days', 'days');
  $('noCaerleon').addEventListener('change', e => { shared.noCaerleon = e.target.checked; saveShared(); render(); });
  if ($('noBrecilien')) $('noBrecilien').addEventListener('change', e => { shared.noBrecilien = e.target.checked; saveShared(); render(); });
  if ($('noCaerleonBuy')) $('noCaerleonBuy').addEventListener('change', e => { shared.noCaerleonBuy = e.target.checked; saveShared(); render(); });
  $('premium').addEventListener('change', e => { shared.premium = e.target.checked; saveShared(); render(); });
  document.addEventListener('change', onMyPrice);
  document.addEventListener('click', e => {
    if (onPriceClick(e.target)) return;
    const sum = e.target.closest('details.trip > summary');
    if (sum) { const d = sum.parentElement; tripOpen.set(d.dataset.route, !d.open); return; } // the click opens or closes it next
    const seg = e.target.closest('.seg[data-key] button[data-v]');
    if (seg) { own[seg.parentElement.dataset.key] = seg.dataset.v; saveOwn(); render(); return; }
    const tier = e.target.closest('[data-tier]'), ench = e.target.closest('[data-ench]');
    if (tier || ench) {
      const key = tier ? 'tiers' : 'enchants', v = +(tier ? tier.dataset.tier : ench.dataset.ench), set = new Set(own[key]);
      if (e.shiftKey || e.ctrlKey || e.metaKey) { set.clear(); set.add(v); } else if (set.has(v)) { if (set.size > 1) set.delete(v); } else set.add(v);
      own[key] = [...set].sort((a, b) => a - b);
      saveOwn(); render(); fetchSoon();
    }
  });
}

function writeControls() {
  $('server').value = shared.server;
  $('cat').value = own.cat;
  if ($('cat').value !== own.cat) { own.cat = 'refined'; $('cat').value = 'refined'; }
  $('sort').value = own.sort;
  $('mount').value = D.mounts.some(m => m.id === own.mount) ? own.mount : 'custom';
  for (const k of ['kg', 'budget', 'days']) if (document.activeElement !== $(k)) $(k).value = k === 'budget' && !(own.budget > 0) ? '' : own[k];
  $('noCaerleon').checked = !!shared.noCaerleon; $('premium').checked = !!shared.premium;
  if ($('noBrecilien')) $('noBrecilien').checked = !!shared.noBrecilien;
  if ($('noCaerleonBuy')) $('noCaerleonBuy').checked = !!shared.noCaerleonBuy;
  document.querySelectorAll('.seg[data-key]').forEach(seg => seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(own[seg.dataset.key]) === b.dataset.v)));
  document.querySelectorAll('[data-tier]').forEach(b => b.setAttribute('aria-pressed', own.tiers.includes(+b.dataset.tier)));
  document.querySelectorAll('[data-ench]').forEach(b => b.setAttribute('aria-pressed', own.enchants.includes(+b.dataset.ench)));
}

/* ---------- results ---------- */
const LIMIT = { weight: 'your mount is full', budget: 'your silver runs out', sales: 'all that sells in time' };
const limitText = t => (t.limit === 'sales' && t.noHist ? 'no sales data there'
  : t.limit === 'supply' ? (t.noBuyHist ? `no sales data in ${t.buy.city}` : `all that sells in ${t.buy.city} in time`) : LIMIT[t.limit] || '');
const over = t => t.limit === 'budget' && t.units === 0; // one costs more than your silver
const TRIPS = 5;
const tripOpen = new Map(); // route -> open or closed, as you left it; the first trip starts open
const how = u => (u.how === 'order' ? 'buy order' : 'buy now'), sold = x => (x.basis === 'buyorder' ? 'sell now' : x.basis === 'listing' ? 'sell order' : 'sell');
const isOpen = (id, where) => !!open && open.id === id && open.where === where;
const itemCell = (id, where) => { const name = esc(nameOf(id)), o = isOpen(id, where);
  return `<b>${byId.has(id) ? `<a href="index.html#item=${encodeURIComponent(id)}">${name}</a>` : name}</b> <span class="tier">${tierOf(id)}.${enchOf(id)}</span>
    <small><button type="button" class="linkbtn" data-prices="${esc(id)}" data-where="${esc(where)}" aria-expanded="${o}">${o ? 'Hide prices' : 'Prices in every city'}</button></small>`; };
// " · your price" when the price is one you typed, " · you chose" when you clicked that city
const mark = (t, side) => `${t[side].mine ? ' · <b>your price</b>' : ''}${(pins[t.id] || {})[side] ? ' · you chose' : ''}`;
const buyCell = t => `${fmt(t.buy.how === 'order' ? t.buy.u / 1.025 : t.buy.u)}<small class="muted">${esc(t.buy.city)} · ${how(t.buy)}${mark(t, 'buy')}</small>`;
const sellCell = t => `${fmt(t.sell.p)}<small class="muted">${esc(t.sell.city)} · ${sold(t.sell)}${mark(t, 'sell')}${t.sell.listed ? ` · <span title="Listed at ${fmt(t.sell.listed)}, more than 1.5 times what ${t.sell.hiq ? 'Excellent and Masterpiece' : 'it'} sold for there over the last ${t.sell.aw ? '4 weeks' : '7 days'}, so this counts that average">listed ${fmt(t.sell.listed)}</span>` : ''}${t.sell.jump ? ` · <span title="Pays ${fmt(t.sell.p)} now, ${(t.sell.p / t.sell.jump.avg).toFixed(1)} times what it sold for there on average over the last ${t.sell.jump.aw ? '4 weeks' : '7 days'}: the price jumped lately and may fall back before you sell">jumped, avg ${fmt(t.sell.jump.avg)}</span>` : ''}</small>`;

// Everything on this page is for one trip: what the mount you chose carries, the silver you set
function oneTrip() {
  const m = D.mounts.find(x => x.id === own.mount && x.kg === own.kg), budget = +own.budget || 0;
  const load = m ? `${nameOf(m.id)} (${fmt(m.kg)} kg)` : own.kg > 0 ? `${fmt(own.kg)} kg` : 'no weight limit';
  return `One trip with ${load}, ${budget > 0 ? `${fmt(budget)} silver` : 'no silver limit'}`;
}
// Best trips: several items bought in one city and sold in another, filling your mount and silver
function renderTrips(trips, single, s) {
  const limited = own.kg > 0 || own.budget > 0 || own.days > 0;
  $('rSub').textContent = `${oneTrip()}${trips.length && single ? ` · the best single item makes ${fmtS(single.trip)}` : ''}`;
  if (!trips.length) {
    $('trips').innerHTML = `<p class="muted">${loading ? 'Loading prices…' : !limited ? 'Set a carry weight, your silver or the days to sell in to plan a trip.' : 'No trip between two cities makes money at these prices.'}</p>`;
    return;
  }
  const budget = +own.budget || 0;
  $('trips').innerHTML = trips.slice(0, TRIPS).map((r, i) => `<details class="trip" data-route="${esc(r.buy + '>' + r.sell)}"${(tripOpen.get(r.buy + '>' + r.sell) ?? i === 0) ? ' open' : ''}>
    <summary><span class="trip-route">${i + 1}. ${esc(r.buy)} → ${esc(r.sell)}</span>
      <span class="trip-sum">${r.picks.length} item${r.picks.length === 1 ? '' : 's'} · ${fmt(r.kg)}${own.kg > 0 ? ` of ${fmt(own.kg)}` : ''} kg · you spend ${fmt(r.spend)}${budget > 0 ? ` of ${fmt(budget)}` : ''}</span>
      <span class="trip-profit pos">${fmtS(r.profit)}</span></summary>
    <div class="scroll"><table class="trade"><thead><tr><th>Item</th><th>Buy</th><th>Sell</th><th>Profit each</th><th>Take</th><th>You spend</th><th>Profit</th></tr></thead><tbody>
    ${r.picks.map(p => { const where = 'trip:' + r.buy + '>' + r.sell;
      return `<tr><td>${itemCell(p.id, where)}</td><td>${buyCell(p)}</td><td>${sellCell(p)}</td>
      <td class="pos">${fmtS(p.profit)}<small class="muted">${pct(p.margin)}</small></td>
      <td>${fmt(p.n)}<small class="muted">${fmt(p.kg)} kg · ${limitText(p)}</small></td>
      <td>${fmt(p.spend)}</td><td class="pos"><b>${fmtS(p.gain)}</b></td></tr>${isOpen(p.id, where) ? panelRow(p.id, p, s, 7) : ''}`; }).join('')}
    </tbody></table></div></details>`).join('');
}

function render() {
  if (!D) return;
  writeControls();
  const s = { ...C.DEFAULTS, premium: shared.premium, maxAge: shared.maxAge ?? C.DEFAULTS.maxAge, buyMode: own.buyMode, sellBasis: own.sellBasis, priceCheck: shared.priceCheck !== false };
  const typed = pruneMine(s);
  const opts = { skip: shared.noBrecilien ? C.BRECILIEN : [], skipBuy: shared.noCaerleonBuy ? C.CAERLEON : [], skipSell: shared.noCaerleon ? C.CAERLEON : [], kg: own.kg, budget: own.budget, days: own.days,
    mine: own.mine, pin: pins };
  const view = viewItems();
  if (open && !view.some(x => x.id === open.id)) open = null;
  const key = { trip: t => t.trip, profit: t => t.profit, margin: t => t.margin }[own.sort] || (t => t.trip);
  const budget = +own.budget || 0;
  // what you can't afford even one of goes to the end
  const list = view.map(x => C.bestTrade(x.id, s, MK, D, opts)).filter(Boolean).sort((a, b) => over(a) - over(b) || key(b) - key(a));
  $('tSub').textContent = `${fmt(list.filter(t => t.profit > 0).length)} of ${fmt(view.length)} items make money · ${oneTrip()}`;
  const trips = C.bestTrips(view.map(x => x.id), s, MK, D, opts);
  // prices opened in a trip that no longer has the item move to its row in Best trades
  let moved = false;
  if (open && open.where !== 'list' && !trips.slice(0, TRIPS).some(r => 'trip:' + r.buy + '>' + r.sell === open.where && r.picks.some(p => p.id === open.id))) { open = { ...open, where: 'list' }; moved = true; }
  renderTrips(trips, list.filter(t => t.units > 0 && t.profit > 0).reduce((a, t) => (!a || t.trip > a.trip ? t : a), null), s);
  renderMineNote(typed);
  const shown = list.slice(0, SHOW);
  if (open && open.where === 'list' && !shown.some(t => t.id === open.id)) shown.push(list.find(t => t.id === open.id) || { id: open.id, none: true });
  $('trades').innerHTML = `<thead><tr><th>Item</th><th>Buy in</th><th>Sell in</th><th>Profit each</th><th title="Where you sell, and under it where you buy: how many sold a day there, every quality, over the last 7 days">Sold / day</th><th>Per trip</th><th>You spend</th><th>Trip profit</th></tr></thead><tbody>` +
    (shown.length ? shown.map(t => {
      if (t.none) return `<tr><td>${itemCell(t.id, 'list')}</td><td colspan="7" class="muted" style="text-align:left">No trade between two cities with the prices and cities you chose.</td></tr>${panelRow(t.id, null, s, 8)}`;
      const spend = t.units * t.buy.u, no = over(t);
      return `<tr>
        <td>${itemCell(t.id, 'list')}</td>
        <td>${buyCell(t)}</td>
        <td>${sellCell(t)}</td>
        <td class="${t.profit > 0 ? 'pos' : 'neg'}">${fmtS(t.profit)}<small class="muted">${pct(t.margin)}</small></td>
        <td>${t.noHist ? '<span class="muted">no data</span>' : fmt1(t.perDay)}<small class="muted">${esc(t.buy.city)}: ${t.noBuyHist ? 'no data' : fmt1(t.buyPerDay)}</small></td>
        <td>${fmt(t.units)}<small class="muted">${no ? `<span class="neg">one costs ${fmt(t.buy.u)}, more than your ${fmt(budget)} silver</span>` : `${fmt(t.kg)} kg · ${limitText(t)}`}</small></td>
        <td>${!t.units ? '—' : fmt(spend)}${budget > 0 && t.units ? `<small class="muted">${Math.round(100 * spend / budget)}% of your silver</small>` : ''}</td>
        <td class="${!t.units ? 'muted' : t.trip > 0 ? 'pos' : 'neg'}"><b>${!t.units ? '—' : fmtS(t.trip)}</b></td></tr>${isOpen(t.id, 'list') ? panelRow(t.id, t, s, 8) : ''}`;
    }).join('') : `<tr><td colspan="8" class="muted" style="text-align:left">${loading ? 'Loading prices…' : 'No trade between two cities makes money at these prices. Try other tiers, or Refresh.'}</td></tr>`) + '</tbody>';
  if (moved) { const el = document.querySelector('tr.tp-row'); if (el) el.scrollIntoView({ block: 'nearest' }); }
}

/* ---------- prices you choose or type ---------- */
// The market's prices come from players' data clients and can be old or wrong. For any item you can open its prices in
// every city: click one to buy or sell there (pins, until you leave the page), or type the price you see in the game
// (own.mine, saved: { id: { buy: { city: [price, when typed] }, sell: { … } } }), which replaces the market's in that city
// for as long as your price age limit lets a market price count.
const pins = Object.create(null);
let open = null; // the item whose prices are open, and where: { id, where: 'list' or 'trip:<buy>><sell>' }
const SIDES = ['buy', 'sell'];
const known = id => byId.has(id) || rawIds.has(id);
const cityOk = (side, c) => (side === 'buy' ? C.MARKETS : C.SELL_MARKETS).includes(c);
function ago(t) {
  if (!t) return '';
  const m = Math.max(0, (Date.now() - t) / 60e3);
  if (m < 1) return 'just now';
  if (m < 60) return Math.round(m) + 'm ago';
  if (m < 48 * 60) return Math.round(m / 60) + 'h ago';
  return Math.round(m / 1440) + 'd ago';
}

// Keeps the prices you typed that still count, and nothing else that may be stored; returns how many there are
function pruneMine(s) {
  const out = {};
  let n = 0, dropped = false;
  const all = own.mine && typeof own.mine === 'object' ? own.mine : {};
  for (const id of Object.keys(all)) {
    const v = all[id];
    if (!known(id) || !v || typeof v !== 'object') { dropped = true; continue; }
    for (const side of SIDES) {
      const by = v[side] && typeof v[side] === 'object' ? v[side] : {};
      for (const c of Object.keys(by)) {
        if (cityOk(side, c) && C.myPrice(by[c], s)) { ((out[id] ||= {})[side] ||= {})[c] = [+by[c][0], +by[c][1]]; n++; } else dropped = true;
      }
    }
  }
  own.mine = out;
  if (dropped) saveOwn();
  return n;
}

function renderMineNote(typed) {
  const chose = Object.keys(pins).length, el = $('mineNote');
  el.hidden = !typed && !chose;
  if (el.hidden) { el.innerHTML = ''; return; }
  const parts = [typed ? `You typed ${fmt(typed)} price${typed === 1 ? '' : 's'}: they replace the market's in their city.` : '',
    chose ? `You chose cities for ${fmt(chose)} item${chose === 1 ? '' : 's'}.` : ''].filter(Boolean);
  el.innerHTML = parts.map(x => `<span>${esc(x)}</span>`).join(' ') +
    (typed ? ' <button type="button" class="linkbtn" data-tclearall>Clear your prices</button>' : '') +
    (chose ? ' <button type="button" class="linkbtn" data-tunpinall>Back to the best trades</button>' : '');
}

// Every city's prices for one item, as on the crafting page: green is the best in each row; click one to use it, or type your own
function panelRow(id, t, s, cols) {
  const pin = pins[id] || {}, mine = own.mine[id] || {}, hist = (MK.hist || {})[id] || {};
  const off = (side, c) => ((side === 'sell' ? shared.noCaerleon : shared.noCaerleonBuy) && C.CAERLEON.includes(c)) || (shared.noBrecilien && C.BRECILIEN.includes(c));
  const chosen = { buy: t ? t.buy.city : pin.buy, sell: t ? t.sell.city : pin.sell };
  const usedBuy = own.buyMode === 'order' ? 'buyorder' : 'listing', usedSell = own.sellBasis;
  const offNote = (side, c) => (C.BRECILIEN.includes(c) ? ' (you avoid Brecilien; click to use it anyway)' : side === 'sell' ? ' (you skip Caerleon when selling; click to sell here anyway)' : ' (you skip Caerleon when buying; click to buy here anyway)');
  const row = (side, kind, label, help, click = true) => {
    const used = click && kind === (side === 'buy' ? usedBuy : usedSell);
    const vals = C.SELL_MARKETS.map(c => ({ c, x: cityOk(side, c) ? C.marketPrice(MK, id, c, kind, s) : null }));
    const have = vals.filter(v => v.x && !off(side, v.c)).map(v => v.x.p);
    const best = have.length ? (side === 'sell' ? Math.max(...have) : Math.min(...have)) : 0;
    return `<span class="rl${used ? ' used' : ''}" title="${esc(help)}">${label}${used ? ' ✓' : ''}</span>` + vals.map(v => {
      if (!v.x) return '<span class="pcb empty" aria-hidden="true">—</span>';
      const cl = `${v.x.p === best && !off(side, v.c) ? ' best' : ''}${off(side, v.c) ? ' off' : ''}`, when = v.x.at ? ', ' + ago(v.x.at) : '';
      return click
        ? `<button type="button" class="pcb${cl}" data-tpick="${side}" data-id="${esc(id)}" data-city="${esc(v.c)}" data-mode="${kind}" aria-pressed="${used && v.c === chosen[side]}" title="${esc(v.c + when + (off(side, v.c) ? offNote(side, v.c) : ''))}" aria-label="${label} in ${esc(v.c)}: ${fmt(v.x.p)}">${fmt(v.x.p)}</button>`
        : `<span class="pcb vol${cl}" title="${esc(v.c)}">${fmt(v.x.p)}</span>`;
    }).join('');
  };
  const myRow = side => `<span class="rl" title="The price you see in the game, where the market's is wrong">Your price</span>` + C.SELL_MARKETS.map(c => {
    if (!cityOk(side, c)) return '<span class="pcb empty" aria-hidden="true">—</span>';
    const x = (mine[side] || {})[c];
    return `<input type="number" min="0" step="1" inputmode="numeric" class="myp${x ? ' set' : ''}" data-my="${side}" data-id="${esc(id)}" data-city="${esc(c)}" value="${x ? x[0] : ''}" aria-label="Your ${side} price in ${esc(c)}"${x ? ` title="You typed it, ${ago(x[1])}"` : ''}>`;
  }).join('');
  const top = Math.max(0, ...C.SELL_MARKETS.map(c => (hist[c] ? hist[c].n : 0)));
  const vol = `<span class="nm"></span><span class="rl" title="How many sold a day there, every quality, over the last 7 days (4 weeks if none sold in 7)">Sold / day</span>` + C.SELL_MARKETS.map(c => {
    const h = hist[c];
    return h ? `<span class="pcb vol${h.n === top && top > 0 ? ' best' : ''}" title="${esc(c)}: ${fmt1(h.n)} sold a day${h.w ? ' over the last 4 weeks' : ''}">${fmt1(h.n)}</span>` : '<span class="pcb vol empty" aria-hidden="true">—</span>';
  }).join('');
  const where = (side, c) => (pin[side] ? `in ${pin[side]}, you chose` : c ? `best: ${c}` : '');
  const typedN = Object.keys(mine.buy || {}).length + Object.keys(mine.sell || {}).length, hrs = +s.maxAge;
  const grid = `<span class="h"></span><span class="h">Price</span>${C.SELL_MARKETS.map(c => `<span class="h">${esc(c)}</span>`).join('')}` +
    `<div class="nm" style="grid-row:span 3"><b>Buy</b><small>${esc(where('buy', t && t.buy.city))}</small></div>` +
    row('buy', 'listing', 'Buy now', 'Cheapest seller: you get it instantly') + row('buy', 'buyorder', 'Buy order', 'Highest buy order: post yours at this price and wait') + myRow('buy') +
    '<span class="sep"></span>' +
    `<div class="nm" style="grid-row:span 4"><b>Sell</b><small>${esc(where('sell', t && t.sell.city))}</small></div>` +
    row('sell', 'listing', 'Sell order', 'List at the cheapest current price and wait for a buyer') + row('sell', 'buyorder', 'Sell now', 'Sell instantly to the highest buy order') +
    row('sell', 'average', 'Sold for', 'Average price it actually sold for over the last 7 days (4 weeks if none sold in 7)', false) + myRow('sell') +
    '<span class="sep thin"></span>' + vol;
  return `<tr class="tp-row"><td colspan="${cols}"><div class="tprices">
    <div class="tp-head"><p class="note">Green is the best price in each row. Click a price to buy or sell there. Wrong price? Type the one you see in the game: it replaces the market's in that city${hrs > 0 ? ` for ${fmt(hrs)} hours (your price age limit)` : ''}.</p>
      <span class="ctl">${pin.buy || pin.sell ? `<button type="button" class="btn quiet" data-tunpin="${esc(id)}">Back to the best trade</button>` : ''}${typedN ? `<button type="button" class="btn quiet" data-tclear="${esc(id)}">Clear your prices for this item</button>` : ''}</span></div>
    <div class="scroll"><div class="mkt">${grid}</div></div></div></td></tr>`;
}

// Clicking a price buys or sells there, in that way (Buy now or Buy order, Sell order or Sell now, for the whole page);
// clicking the one you chose again goes back to the best city
function pickCity(side, id, city, mode) {
  if (!SIDES.includes(side) || !known(id) || !cityOk(side, city)) return;
  const key = side === 'buy' ? 'buyMode' : 'sellBasis';
  const v = side === 'buy' ? (mode === 'buyorder' ? 'order' : 'instant') : (mode === 'buyorder' ? 'buyorder' : 'listing');
  const p = { ...(pins[id] || {}) }, same = own[key] === v;
  if (p[side] === city && same) delete p[side]; else p[side] = city;
  const other = side === 'buy' ? 'sell' : 'buy';
  if (p[other] === city) delete p[other]; // buying and selling in one city is no trade
  if (p.buy || p.sell) pins[id] = p; else delete pins[id];
  if (!same) { own[key] = v; saveOwn(); }
  render();
}

function onPriceClick(t) {
  const pb = t.closest('[data-prices]');
  if (pb) { const id = pb.dataset.prices, where = pb.dataset.where; open = isOpen(id, where) ? null : { id, where }; render(); return true; }
  const tp = t.closest('[data-tpick]');
  if (tp) { pickCity(tp.dataset.tpick, tp.dataset.id, tp.dataset.city, tp.dataset.mode); return true; }
  const up = t.closest('[data-tunpin]');
  if (up) { delete pins[up.dataset.tunpin]; render(); return true; }
  const cl = t.closest('[data-tclear]');
  if (cl) { if (known(cl.dataset.tclear)) { delete own.mine[cl.dataset.tclear]; saveOwn(); } render(); return true; }
  if (t.closest('[data-tclearall]')) { own.mine = {}; saveOwn(); render(); return true; }
  if (t.closest('[data-tunpinall]')) { for (const k of Object.keys(pins)) delete pins[k]; render(); return true; }
  return false;
}

// A price typed (or cleared) when you leave the box or press Enter; the page redraws after the focus has moved on, and keeps it there
function onMyPrice(e) {
  const inp = e.target.closest && e.target.closest('input[data-my]');
  if (!inp) return;
  const { my: side, id, city } = inp.dataset;
  if (!SIDES.includes(side) || !known(id) || !cityOk(side, city)) return;
  const v = Math.round(+inp.value);
  const m = { ...(own.mine[id] || {}) };
  m[side] = { ...(m[side] || {}) };
  if (v > 0) m[side][city] = [v, Date.now()]; else delete m[side][city];
  own.mine[id] = m;
  saveOwn();
  setTimeout(() => {
    const a = document.activeElement, k = a && a.dataset && a.dataset.my ? [a.dataset.my, a.dataset.id, a.dataset.city] : null;
    render();
    if (k) { const el = [...document.querySelectorAll('input[data-my]')].find(x => x.dataset.my === k[0] && x.dataset.id === k[1] && x.dataset.city === k[2]); if (el) el.focus(); }
  }, 0);
}

boot();
