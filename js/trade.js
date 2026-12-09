// Trade page: buy in one city, carry it, sell in another. Ranks items by profit per trip with the
// mount, silver and sales you have.
import * as C from './calc.js?v=21';
import * as M from './market.js?v=4'; // ?v: picks up the sales history with better qualities' prices
import * as P from './profile.js';
import * as I from './i18n.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ok = n => n != null && Number.isFinite(n);
const fmt = n => (ok(n) ? Math.round(n).toLocaleString('en-US') : '—');
const fmtS = n => (ok(n) ? (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('en-US') : '—');
const fmt1 = n => (ok(n) ? (Math.abs(n) >= 100 ? fmt(n) : n.toFixed(1)) : '—');
const pct = x => (ok(x) ? (x * 100).toFixed(1) + '%' : '—');
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

const SHARED = 'aoc.settings.v1', OWN = 'aoc.trade.v1', SHOW = 100;
const OWN_DEFAULTS = { cat: 'refined', tiers: [4, 5, 6], enchants: [0, 1], buyMode: 'instant', sellBasis: 'listing', mount: 'T8_MOUNT_OX', kg: 3200, budget: 5000000, days: 3, sort: 'trip' };
let D = null, shared = null, own = null, MK = null, loading = null;
const byId = new Map(), raw = [];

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
  for (const it of D.items) if (it.rf) for (const [id] of it.r) if (!byId.has(id) && !seen.has(id)) { seen.add(id); raw.push({ id, t: tierOf(id), e: enchOf(id) }); }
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
  document.addEventListener('click', e => {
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
const itemCell = id => { const name = esc(nameOf(id)); return `<b>${byId.has(id) ? `<a href="index.html#item=${encodeURIComponent(id)}">${name}</a>` : name}</b> <span class="tier">${tierOf(id)}.${enchOf(id)}</span>`; };
const buyCell = t => `${fmt(t.buy.how === 'order' ? t.buy.u / 1.025 : t.buy.u)}<small class="muted">${esc(t.buy.city)} · ${how(t.buy)}</small>`;
const sellCell = t => `${fmt(t.sell.p)}<small class="muted">${esc(t.sell.city)} · ${sold(t.sell)}${t.sell.listed ? ` · <span title="Listed at ${fmt(t.sell.listed)}, more than 1.5 times what ${t.sell.hiq ? 'Excellent and Masterpiece' : 'it'} sold for there over the last ${t.sell.aw ? '4 weeks' : '7 days'}, so this counts that average">listed ${fmt(t.sell.listed)}</span>` : ''}${t.sell.jump ? ` · <span title="Pays ${fmt(t.sell.p)} now, ${(t.sell.p / t.sell.jump.avg).toFixed(1)} times what it sold for there on average over the last ${t.sell.jump.aw ? '4 weeks' : '7 days'}: the price jumped lately and may fall back before you sell">jumped, avg ${fmt(t.sell.jump.avg)}</span>` : ''}</small>`;

// Best trips: several items bought in one city and sold in another, filling your mount and silver
function renderTrips(trips, single) {
  const limited = own.kg > 0 || own.budget > 0 || own.days > 0;
  $('rSub').textContent = trips.length && single ? `The best single item makes ${fmtS(single.trip)} a trip` : '';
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
    ${r.picks.map(p => `<tr><td>${itemCell(p.id)}</td><td>${buyCell(p)}</td><td>${sellCell(p)}</td>
      <td class="pos">${fmtS(p.profit)}<small class="muted">${pct(p.margin)}</small></td>
      <td>${fmt(p.n)}<small class="muted">${fmt(p.kg)} kg · ${limitText(p)}</small></td>
      <td>${fmt(p.spend)}</td><td class="pos"><b>${fmtS(p.gain)}</b></td></tr>`).join('')}
    </tbody></table></div></details>`).join('');
}

function render() {
  if (!D) return;
  writeControls();
  const s = { ...C.DEFAULTS, premium: shared.premium, maxAge: shared.maxAge ?? C.DEFAULTS.maxAge, buyMode: own.buyMode, sellBasis: own.sellBasis, priceCheck: shared.priceCheck !== false };
  const opts = { skip: shared.noBrecilien ? C.BRECILIEN : [], skipBuy: shared.noCaerleonBuy ? C.CAERLEON : [], skipSell: shared.noCaerleon ? C.CAERLEON : [], kg: own.kg, budget: own.budget, days: own.days };
  const view = viewItems();
  const key = { trip: t => t.trip, profit: t => t.profit, margin: t => t.margin }[own.sort] || (t => t.trip);
  const budget = +own.budget || 0;
  // what you can't afford even one of goes to the end
  const list = view.map(x => C.bestTrade(x.id, s, MK, D, opts)).filter(Boolean).sort((a, b) => over(a) - over(b) || key(b) - key(a));
  $('tSub').textContent = `${fmt(list.length)} of ${fmt(view.length)} items make money · ${fmt(own.kg)} kg, ${budget > 0 ? `${fmt(budget)} silver` : 'no silver limit'}`;
  renderTrips(C.bestTrips(view.map(x => x.id), s, MK, D, opts), list.filter(t => t.units > 0).reduce((a, t) => (!a || t.trip > a.trip ? t : a), null));
  $('trades').innerHTML = `<thead><tr><th>Item</th><th>Buy in</th><th>Sell in</th><th>Profit each</th><th title="Where you sell, and under it where you buy: how many sold a day there, every quality, over the last 7 days">Sold / day</th><th>Per trip</th><th>You spend</th><th>Trip profit</th></tr></thead><tbody>` +
    (list.length ? list.slice(0, SHOW).map(t => {
      const spend = t.units * t.buy.u, no = over(t);
      return `<tr>
        <td>${itemCell(t.id)}</td>
        <td>${buyCell(t)}</td>
        <td>${sellCell(t)}</td>
        <td class="pos">${fmtS(t.profit)}<small class="muted">${pct(t.margin)}</small></td>
        <td>${t.noHist ? '<span class="muted">no data</span>' : fmt1(t.perDay)}<small class="muted">${esc(t.buy.city)}: ${t.noBuyHist ? 'no data' : fmt1(t.buyPerDay)}</small></td>
        <td>${fmt(t.units)}<small class="muted">${no ? `<span class="neg">one costs ${fmt(t.buy.u)}, more than your ${fmt(budget)} silver</span>` : `${fmt(t.kg)} kg · ${limitText(t)}`}</small></td>
        <td>${!t.units ? '—' : fmt(spend)}${budget > 0 && t.units ? `<small class="muted">${Math.round(100 * spend / budget)}% of your silver</small>` : ''}</td>
        <td class="${!t.units ? 'muted' : 'pos'}"><b>${!t.units ? '—' : fmtS(t.trip)}</b></td></tr>`;
    }).join('') : `<tr><td colspan="8" class="muted" style="text-align:left">${loading ? 'Loading prices…' : 'No trade between two cities makes money at these prices. Try other tiers, or Refresh.'}</td></tr>`) + '</tbody>';
}

boot();
