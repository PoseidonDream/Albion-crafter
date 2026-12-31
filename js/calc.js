// Crafting math. Pure functions only, so they can be tested in Node (see tools/test-calc.mjs).
//
// Settings object `s` (all optional, see DEFAULTS):
//   craftCity  'auto' | a city name | 'custom'     where you craft
//   customBonus  production bonus in % when craftCity is 'custom' (hideout, island)
//   buyCity    'craft' | 'cheapest' | a market     where you buy resources
//   sellCity   'craft' | 'best' | a market         where you sell
//   sellBasis  'listing' | 'buyorder' | 'average'  which price you sell at
//   buyMode    'instant' | 'order'                 how you buy resources
//   premium, daily (0/10/20), stationFee (silver per 100 nutrition), maxAge (hours, 0 = any)
//   levels { line: { m: mastery, s: { spec: level } } }, fce { 'line|spec': efficiency }
//   overrides { marketId: price }                  prices you typed in yourself
//   journals   true to add laborer journal profit (crafting gear fills Blacksmith, Fletcher, Imbuer, Tinker journals)
//   buyPlan    { resourceId: city } to buy given resources in given cities (see routePlan)
//   skipSell   markets never picked as the best place to sell (e.g. CAERLEON: Caerleon and its Black Market); when it's
//              the craft city and you sell there, the best other city is used instead
//   skipBuy    markets you don't buy in: never the cheapest, on a route, in the one-city totals or for mounts; when it's
//              the craft city, materials come from the cheapest other city (a price you pick yourself still counts)
//   estimate   true: with no current price in a city, use its recent average sale price, then an older
//              price (past maxAge); those prices carry est: 'avg' | 'old'. Real prices still win.
//   avoid      markets never used at all: not to buy, sell or craft in, not on a route (e.g. BRECILIEN, in the mists)
//   fallbackSell  true: when the sell city has no sell order (nor recent sales to estimate from), sell now to a
//              buy order there (sale.now), else in the best city that has a price (sale.insteadOf = the sell city)
//   priceCheck true: a sell listing more than CHECK_X times what the item sold for there in the last 7 days (4 weeks
//              if none sold in 7; at least CHECK_MIN sold) counts at that average instead (sale.listed = the listing)
//   When picking the best city to sell in (sellCity 'best', or the fallback above), a city where the item sold
//   in the last 4 weeks beats one with no sales record; selling to a buy order (instant) always counts as selling.
// Market object `m`: { prices: { id: { city: { s, sd, b, bd } } }, hist: { id: { city: { avg, n } } } }
//   s = lowest sell listing, b = highest buy order, sd/bd = when seen (ms), avg/n = average sale price and sold per
//   day, every quality, over 7 days (over 28 when none sold in 7: w / aw = 28; see market.js parseHistory).

export const MARKETS = ['Caerleon', 'Bridgewatch', 'Fort Sterling', 'Lymhurst', 'Martlock', 'Thetford', 'Brecilien'];
export const SELL_MARKETS = [...MARKETS, 'Black Market'];
export const CAERLEON = ['Caerleon', 'Black Market']; // the Black Market is in Caerleon
export const BRECILIEN = ['Brecilien']; // reached only through the mists
const avoided = (s, c) => !!(s && s.avoid && s.avoid.includes(c));
const noBuy = (s, c) => !!(s && s.skipBuy && s.skipBuy.includes(c)) || avoided(s, c);
const noSell = (s, c) => !!(s && s.skipSell && s.skipSell.includes(c)) || avoided(s, c);
export const FOCUS_BONUS = 0.59;          // production bonus from using focus
export const SETUP_FEE = 0.025;           // placing a sell or buy order
export const NUTRITION_PER_VALUE = 0.1125; // station nutrition used per point of item value
export const FCE_MASTERY = 30, FCE_SPEC = 250;

export const DEFAULTS = {
  craftCity: 'auto', customBonus: 25, buyCity: 'craft', sellCity: 'craft', sellBasis: 'listing', buyMode: 'instant',
  premium: true, daily: 0, stationFee: 0, maxAge: 48, focus: 10000, levels: {}, fce: {}, overrides: {}, journals: true,
  priceCheck: true
};
export const CHECK_X = 1.5;  // a listing above this times the recent average sale price is checked
export const CHECK_MIN = 3;  // ... when at least this many sold in that time

export const returnRate = pb => (pb > -1 ? 1 - 1 / (1 + pb) : 0);
export const tax = s => (s.premium ? 0.04 : 0.08);
const lvl = v => Math.min(100, Math.max(0, Math.floor(+v || 0)));

/* ---------- cities and return rates ---------- */

// Bonus a city gives this item: refining uses the refining base, everything else the crafting base.
export function cityBonus(item, city, data) {
  const c = data.cities[city];
  if (!c) return 0;
  return (item.rf ? c.refine : c.craft) + (c.mods[item.cc] || 0);
}

// 'auto' picks the market city with the biggest bonus for the item. Ties go to a city you buy and sell in
// (not one in skipBuy or skipSell), then keep MARKETS order.
export function craftCityFor(item, s, data) {
  if (s.craftCity !== 'auto') return s.craftCity;
  let best = null, bestV = -1;
  const skipped = c => noBuy(s, c) || noSell(s, c);
  for (const c of MARKETS) {
    if (avoided(s, c)) continue;
    const v = cityBonus(item, c, data);
    if (v > bestV + 1e-9 || (v > bestV - 1e-9 && skipped(best) && !skipped(c))) { best = c; bestV = v; }
  }
  return best || 'Caerleon';
}

// With 'auto', an item whose bonus is the same in every city you'd craft in (city and artifact capes, furniture,
// mounts) has no bonus city to go to: these are the cities to try, so the page can craft it where it makes the most.
// Cities you don't buy or sell in are left out when any other is left. null when the item has a bonus city.
export function tieCities(item, s, data) {
  if (s.craftCity !== 'auto') return null;
  const open = MARKETS.filter(c => !avoided(s, c));
  if (open.length < 2) return null;
  const v = cityBonus(item, open[0], data);
  if (open.some(c => Math.abs(cityBonus(item, c, data) - v) > 1e-9)) return null;
  const both = open.filter(c => !noBuy(s, c) && !noSell(s, c));
  return both.length ? both : open;
}

export function productionBonus(item, city, s, data) {
  const base = city === 'custom' ? (+s.customBonus || 0) / 100 : cityBonus(item, city, data);
  return base + (+s.daily || 0) / 100;
}

export function rates(item, city, s, data) {
  const pb = productionBonus(item, city, s, data);
  return { pb, pbF: pb + FOCUS_BONUS, rN: returnRate(pb), rF: returnRate(pb + FOCUS_BONUS) };
}

/* ---------- focus ---------- */

// Focus cost efficiency: 30 per mastery level, 250 per level of the item's own specialization,
// plus the line's shared bonus for every specialization level you have in the line (own included).
export function fceFor(item, s, data) {
  const key = item.l + '|' + item.s;
  if (s.fce && s.fce[key] != null) return +s.fce[key];
  const lv = (s.levels || {})[item.l] || {};
  const specs = lv.s || {};
  const total = Object.values(specs).reduce((a, v) => a + lvl(v), 0);
  const mutual = (data.lines[item.l] || {}).mutual || 0;
  const line = data.lines[item.l] || {};
  if (line.noLevels) return 0;
  // Refining has no mastery level on the Destiny Board, only its T4 to T8 nodes
  const mastery = line.mastery === false ? 0 : FCE_MASTERY * lvl(lv.m);
  return mastery + (item.s ? FCE_SPEC * lvl(specs[item.s]) : 0) + mutual * total;
}

/* ---------- what your levels can craft ---------- */

// Mastery level a tier needs on the Destiny Board. The game files don't carry this table: these levels are from
// community guides (albionfreemarket.com, albioncodex.com, the Albion wiki). T2 and T3 need no mastery level.
export const TIER_LEVEL = { 4: 1, 5: 10, 6: 30, 7: 60, 8: 100 };
// One guide gives off-hands their own levels (20, 43, 64, 76 for T5 to T8); where the two disagree the lower one
// counts, so nothing you can craft is hidden.
export const TIER_LEVEL_OFFHAND = { 4: 1, 5: 10, 6: 30, 7: 60, 8: 76 };
const OFFHAND = new Set(['shieldtype', 'booktype', 'torchtype']);

// What an item needs: null when anyone can craft it (T2 and T3, furniture, and items the game unlocks for everyone:
// city and Avalonian capes, a few artifact items); { node: 'T6', prev: 'T5' } for refining, whose tiers are their own
// Destiny Board nodes (each unlocked by the one below at level 100; T4 needs only the T3 node, which isn't tracked);
// else { level } of the line's mastery.
export function craftNeed(item, data) {
  const line = data.lines[item.l] || {};
  if (item.u || line.noLevels || !(item.t >= 4)) return null;
  if (line.mastery === false) return item.t <= 4 ? null : { node: 'T' + item.t, prev: 'T' + (item.t - 1) };
  return { level: (OFFHAND.has(item.l) ? TIER_LEVEL_OFFHAND : TIER_LEVEL)[item.t] || 100 };
}

// Have you entered any levels? Until you have, everything counts as craftable.
export const hasLevels = s => Object.values((s && s.levels) || {}).some(lv => lvl(lv && lv.m) > 0 || Object.values((lv && lv.s) || {}).some(v => lvl(v) > 0));

// Whether your levels craft this item. A specialization level counts as at least that much mastery (you can't have
// one without the other), so a mastery left blank hides nothing you've levelled.
export function canCraft(item, s, data) {
  const need = craftNeed(item, data);
  if (!need) return true;
  const lv = ((s && s.levels) || {})[item.l] || {}, specs = lv.s || {};
  if (need.node) {
    for (let t = item.t; t <= 8; t++) if (lvl(specs['T' + t]) > 0) return true;
    return lvl(specs[need.prev]) >= 100;
  }
  return Math.max(lvl(lv.m), ...Object.values(specs).map(lvl)) >= need.level;
}

export function focusCost(item, s, data) {
  if (!item.f) return 0;
  return Math.max(1, Math.round(item.f * Math.pow(0.5, fceFor(item, s, data) / 10000)));
}

// Efficiency that turns the item's base focus into the cost you see in game.
export function fceFromGame(item, seenCost) {
  if (!item.f || !(seenCost > 0)) return null;
  return Math.max(0, Math.round(10000 * Math.log2(item.f / seenCost)));
}

/* ---------- prices ---------- */

function fresh(at, s, now) {
  if (!s.maxAge) return true;
  return at && now - at <= s.maxAge * 3600e3;
}

// One market price. basis: 'listing' (lowest sell order), 'buyorder' (highest buy order), 'average' (recent sales).
export function marketPrice(m, id, city, basis, s, now = Date.now()) {
  if (basis === 'average') {
    const h = ((m.hist || {})[id] || {})[city];
    return h && h.avg > 0 ? { p: h.avg, at: null, n: h.n, ...(h.aw ? { aw: h.aw } : {}) } : null;
  }
  const q = ((m.prices || {})[id] || {})[city];
  if (!q) return null;
  const p = basis === 'buyorder' ? q.b : q.s, at = basis === 'buyorder' ? q.bd : q.sd;
  return p > 0 && fresh(at, s, now) ? { p, at } : null;
}

// An estimate when `city` has no current price (only with s.estimate): the recent average it sold
// for there, else the last price seen, however old.
function estimatePrice(m, id, city, basis, s, now) {
  if (!s.estimate) return null;
  const a = marketPrice(m, id, city, 'average', s, now);
  if (a) return { ...a, est: 'avg' };
  const q = ((m.prices || {})[id] || {})[city];
  const p = q && (basis === 'buyorder' ? q.b : q.s), at = q && (basis === 'buyorder' ? q.bd : q.sd);
  return p > 0 ? { p, at, est: 'old' } : null;
}
// A real price beats an estimate; otherwise the better value wins.
const better = (x, best, isBetter) => !!x && (!best || (!x.est && !!best.est) || (!x.est === !best.est && isBetter(x, best)));

// Cost of one unit of a resource bought in `city`. Buy orders add the setup fee; with no buy
// order up, the lowest listing is used.
function unitIn(m, id, city, s, now) {
  if (s.buyMode === 'order') {
    const b = marketPrice(m, id, city, 'buyorder', s, now);
    if (b) return { u: b.p * (1 + SETUP_FEE), at: b.at, city, how: 'order' };
  }
  const l = marketPrice(m, id, city, 'listing', s, now);
  if (l) return { u: l.p, at: l.at, city, how: 'listing' };
  const x = estimatePrice(m, id, city, 'listing', s, now);
  return x ? { u: x.p * (s.buyMode === 'order' ? 1 + SETUP_FEE : 1), at: x.at, city, how: s.buyMode === 'order' ? 'order' : 'listing', est: x.est } : null;
}

export function resourceUnit(m, id, buyCity, s, now = Date.now()) {
  const o = (s.overrides || {})[id];
  if (o > 0) return { u: +o, city: 'your price', how: 'manual' };
  if (buyCity === 'cheapest') {
    let best = null;
    for (const c of MARKETS) {
      if (noBuy(s, c)) continue;
      const x = unitIn(m, id, c, s, now);
      if (better(x, best, (a, b) => a.u < b.u)) best = x;
    }
    return best;
  }
  return unitIn(m, id, buyCity, s, now);
}

// A sell listing far above what the item sold for there this past week is a hopeful price, not the market's:
// count the week's average sale price instead, and keep the listing as `listed`.
// The average is the last 7 days', or the last 4 weeks' when none sold in 7 (then aw = 28). When only Excellent
// and Masterpiece sold there (no Normal to Outstanding in 4 weeks), their average is the yardstick (hiq: true):
// they sell for more, so this only catches listings far above anything that sold.
function checkListing(m, id, city, x) {
  const h = ((m.hist || {})[id] || {})[city];
  const ref = h ? (h.avg > 0 ? h.avg : h.hi > 0 ? h.hi : 0) : 0;
  if (!(ref > 0) || !(h.n * (h.w || 7) >= CHECK_MIN - 1e-9) || !(x.p > CHECK_X * ref)) return x;
  const aw = h.avg > 0 ? h.aw : h.w;
  return { ...x, p: ref, listed: x.p, ...(aw ? { aw } : {}), ...(h.avg > 0 ? {} : { hiq: true }) };
}

// A buy order far above what the item sold for there lately (more than CHECK_X times the average, at least CHECK_MIN
// sold): the price jumped lately, so it may fall back before you sell.
// Only flagged: it is a real price you can sell to now. Returns { avg, aw? } or null.
function jumpOf(m, id, city, p) {
  const h = ((m.hist || {})[id] || {})[city];
  if (!h || !(h.avg > 0) || !(h.n * (h.w || 7) >= CHECK_MIN - 1e-9) || !(p > CHECK_X * h.avg)) return null;
  return { avg: h.avg, ...(h.aw ? { aw: h.aw } : {}) };
}

// What one item sells for in `city`, before and after tax and fees.
function saleIn(m, id, city, s, now) {
  let basis = city === 'Black Market' && s.sellBasis === 'listing' ? 'buyorder' : s.sellBasis;
  let x = marketPrice(m, id, city, basis, s, now);
  if (x && basis === 'listing' && s.priceCheck) x = checkListing(m, id, city, x);
  if (!x && s.estimate) { const a = marketPrice(m, id, city, 'average', s, now); if (a) x = { ...a, est: 'avg' }; }
  // No sell order up and no recent sales: a live buy order is a real price you can sell to right now
  if (!x && basis === 'listing' && s.fallbackSell) {
    const b = marketPrice(m, id, city, 'buyorder', s, now);
    if (b) { x = { ...b, now: true }; basis = 'buyorder'; }
  }
  if (!x) x = estimatePrice(m, id, city, basis, s, now);
  if (!x) return null;
  const jump = basis === 'buyorder' && !x.est ? jumpOf(m, id, city, x.p) : null;
  const net = x.p * (1 - tax(s) - (basis === 'buyorder' ? 0 : SETUP_FEE));
  return { p: x.p, net, at: x.at, city, basis, ...(x.est ? { est: x.est, n: x.n } : {}), ...(x.aw ? { aw: x.aw } : {}), ...(x.now ? { now: true } : {}),
    ...(x.listed ? { listed: x.listed } : {}), ...(x.hiq ? { hiq: true } : {}), ...(jump ? { jump } : {}) };
}

// Sold there in the last 4 weeks, or sold instantly to a buy order.
const sells = (m, id, x) => x.basis === 'buyorder' || !!((((m.hist || {})[id] || {})[x.city] || {}).n > 0);

// The best market to sell in: one where it sells beats one with no sales record, then a real price
// beats an estimate, then the most silver after tax.
function bestSale(m, id, s, now) {
  let best = null, bestSells = false;
  for (const c of SELL_MARKETS) {
    if ((s.skipSell || []).includes(c) || avoided(s, c)) continue;
    const x = saleIn(m, id, c, s, now);
    if (!x) continue;
    const k = sells(m, id, x);
    if (!best || (k && !bestSells) || (k === bestSells && better(x, best, (a, b) => a.net > b.net))) { best = x; bestSells = k; }
  }
  return best;
}

export function salePrice(m, id, sellCity, s, now = Date.now()) {
  const o = (s.overrides || {})[id];
  if (o > 0) {
    const basis = s.sellBasis;
    return { p: +o, net: o * (1 - tax(s) - (basis === 'buyorder' ? 0 : SETUP_FEE)), city: 'your price', basis: 'manual' };
  }
  if (sellCity === 'best') return bestSale(m, id, s, now);
  const x = saleIn(m, id, sellCity, s, now);
  if (x || !s.fallbackSell || !SELL_MARKETS.includes(sellCity)) return x;
  // Nothing to go on in the sell city: the best city that has a price instead
  const alt = bestSale(m, id, { ...s, skipSell: [...(s.skipSell || []), sellCity] }, now);
  return alt && { ...alt, insteadOf: sellCity };
}

/* ---------- laborer journals ---------- */

// Each craft of a listed item adds a fixed amount of fame to the matching journal, so a craft is
// worth share x (what a full journal sells for after tax - what an empty one costs).
export function journalValue(item, s, m, buyCity, sellCity, now = Date.now()) {
  if (!item.j) return null;
  const [id, fame, max] = item.j;
  const share = Math.min(1, fame / max);
  const empty = resourceUnit(m, id + '_EMPTY', buyCity, s, now);
  const full = salePrice(m, id + '_FULL', sellCity === 'Black Market' ? buyCity : sellCity, { ...s, fallbackSell: false }, now);
  return { id, fame, max, share, perJournal: Math.round(1 / share * 100) / 100, empty, full,
    value: empty && full ? share * (full.net - empty.u) : null };
}

/* ---------- one craft ---------- */

export function evaluate(item, s, m, data, now = Date.now()) {
  const craftCity = craftCityFor(item, s, data);
  let buyCity = s.buyCity === 'craft' ? (craftCity === 'custom' ? 'Caerleon' : craftCity) : s.buyCity;
  let sellCity = s.sellCity === 'craft' ? (craftCity === 'custom' ? 'Caerleon' : craftCity) : s.sellCity;
  // Crafting in a city you don't buy or sell in: buy in the cheapest other city, sell in the best one
  if (s.buyCity === 'craft' && noBuy(s, buyCity)) buyCity = 'cheapest';
  if (s.sellCity === 'craft' && noSell(s, sellCity)) sellCity = 'best';
  const r = rates(item, craftCity, s, data);
  const missing = [];
  let costN = 0, costF = 0;
  const rows = item.r.map(([id, qty, noReturn]) => {
    const unit = resourceUnit(m, id, (s.buyPlan && s.buyPlan[id]) || buyCity, s, now);
    if (!unit) missing.push(id);
    const u = unit ? unit.u : 0;
    // With product return (butchering) the resources stay consumed and you get extra product instead.
    const keepsAll = noReturn || item.pr;
    const useN = keepsAll ? qty : qty * (1 - r.rN), useF = keepsAll ? qty : qty * (1 - r.rF);
    costN += useN * u; costF += useF * u;
    return { id, qty, noReturn: !!noReturn, unit, useN, useF };
  });
  const amount = item.a || 1;
  const outN = item.pr ? amount * (1 + r.pb) : amount;
  const outF = item.pr ? amount * (1 + r.pbF) : amount;
  const sale = salePrice(m, item.id, sellCity, s, now);
  const net = sale ? sale.net : 0;
  const fee = (item.v || 0) * NUTRITION_PER_VALUE * (+s.stationFee || 0) / 100;
  const extra = fee + (item.$ || 0);
  const fc = focusCost(item, s, data);
  const journal = journalValue(item, s, m, buyCity, sellCity, now);
  // Journals only count when they pay: when an empty one costs more than a full one sells for, you'd leave them
  const jv = s.journals && journal && journal.value > 0 ? journal.value : 0;
  const profitN = outN * net - costN - extra + jv;
  const profitF = fc ? outF * net - costF - extra + jv : null;
  const priced = !missing.length && !!sale;
  const hist = ((m.hist || {})[item.id] || {})[sale && SELL_MARKETS.includes(sale.city) ? sale.city : sellCity] || null;
  let status = 'nodata';
  if (priced) status = profitN > 0 ? 'profit' : profitF > 0 ? 'focus' : 'loss';
  return {
    item, craftCity, buyCity, sellCity: sale && SELL_MARKETS.includes(sale.city) ? sale.city : sellCity,
    ...r, rows, missing, sale, amount, outN, outF, fee, silver: item.$ || 0, journal, jv,
    costN: costN + extra, costF: costF + extra, revenueN: outN * net, revenueF: outF * net,
    profitN, profitF, fc, spf: fc && priced ? profitF / fc : null,
    marginN: costN + extra > 0 ? profitN / (costN + extra) : 0,
    marginF: fc && costF + extra > 0 ? profitF / (costF + extra) : 0,
    perDay: hist ? hist.n : null, perW: hist ? hist.w || 7 : null, perAt: hist ? hist.at || null : null, avg: hist ? hist.avg : null, priced, status,
    est: [...rows.filter(r => r.unit && r.unit.est).map(r => r.id), ...(sale && sale.est ? [item.id] : [])]
  };
}

/* ---------- buying on a route ---------- */

// Cheapest way to buy a recipe when you shop in the craft city plus at most `extra` other markets
// (extra >= 6 means anywhere). Returns { plan: { resourceId: city }, home, cities: [other cities used] }.
// It leaves the fewest materials without a price, then uses the fewest estimates (s.estimate), then costs the least;
// ties go to fewer cities. Resources you priced yourself, or that aren't traded, need no city. It never buys in
// s.skipBuy: when that's the craft city, "craft city only" means one other city, and each extra adds one more.
export function routePlan(item, s, data, m, extra = 0, now = Date.now()) {
  const craft = craftCityFor(item, s, data);
  const home = MARKETS.includes(craft) ? craft : (MARKETS.includes(s.buyCity) ? s.buyCity : 'Caerleon');
  const homeOk = !noBuy(s, home);
  const r = rates(item, craft, s, data);
  const res = item.r.filter(([id]) => !((s.overrides || {})[id] > 0)).map(([id, qty, noReturn]) => {
    const prices = {}, est = {};
    for (const c of MARKETS) { const u = unitIn(m, id, c, s, now); if (u) { prices[c] = u.u; if (u.est) est[c] = true; } }
    return { id, w: qty * (noReturn || item.pr ? 1 : 1 - r.rN), prices, est };
  });
  const others = MARKETS.filter(c => c !== home && !noBuy(s, c));
  const k = Math.min(Math.max(0, extra | 0) + (homeOk ? 0 : 1), others.length);
  const sets = [[]];
  (function grow(start, cur) {
    for (let i = start; i < others.length; i++) {
      const next = [...cur, others[i]];
      sets.push(next);
      if (next.length < k) grow(i + 1, next);
    }
  })(0, []);
  if (!k) sets.length = 1;
  if (!homeOk) sets.shift(); // nothing bought where you craft: at least one other city
  let best = null;
  for (const set of sets) {
    const allowed = homeOk ? [home, ...set] : set, plan = {}, used = new Set();
    let cost = 0, missing = 0, ests = 0;
    for (const x of res) {
      let pick = null; // a real price beats an estimate, then the cheaper one
      for (const c of allowed) if (x.prices[c] != null && (pick == null || (x.est[pick] && !x.est[c]) || (!x.est[pick] === !x.est[c] && x.prices[c] < x.prices[pick]))) pick = c;
      if (pick == null) { missing++; continue; }
      plan[x.id] = pick; cost += x.w * x.prices[pick];
      if (x.est[pick]) ests++;
      if (pick !== home) used.add(pick);
    }
    // Fewest materials left without a price, then fewest estimates, then the cheapest, then the fewest cities
    const better = !best || missing < best.missing || (missing === best.missing && (ests < best.ests || (ests === best.ests && (cost < best.cost - 1e-6 ||
      (Math.abs(cost - best.cost) <= 1e-6 && used.size < best.cities.length)))));
    if (better) best = { plan, home, cities: [...used], cost, missing, ests };
  }
  return best;
}

/* ---------- a batch of crafts ---------- */

// N crafts, the first ones with focus while it lasts. Returns the shopping list and totals.
// Returned resources are reused for the next craft, so what you buy covers every craft but the
// last one's returns, which are left over afterwards (`left`, in units; their value counts as profit).
export function batch(e, s, N, useFocus) {
  N = Math.max(0, Math.floor(+N || 0));
  const focusCrafts = useFocus && e.fc ? Math.floor(Math.max(0, +s.focus || 0) / e.fc) : 0;
  const Nf = Math.min(N, focusCrafts), Nn = N - Nf;
  const keepsAll = r => r.noReturn || e.item.pr;
  const rLast = !N ? 0 : Nn > 0 ? e.rN : e.rF;
  let mat = 0, leftValue = 0;
  const rows = e.rows.map(r => {
    const returned = keepsAll(r) ? 0 : r.qty * (Nf * e.rF + Nn * e.rN);
    const lastBack = keepsAll(r) ? 0 : r.qty * rLast;
    const need = r.qty * N - (returned - lastBack);
    const buy = Math.ceil(need - 1e-9);
    const u = r.unit ? r.unit.u : 0;
    const left = buy - need + lastBack;
    mat += buy * u; leftValue += left * u;
    return { ...r, buy, total: buy * u, left };
  });
  const extra = N * (e.fee + e.silver);
  const items = Nf * e.outF + Nn * e.outN;
  const net = e.sale ? e.sale.net : 0;
  const cost = mat + extra, revenue = items * net, journals = N * (e.jv || 0);
  return { N, Nf, Nn, rows, mat, extra, cost, items, revenue, journals, journalCount: e.journal ? N * e.journal.share : 0,
    leftValue, profit: revenue + journals - cost + leftValue, focusUsed: Nf * e.fc,
    breakEven: items && e.sale ? (cost - leftValue) / items / (net / e.sale.p) : 0 };
}

// How many crafts your focus covers.
export const focusCrafts = (e, s) => (e.fc ? Math.floor(Math.max(0, +s.focus || 0) / e.fc) : 0);

/* ---------- buying everything in one city ---------- */

// What a batch's materials cost if every one is bought in the same market. `rows` are batch rows
// ({ id, buy, unit }). Materials you priced yourself or that aren't traded keep their cost.
// Returns one entry per market: { city, cost, missing: [ids], est: [ids priced by an estimate] }, in the
// trip's order: fewest missing, then fewest estimates (no one is selling those there now), then cheapest.
// Markets you don't buy in (s.skipBuy) are left out.
export function cityTotals(rows, s, m, now = Date.now()) {
  return MARKETS.filter(c => !noBuy(s, c)).map(city => {
    let cost = 0;
    const missing = [], est = [];
    for (const r of rows) {
      const u = resourceUnit(m, r.id, city, s, now);
      if (!u) { missing.push(r.id); continue; }
      if (u.est) est.push(r.id);
      cost += r.buy * u.u;
    }
    return { city, cost, missing, est };
  }).sort((a, b) => a.missing.length - b.missing.length || a.est.length - b.est.length || a.cost - b.cost);
}

/* ---------- carrying it ---------- */

// Weight in kg of `count` of an item (enchanted ids weigh the same as their base item).
export const weightOf = (data, id) => (data.weights || {})[String(id).replace(/@\d$/, '')] || 0;
export const loadKg = (data, list) => list.reduce((a, [id, count]) => a + weightOf(data, id) * count, 0);

// Transport mounts for a load: price is the cheapest "buy now" in any market (a buy order if no
// one is selling). Each gets silver per kg it carries and the trips it needs for `kg`.
// Returns { list (cheapest per kg first), fits (cheapest that takes it in one trip), value (best silver per kg) }.
export function mountOptions(data, m, s, kg, now = Date.now()) {
  const list = (data.mounts || []).map(x => {
    let best = null;
    for (const c of MARKETS) {
      if (noBuy(s, c)) continue;
      const p = marketPrice(m, x.id, c, 'listing', s, now) || marketPrice(m, x.id, c, 'buyorder', s, now);
      if (p && (!best || p.p < best.price)) best = { price: p.p, city: c };
    }
    return { ...x, price: best ? best.price : null, city: best ? best.city : null,
      perKg: best ? best.price / x.kg : null, trips: kg > 0 ? Math.ceil(kg / x.kg - 1e-9) : 0 };
  });
  const priced = list.filter(x => x.price != null);
  const fits = priced.filter(x => x.kg >= kg).sort((a, b) => a.price - b.price)[0] || null;
  const value = priced.slice().sort((a, b) => a.perKg - b.perKg)[0] || null;
  list.sort((a, b) => (a.perKg == null) - (b.perKg == null) || a.perKg - b.perKg || a.kg - b.kg);
  return { list, fits, value };
}

/* ---------- item quality ---------- */

// Chance of each quality when crafting (Normal, Good, Outstanding, Excellent, Masterpiece), from the
// game's CraftingQualityChances. Specialization and focus raise them a little; that isn't counted.
export const QUALITY = [0.689, 0.25, 0.05, 0.01, 0.001];
export const QUALITY_NAMES = ['Normal', 'Good', 'Outstanding', 'Excellent', 'Masterpiece'];

// Average sale price over the quality chances. `prices` has one price per quality (null when none
// is listed); a missing quality sells for the best price of a lower one.
export function qualityValue(prices) {
  let last = null, ev = 0;
  const used = prices.map(p => (p > 0 ? (last = p) : last));
  if (!(used[0] > 0)) return null;
  QUALITY.forEach((c, i) => { ev += c * used[i]; });
  return { ev, used, gain: ev / used[0] - 1 };
}

/* ---------- making the materials yourself ---------- */

// Cost of one unit of a refined material if you refine it yourself (its refining recipe `ref`),
// without and with focus, and the focus one unit takes.
export function refineUnit(ref, s, m, data, now = Date.now()) {
  const e = evaluate(ref, s, m, data, now);
  if (e.missing.length) return null;
  return { city: e.craftCity, n: e.costN / e.outN, f: e.fc ? e.costF / e.outF : null, fpu: e.fc ? e.fc / e.outF : null, e };
}

// For a batch: which materials are cheaper to refine yourself than to buy, and what that saves.
// `refs` maps a material id to its refining recipe; `rs` are the settings to refine with.
export function chainPlan(rows, refs, rs, m, data, now = Date.now()) {
  const out = [];
  let save = 0, saveF = 0, focus = 0;
  for (const r of rows) {
    const ref = refs.get(r.id);
    if (!ref || !r.unit || r.unit.how === 'manual') continue;
    const u = refineUnit(ref, rs, m, data, now);
    if (!u) { out.push({ id: r.id, buy: r.buy, unit: r.unit.u, ref, missing: true }); continue; }
    const s1 = Math.max(0, r.unit.u - u.n) * r.buy, s2 = u.f != null ? Math.max(0, r.unit.u - u.f) * r.buy : 0;
    save += s1; saveF += Math.max(s1, s2);
    if (s2 > s1) focus += u.fpu * r.buy;
    out.push({ id: r.id, buy: r.buy, unit: r.unit.u, ref, refine: u, saveN: s1, saveF: s2 });
  }
  return { rows: out, save, saveF, focus };
}

/* ---------- from raw resources ---------- */

// Buy raw resources, refine them, then craft. For the batch `b` of the craft `e`, every refined
// material it needs is refined from raw resources with the settings `rs` (its bonus city), refining
// returns counted. With `deep`, the lower-tier material each refining step needs is refined from
// raw too, down the chain; otherwise it's bought refined. `focus` goes to refining, highest tier
// first. Materials that aren't refined (artifacts, hearts…) are bought as in the batch.
// Returns { buys: [{ id, count, unit, cost }], steps: [{ id, count, e, b }], raw, other, fees, left,
//   cost (all the silver you put in), focus, missing: [ids without a price], profit }.
export function rawPlan(e, b, refs, rs, m, data, { deep = false, focus = 0 } = {}, now = Date.now()) {
  const need = new Map(), buys = new Map(), steps = [], missing = new Set();
  let other = 0, fees = 0, left = 0, F = Math.max(0, +focus || 0), used = 0;
  const refined = r => refs.has(r.id) && !(r.unit && r.unit.how === 'manual');
  const want = (id, n) => need.set(id, (need.get(id) || 0) + n);
  for (const r of b.rows) {
    if (refined(r)) want(r.id, r.buy);
    else { other += r.total; if (!r.unit) missing.add(r.id); }
  }
  while (need.size) {
    const id = [...need.keys()].sort((x, y) => refs.get(y).t - refs.get(x).t)[0];
    const count = need.get(id);
    need.delete(id);
    if (count <= 0) continue;
    const ev = evaluate(refs.get(id), rs, m, data, now);
    const bb = batch(ev, { ...rs, focus: F }, count, F > 0);
    F -= bb.focusUsed; used += bb.focusUsed; fees += bb.extra; left += bb.leftValue;
    steps.push({ id, count, e: ev, b: bb });
    for (const r of bb.rows) {
      if (deep && refined(r)) { want(r.id, r.buy); continue; }
      const x = buys.get(r.id) || { id: r.id, count: 0, unit: r.unit, cost: 0 };
      x.count += r.buy; x.cost += r.buy * (r.unit ? r.unit.u : 0);
      buys.set(r.id, x);
      if (!r.unit) missing.add(r.id);
    }
  }
  const list = [...buys.values()].sort((x, y) => y.cost - x.cost);
  const raw = list.reduce((a, x) => a + x.cost, 0);
  const cost = raw + other + fees + b.extra;
  return { buys: list, steps, raw, other, fees, left, cost, focus: used, missing: [...missing],
    profit: b.revenue + b.journals - cost + b.leftValue + left };
}

// Most crafts of `e` whose whole raw-to-item plan costs no more than `silver`. `plan(N)` returns
// that plan's cost. Returns { N, cost } (N = 0 when not even one fits).
export function mostCrafts(silver, plan, cap = 1e6) {
  if (!(silver > 0) || !(plan(1) <= silver)) return { N: 0, cost: 0 };
  let lo = 1, hi = 2;
  while (hi < cap && plan(hi) <= silver) { lo = hi; hi *= 2; }
  hi = Math.min(hi, cap + 1);
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (plan(mid) <= silver) lo = mid; else hi = mid; }
  return { N: lo, cost: plan(lo) };
}

// One trip: the most crafts (or refines) of `e` whose materials, everything you buy for them, weigh no more than `kg`,
// what your mount carries in one load. 0 when one craft's materials already weigh more; null when there's no load to
// weigh (no mount, or no weights for the materials).
export function tripCrafts(e, s, kg, useFocus, data, cap = 1e6) {
  const w = n => loadKg(data, batch(e, s, n, useFocus).rows.map(r => [r.id, r.buy]));
  const one = kg > 0 ? w(1) : 0;
  if (!(one > 0)) return null;
  if (one > kg + 1e-9) return 0;
  return mostCrafts(kg + 1e-9, w, cap).N;
}

// Most crafts (or refines) of `e` whose output its sell city sells in `days` days at the last 7
// days' pace. null when there's no limit (days not set); 0 when not even one craft's output sells
// in time, or the sell city has no sales data.
export function salesCap(e, s, days, useFocus) {
  if (!(days > 0)) return null;
  const can = e.perDay > 0 ? e.perDay * days : 0;
  return mostCrafts(can, N => batch(e, s, N, useFocus).items, 1e8).N;
}

/* ---------- enchanting it yourself ---------- */

// Crafting the plain item and enchanting it up with runes, souls and relics, against crafting the
// enchanted item directly. `byId` maps ids to items. Costs are per item. Both are bought like a trip: on the
// best route through up to `extra` cities besides where you craft (see routePlan), the plain item's materials
// and the runes, souls and relics together.
export function enchantPath(item, byId, s, m, data, now = Date.now(), extra = 0) {
  if (!item.e) return null;
  const baseId = item.id.replace(/@\d$/, '');
  const plain = byId.get(baseId);
  if (!plain) return null;
  const ups = [];
  for (let k = 1; k <= item.e; k++) {
    const v = byId.get(`${baseId}@${k}`);
    if (!v || !v.up) return null;
    ups.push([k, ...v.up]);
  }
  // The path as one recipe: the plain item's materials plus the upgrades, which are never returned
  const amount = plain.a || 1;
  const path = { ...plain, r: [...plain.r, ...ups.map(([, id, count]) => [id, count * amount, 1])] };
  const eP = onRoute(path, s, m, data, extra, now), eX = onRoute(item, s, m, data, extra, now);
  const upIds = new Set(ups.map(([, id]) => id));
  const steps = ups.map(([k, id, count]) => {
    const row = eP.rows.find(r => r.id === id), unit = row ? row.unit : null;
    return { k, id, count, unit, cost: unit ? unit.u * count : null };
  });
  const own = eP.rows.filter(r => !upIds.has(r.id));
  const plainCost = own.some(r => !r.unit) ? null : own.reduce((a, r) => a + r.useN * r.unit.u, 0) / eP.outN;
  const upCost = steps.some(x => x.cost == null) ? null : steps.reduce((a, x) => a + x.cost, 0);
  return { plain, plainCost, steps, upCost, total: plainCost != null && upCost != null ? plainCost + upCost : null,
    direct: eX.missing.length ? null : eX.costN / eX.outN };
}
// One craft priced on the best buying route (routePlan with `extra` more cities).
function onRoute(item, s, m, data, extra, now) {
  const route = routePlan(item, s, data, m, extra, now);
  return evaluate(item, { ...s, buyPlan: { ...(route ? route.plan : {}), ...(s.buyPlan || {}) } }, m, data, now);
}

/* ---------- trading between cities ---------- */

// A price you typed for one city, [price, when typed]: it counts while it is no older than the price age limit
// (s.maxAge hours; 0 = no limit), like a market price. Returns the price or 0.
export const myPrice = (x, s, now = Date.now()) => (Array.isArray(x) && x[0] > 0 && fresh(x[1], s, now) ? +x[0] : 0);
// What one item sells for at a price you typed in `city`: the same tax and fees as the market's price there
// (the Black Market only buys, so selling there is always selling now).
export function mySale(p, city, s) {
  const basis = city === 'Black Market' && s.sellBasis === 'listing' ? 'buyorder' : s.sellBasis;
  return { p, net: p * (1 - tax(s) - (basis === 'buyorder' ? 0 : SETUP_FEE)), city, basis, mine: true };
}
// Buying at a price you typed in `city`: a buy order adds the setup fee, as for the market's price.
export const myBuy = (p, city, s) => (s.buyMode === 'order' ? { u: p * (1 + SETUP_FEE), city, how: 'order', mine: true } : { u: p, city, how: 'listing', mine: true });

// Every profitable way to buy an item in one market and sell it in another, in market order.
// opts: { skip: [cities], skipBuy: [cities not to buy in], skipSell: [cities not to sell in],
// days: cap units at what sells in this many days (0 = no cap),
// mine: { [id]: { buy: { city: [price, at] }, sell: { city: [price, at] } } } prices you typed, which replace the
// market's in that city (see myPrice), pin: { [id]: { buy: city, sell: city } } the cities you chose for an item:
// only trades from and to them, even ones you skip, and kept when they lose money so you see what they make }.
// Each option: buy, sell, profit and margin per unit, w (kg each), sales and supply (the most units that sell where
// you sell, and where you buy, in `days`; Infinity without days), perDay and buyPerDay (sold a day there; null with no
// sales record). A buy or sell from a price you typed has mine: true.
export function tradeOptions(id, s, m, data, opts = {}, now = Date.now()) {
  const plain = { ...s, overrides: {} }, skip = [...(opts.skip || []), ...(s.avoid || [])];
  const skipBuy = [...skip, ...(opts.skipBuy || [])], skipSell = [...skip, ...(opts.skipSell || [])];
  const w = weightOf(data, id), hist = (m.hist || {})[id] || {};
  const mine = (opts.mine || {})[id] || {}, pin = (opts.pin || {})[id] || {}, pinned = !!(pin.buy || pin.sell);
  // with a sales limit set, a city with no sales data counts as selling none, and as having none to buy:
  // the cheapest listing is often one or two, so buy no more than the buy city trades in those days either
  const inDays = n => (opts.days > 0 ? (n != null ? Math.floor(n * opts.days) : 0) : Infinity);
  const sales = {};
  for (const sc of SELL_MARKETS) {
    if (pin.sell ? sc !== pin.sell : skipSell.includes(sc)) continue;
    const p = myPrice((mine.sell || {})[sc], s, now);
    sales[sc] = p ? mySale(p, sc, plain) : salePrice(m, id, sc, plain, now);
  }
  const out = [];
  for (const bc of MARKETS) {
    if (pin.buy ? bc !== pin.buy : skipBuy.includes(bc)) continue;
    const p = myPrice((mine.buy || {})[bc], s, now);
    const buy = p ? myBuy(p, bc, plain) : resourceUnit(m, id, bc, plain, now);
    if (!buy || !(buy.u > 0)) continue;
    for (const sc of SELL_MARKETS) {
      const sale = sales[sc];
      if (sc === bc || !sale) continue;
      const profit = sale.net - buy.u;
      if (profit <= 0 && !pinned) continue;
      const perDay = hist[sc] ? hist[sc].n : null, buyPerDay = hist[bc] ? hist[bc].n : null;
      out.push({ id, buy, sell: sale, profit, margin: profit / buy.u, w, perDay, buyPerDay, sales: inDays(perDay), supply: inDays(buyPerDay),
        noHist: perDay == null, noBuyHist: buyPerDay == null });
    }
  }
  return out;
}

// The one trade that makes the most on one trip: as many units as your mount carries (opts.kg), your silver buys
// (opts.budget) and the sales limit allows (opts.days), whichever is fewest (`limit` says which).
// With cities you chose that only lose money, the one that loses least each.
export function bestTrade(id, s, m, data, opts = {}, now = Date.now()) {
  let best = null;
  for (const o of tradeOptions(id, s, m, data, opts, now)) {
    const caps = [['weight', o.w > 0 && opts.kg > 0 ? Math.floor(opts.kg / o.w) : Infinity],
      ['budget', opts.budget > 0 ? Math.floor(opts.budget / o.buy.u) : Infinity],
      ['sales', o.sales], ['supply', o.supply]];
    const [limit, units] = caps.reduce((a, c) => (c[1] < a[1] ? c : a));
    const n = Number.isFinite(units) ? units : 0;
    const trip = n * o.profit;
    const wins = !best || (o.profit > 0 && best.profit <= 0)
      || (o.profit > 0 ? trip > best.trip || (trip === best.trip && o.profit > best.profit) : best.profit <= 0 && o.profit > best.profit);
    if (wins) {
      best = { id, buy: o.buy, sell: o.sell, profit: o.profit, margin: o.margin, units: n, limit, trip, perDay: o.perDay,
        buyPerDay: o.buyPerDay, kg: n * o.w, noHist: o.noHist, noBuyHist: o.noBuyHist };
    }
  }
  return best;
}

// Best trips: for each pair of cities, the mix of items from `ids` that makes the most on one trip, within your
// mount's carry weight (opts.kg), your silver (opts.budget) and each item's sales limit (opts.days). Items go in
// by profit for the share of weight and silver they take (the scarcer one weighs most), each up to its limit; the
// best of that order, weight alone, silver alone and most made alone (so a trip never makes less than the best single
// trade between the two) is kept. Pairs with nothing to limit a trip are left out.
// Returns [{ buy, sell, picks: [{ ...option, n, kg, spend, gain, limit }], profit, spend, kg }], best first.
export function bestTrips(ids, s, m, data, opts = {}, now = Date.now()) {
  const kg = opts.kg > 0 ? +opts.kg : 0, budget = opts.budget > 0 ? +opts.budget : 0;
  const pairs = new Map();
  for (const id of ids) for (const o of tradeOptions(id, s, m, data, opts, now)) {
    if (!(o.profit > 0)) continue; // a trade you chose that loses money doesn't go on a trip
    const k = o.buy.city + '>' + o.sell.city;
    (pairs.get(k) || pairs.set(k, []).get(k)).push(o);
  }
  const alone = o => Math.min(o.sales, o.supply, o.w > 0 && kg ? Math.floor(kg / o.w) : Infinity, budget ? Math.floor(budget / o.buy.u) : Infinity);
  const fill = (list, score) => {
    const order = [...list].sort((a, b) => score(b) - score(a) || b.profit - a.profit);
    let kgLeft = kg || Infinity, silverLeft = budget || Infinity, profit = 0, spend = 0, load = 0;
    const picks = [];
    for (const o of order) {
      const byKg = o.w > 0 ? Math.floor(kgLeft / o.w + 1e-9) : Infinity, bySilver = Math.floor(silverLeft / o.buy.u + 1e-9);
      const max = Math.min(o.sales, o.supply), n = Math.min(max, byKg, bySilver);
      if (!Number.isFinite(n) || n <= 0) continue;
      const limit = n === max ? (o.sales <= o.supply ? 'sales' : 'supply') : n === byKg ? 'weight' : 'budget';
      picks.push({ ...o, n, kg: n * o.w, spend: n * o.buy.u, gain: n * o.profit, limit });
      kgLeft -= n * o.w; silverLeft -= n * o.buy.u; profit += n * o.profit; spend += n * o.buy.u; load += n * o.w;
    }
    return { picks, profit, spend, kg: load };
  };
  const per = cost => o => o.profit / (cost(o) || 1e-12);
  const scores = [per(o => (kg && o.w > 0 ? o.w / kg : 0) + (budget ? o.buy.u / budget : 0)), per(o => (kg ? o.w / kg : 0)),
    per(o => (budget ? o.buy.u / budget : 0)), o => (Number.isFinite(alone(o)) ? alone(o) * o.profit : 0)];
  const trips = [];
  for (const list of pairs.values()) {
    let best = null;
    for (const score of scores) { const t = fill(list, score); if (!best || t.profit > best.profit + 1e-9) best = t; }
    if (best.picks.length) trips.push({ buy: list[0].buy.city, sell: list[0].sell.city, ...best });
  }
  return trips.sort((a, b) => b.profit - a.profit);
}

/* ---------- laborers ---------- */

// True when `id`'s sales history was fetched (m.hAt) and, for `sale` (from salePrice), shows none sold in its city in the
// last 4 weeks: only a listing says it's worth that (the price check needs sales to compare with). Selling to a buy
// order sells at once, so it never counts.
export const noSales = (m, id, sale) => !!sale && !!(m.hAt || {})[id] && !sells(m, id, sale);

// What a laborer brings back for one full journal, in silver: n items x happiness (0.5 to 1.5) x the
// chance-weighted sale price of the loot in `sellCity`. Loot without a price is listed in `missing`;
// `unsold` is the share of the value from loot that has no sales where it's sold (noSales).
export function laborerValue(journal, s, m, sellCity, happiness = 1.5, now = Date.now()) {
  const plain = { ...s, overrides: {} };
  let per = 0, known = 0, unsold = 0;
  const missing = [];
  for (const [id, chance, amount] of journal.loot) {
    if (id === 'SILVER') { per += chance * amount; known += chance; continue; }
    const sale = salePrice(m, id, sellCity, plain, now);
    if (!sale) { if (chance >= 0.01) missing.push(id); continue; }
    per += chance * sale.net; known += chance;
    if (noSales(m, id, sale)) unsold += chance * sale.net;
  }
  const items = journal.n * happiness;
  return { items, perItem: per, value: items * per, covered: known, missing, unsold: per > 0 ? unsold / per : 0 };
}


/* ---------- what to craft today ---------- */

// Best mix for today from evaluated crafts `evals`: spend `focus` on the most silver per focus point,
// then spend the remaining `silver` on what pays best for the silver without focus. No item is
// crafted beyond what its sell city sells in `days` days; items with no sales data are left out.
// Returns { picks: [{ e, nf, nn, focus, silver, profit }], focus, silver, profit }.
export function dayPlan(evals, { focus = 0, silver = 0, days = 1 } = {}) {
  let F = Math.max(0, focus), B = Math.max(0, silver);
  const capOf = new Map(), picks = new Map();
  const cap = e => (capOf.has(e) ? capOf.get(e) : (capOf.set(e, Number.isFinite(e.perDay) && e.perDay > 0 ? e.perDay * days : 0), capOf.get(e)));
  const pick = e => picks.get(e) || (picks.set(e, { e, nf: 0, nn: 0, focus: 0, silver: 0, profit: 0 }), picks.get(e));
  const usable = evals.filter(e => e.priced);
  for (const e of usable.filter(x => x.fc && x.profitF > 0 && x.costF > 0).sort((a, b) => b.spf - a.spf)) {
    const n = Math.min(Math.floor(F / e.fc), Math.floor(cap(e) / e.outF), Math.floor(B / e.costF));
    if (n <= 0) continue;
    const p = pick(e);
    p.nf += n; p.focus += n * e.fc; p.silver += n * e.costF; p.profit += n * e.profitF;
    F -= n * e.fc; B -= n * e.costF; capOf.set(e, cap(e) - n * e.outF);
  }
  for (const e of usable.filter(x => x.profitN > 0 && x.costN > 0).sort((a, b) => b.profitN / b.costN - a.profitN / a.costN)) {
    const n = Math.min(Math.floor(cap(e) / e.outN), Math.floor(B / e.costN));
    if (n <= 0) continue;
    const p = pick(e);
    p.nn += n; p.silver += n * e.costN; p.profit += n * e.profitN;
    B -= n * e.costN; capOf.set(e, cap(e) - n * e.outN);
  }
  const list = [...picks.values()].sort((a, b) => b.profit - a.profit);
  return { picks: list, focus: focus - F, silver: silver - B, profit: list.reduce((a, p) => a + p.profit, 0) };
}

/* ---------- which level to raise next ---------- */

// Focus cost of `item` after raising the mastery, its own specialization, or another one in the same
// mastery by `by` levels (capped at 100). Rows: { what, spec, now, after, fc, fcAfter }.
export function specGains(item, s, data, by = 10) {
  const line = data.lines[item.l] || {};
  if (!item.f || line.noLevels) return [];
  const lv = (s.levels || {})[item.l] || {}, specs = lv.s || {};
  const other = Object.keys(data.specs).map(k => k.split('|')).find(([l, sp]) => l === item.l && sp !== item.s);
  const fc = focusCost(item, s, data);
  const tries = [];
  if (line.mastery !== false) tries.push(['mastery', 'm']);
  if (item.s) tries.push(['own', item.s]);
  if (other) tries.push(['other', other[1]]);
  return tries.map(([what, spec]) => {
    const now = spec === 'm' ? +lv.m || 0 : +specs[spec] || 0, after = Math.min(100, now + by);
    const next = { ...lv, s: { ...specs } };
    if (spec === 'm') next.m = after; else next.s[spec] = after;
    const s2 = { ...s, levels: { ...s.levels, [item.l]: next }, fce: {} };
    return { what, spec, now, after, fc, fcAfter: focusCost(item, s2, data) };
  });
}
