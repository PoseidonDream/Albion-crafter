// Laborers page: for each journal tier, what a laborer brings back for a full journal against
// selling the full journal, and against buying a full one off the market, with live prices.
import * as C from './calc.js?v=24'; // ?v: noSales takes the sale
import * as M from './market.js?v=4'; // ?v: picks up the sales history with better qualities' prices
import * as P from './profile.js';
import * as I from './i18n.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ok = n => n != null && Number.isFinite(n);
const fmt = n => (ok(n) ? Math.round(n).toLocaleString('en-US') : '—');
const fmtS = n => (ok(n) ? (Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('en-US') : '—');
const fmt1 = n => (ok(n) ? (Math.abs(n) >= 100 ? fmt(n) : n.toFixed(1)) : '—');
const cls = n => (!ok(n) ? 'muted' : n > 0 ? 'pos' : n < 0 ? 'neg' : '');
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

const SHARED = 'aoc.settings.v1', OWN = 'aoc.laborers.v1';
const OWN_DEFAULTS = { type: 'WARRIOR', city: 'best', sellBasis: 'listing', happy: 150, budget: 1000000 };
const TIER_WORD = /^(Novice|Journeyman|Adept|Expert|Master|Grandmaster|Elder|Acemi|Kalfa|Ehil|Uzman|Büyük Usta|Usta|Yüce)('s)? /;
const PLAIN = n => n.replace(/\s*\((Empty|Full|Boş|Dolu)\)$/, ''); // name without "(Empty)" / "(Full)" 
let D = null, shared = null, own = null, MK = null, loading = null;
const types = new Map(); // type key -> [journal ids by tier]

function saveShared() {
  const all = read(SHARED);
  for (const k of ['server', 'premium', 'noCaerleon', 'noCaerleonBuy', 'noBrecilien']) all[k] = shared[k];
  write(SHARED, all); P.syncActive({ ...all }); P.flashSaved(true);
}
const saveOwn = debounce(() => { write(OWN, own); P.flashSaved(true); }, 250);
const nameOf = id => D.names[id.replace(/@\d$/, '')] || id;
const typeName = key => {
  const ids = types.get(key) || [];
  const n = PLAIN(nameOf(ids[ids.length - 1] + '_EMPTY')).replace(TIER_WORD, '');
  return n.replace(/'s Journal$/, '').replace(/ Journal$/, '').replace(/ Günlüğü$/, '');
};

async function boot() {
  try {
    const res = await fetch('data/items.json');
    if (!res.ok) throw new Error();
    D = await res.json();
  } catch { setStatus('Couldn’t load data/items.json. Serve the folder over http.', 'err'); return; }
  await I.localizeData(D);
  for (const id of Object.keys(D.journals || {}).sort((a, b) => D.journals[a].t - D.journals[b].t)) {
    const key = id.replace(/^T\d_JOURNAL_/, '');
    if (!types.has(key)) types.set(key, []);
    types.get(key).push(id);
  }
  shared = { ...C.DEFAULTS, server: 'europe', ...read(SHARED) };
  if (!M.SERVERS[shared.server]) shared.server = 'europe';
  own = { ...OWN_DEFAULTS, ...read(OWN) };
  if (!types.has(own.type)) own.type = types.keys().next().value;
  MK = M.loadMarket(shared.server);
  wire(); render(); fetchPrices(false);
}
function setStatus(text, kind) { const el = $('status'); el.textContent = text; el.className = 'status' + (kind ? ' ' + kind : ''); }

function idsFor(key) {
  const ids = new Set();
  for (const id of types.get(key) || []) {
    ids.add(id + '_EMPTY'); ids.add(id + '_FULL');
    for (const [lid] of D.journals[id].loot) if (lid !== 'SILVER') ids.add(lid);
  }
  return [...ids];
}
async function fetchPrices(force) {
  if (loading) loading.abort();
  const ctl = new AbortController();
  loading = ctl;
  const ids = idsFor(own.type), server = shared.server;
  $('refresh').disabled = true;
  try {
    const r = await M.update(server, MK, {
      priceIds: ids, histIds: ids, force, signal: ctl.signal, // history: listings far above recent sales count those sales
      onProgress: (done, total) => { if (total) { $('progress').hidden = false; $('progressBar').style.width = (100 * done / total) + '%'; } }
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

// a sale price the price check replaced, or a buy order that jumped lately (as on the trade page)
const checks = x => (x.listed ? ` · <span title="Listed at ${fmt(x.listed)}, more than 1.5 times what ${x.hiq ? 'Excellent and Masterpiece' : 'it'} sold for there over the last ${x.aw ? '4 weeks' : '7 days'}, so this counts that average">listed ${fmt(x.listed)}</span>` : '')
  + (x.jump ? ` · <span title="Pays ${fmt(x.p)} now, ${(x.p / x.jump.avg).toFixed(1)} times what it sold for there on average over the last ${x.jump.aw ? '4 weeks' : '7 days'}: the price jumped lately and may fall back before you sell">jumped, avg ${fmt(x.jump.avg)}</span>` : '');
const UNSOLD = '<span class="neg" title="Most of this is loot that hasn’t sold where it sells in the last 4 weeks: only a listing says it’s worth this much, and it may not sell at that price">no sales in 4 weeks</span>';
const UNSOLD_FULL = '<span class="neg" title="No full journal sold here in the last 4 weeks: only a listing says it’s worth this much, and it may not sell at that price">no sales in 4 weeks</span>';
const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
function wire() {
  $('server').innerHTML = Object.entries(M.SERVERS).map(([k, v]) => opt(k, v.name)).join('');
  $('char').innerHTML = P.charOptions();
  $('char').addEventListener('change', e => { P.onCharPick(e.target.value, shared); $('char').innerHTML = P.charOptions(); saveShared(); render(); });
  $('city').innerHTML = opt('best', 'Best city for each') + C.MARKETS.map(c => opt(c, c)).join('');
  $('server').addEventListener('change', e => { shared.server = e.target.value; saveShared(); MK = M.loadMarket(shared.server); render(); fetchPrices(false); });
  $('refresh').addEventListener('click', () => fetchPrices(true));
  $('city').addEventListener('change', e => { own.city = e.target.value; saveOwn(); render(); });
  $('happy').addEventListener('input', debounce(e => { own.happy = Math.min(150, Math.max(50, +e.target.value || 150)); saveOwn(); render(); }, 300));
  if ($('budget')) $('budget').addEventListener('input', debounce(e => { own.budget = Math.max(0, +e.target.value || 0); saveOwn(); render(); }, 300)); // missing in an older cached copy of the page
  $('noCaerleon').addEventListener('change', e => { shared.noCaerleon = e.target.checked; saveShared(); render(); });
  if ($('noBrecilien')) $('noBrecilien').addEventListener('change', e => { shared.noBrecilien = e.target.checked; saveShared(); render(); });
  if ($('noCaerleonBuy')) $('noCaerleonBuy').addEventListener('change', e => { shared.noCaerleonBuy = e.target.checked; saveShared(); render(); });
  $('premium').addEventListener('change', e => { shared.premium = e.target.checked; saveShared(); render(); });
  document.addEventListener('click', e => {
    const seg = e.target.closest('.seg[data-key] button[data-v]');
    if (seg) { own[seg.parentElement.dataset.key] = seg.dataset.v; saveOwn(); render(); return; }
    const tab = e.target.closest('[data-type]');
    if (tab) { own.type = tab.dataset.type; saveOwn(); render(); fetchPrices(false); }
  });
}

function render() {
  if (!D) return;
  $('server').value = shared.server; $('city').value = own.city;
  if (document.activeElement !== $('happy')) $('happy').value = own.happy;
  if ($('budget') && document.activeElement !== $('budget')) $('budget').value = +own.budget > 0 ? own.budget : '';
  $('noCaerleon').checked = !!shared.noCaerleon; $('premium').checked = !!shared.premium;
  if ($('noBrecilien')) $('noBrecilien').checked = !!shared.noBrecilien;
  if ($('noCaerleonBuy')) $('noCaerleonBuy').checked = !!shared.noCaerleonBuy;
  document.querySelectorAll('.seg[data-key]').forEach(seg => seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(own[seg.dataset.key]) === b.dataset.v)));
  $('types').innerHTML = [...types.keys()].map(k => `<button type="button" class="tab" role="tab" data-type="${esc(k)}" aria-selected="${k === own.type}"><b>${esc(typeName(k))}</b><small>T${D.journals[types.get(k)[0]].t}–T${D.journals[types.get(k)[types.get(k).length - 1]].t}</small></button>`).join('');

  const s = { ...C.DEFAULTS, premium: shared.premium, maxAge: shared.maxAge ?? C.DEFAULTS.maxAge, sellBasis: own.sellBasis, buyMode: 'instant', skipSell: shared.noCaerleon ? C.CAERLEON : [], skipBuy: shared.noCaerleonBuy ? C.CAERLEON : [], avoid: shared.noBrecilien ? C.BRECILIEN : [], priceCheck: shared.priceCheck !== false };
  const city = own.city, buyCity = city === 'best' ? 'cheapest' : city, happy = own.happy / 100;
  $('l-h').textContent = `${typeName(own.type)}: full journals`;
  const budget = $('budget') ? +own.budget || 0 : 0;
  $('lSub').textContent = `${own.happy}% happiness · ${city === 'best' ? 'best city for each' : city}${budget > 0 ? ` · ${fmt(budget)} silver` : ''}`;
  const rows = (types.get(own.type) || []).map(id => {
    const j = D.journals[id];
    const lab = C.laborerValue(j, s, MK, city, happy);
    const empty = C.resourceUnit(MK, id + '_EMPTY', buyCity, s);
    const full = C.salePrice(MK, id + '_FULL', city, s);
    const fullBuy = C.resourceUnit(MK, id + '_FULL', buyCity, s); // a full journal off the market, for your laborer
    const priced = ok(lab.value) && lab.covered > 0.5, gain = priced && fullBuy ? lab.value - fullBuy.u : null;
    const shaky = priced && lab.unsold > 0.5; // mostly loot that hasn't sold lately: only listings say it's worth this
    const fullShaky = C.noSales(MK, id + '_FULL', full);
    const best = ok(lab.value) && lab.covered > 0.5 ? (full && full.net > lab.value ? 'sell' : 'laborer') : full ? 'sell' : null;
    const top = j.loot.filter(x => x[0] !== 'SILVER').slice().sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([lid, c]) => `${esc(nameOf(lid))} ${c >= 0.01 ? Math.round(c * 100) + '%' : '<1%'}`).join(', ');
    const silver = j.loot.find(x => x[0] === 'SILVER');
    const what = silver ? `${fmt(silver[2])} silver each` : top;
    const keep = Math.max(ok(lab.value) && lab.covered > 0.5 ? lab.value : -Infinity, full ? full.net : -Infinity);
    // as many empty journals as your silver buys, each making what it makes over its price
    const each = empty && Number.isFinite(keep) ? keep - empty.u : null, n = empty && budget > 0 ? Math.floor(budget / empty.u) : 0;
    // grey, not green, when what it's built on has no sales behind it
    const grey = (x, on = best === 'laborer' ? shaky : best === 'sell' && fullShaky) => (on && ok(x) ? 'muted' : cls(x));
    const forSilver = !(budget > 0) ? ''
      : !empty ? '<td class="muted">—<small class="muted">no empty journal price</small></td>'
      : !n ? `<td class="muted">—<small><span class="neg">one costs ${fmt(empty.u)}, more than your ${fmt(budget)} silver</span></small></td>`
      : `<td class="${grey(ok(each) ? n * each : null)}"><b>${ok(each) ? fmtS(n * each) : '—'}</b><small class="muted">${fmt(n)} journal${n === 1 ? '' : 's'} · you spend ${fmt(n * empty.u)}</small></td>`;
    return `<tr>
      <td><b>${esc(PLAIN(nameOf(id + '_FULL')))}</b><small class="muted">${fmt1(lab.items)} items: ${what}</small></td>
      <td>${empty ? (empty.est ? '≈' : '') + fmt(empty.u) : '—'}<small class="muted">${empty ? esc(empty.city) : ''}</small></td>
      <td>${full ? fmt(full.net) : '—'}<small class="muted">${full ? esc(full.city) + ', after tax' + checks(full) + (fullShaky ? ' · ' + UNSOLD_FULL : '') : ''}</small></td>
      <td class="${lab.covered > 0.5 ? '' : 'muted'}">${lab.covered > 0.5 ? fmt(lab.value) : '—'}<small class="muted">${lab.covered > 0.5 ? (shaky ? UNSOLD : lab.covered < 0.99 ? Math.round(lab.covered * 100) + '% of the loot has prices' : 'after tax') : 'loot has no prices'}</small></td>
      <td>${best ? `<b class="${best === 'laborer' && !shaky ? 'pos' : ''}">${best === 'laborer' ? 'Give to laborer' : 'Sell it'}</b>` : '—'}${best === 'laborer' && full ? `<small class="muted">${fmtS(lab.value - full.net)} more</small>` : best === 'sell' && lab.covered > 0.5 ? `<small class="muted">${fmtS(full.net - lab.value)} more</small>` : ''}</td>
      <td class="${grey(each)}">${ok(each) ? fmtS(each) : '—'}</td>
      <td class="${grey(gain, shaky)}">${ok(gain) ? `<b>${fmtS(gain)}</b>` : '—'}<small class="muted">${fullBuy ? `costs ${fullBuy.est ? '≈' : ''}${fmt(fullBuy.u)} in ${esc(fullBuy.city)}` : 'no full journal price'}</small></td>${forSilver}
    </tr>`;
  }).join('');
  if ($('silverNote')) $('silverNote').hidden = !(budget > 0);
  $('journals').innerHTML = `<thead><tr><th>Journal</th><th>Empty costs</th><th>Full sells for</th><th>Laborer brings back</th><th>Best</th><th>Over the empty journal</th><th>Buy full for a laborer</th>${budget > 0 ? '<th>For your silver</th>' : ''}</tr></thead><tbody>${rows}</tbody>`;
}

boot();
