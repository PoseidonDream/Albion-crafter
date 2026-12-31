// Tracker data: what your crafting really cost and made. A run is one batch (the buys, the fees, the
// transport, what it sold for); every entry also shows up in the ledger across runs. Saved in this
// browser only, with a backup file you download yourself: nothing here is sent anywhere.
// Pure functions plus load/save, so the maths is tested on its own (tools/test-tracker.mjs).

export const KEY = 'aoc.tracker.v1';
export const SETUP_FEE = 0.025;                      // placing a buy or sell order (as in calc.js)
export const taxRate = prem => (prem ? 0.04 : 0.08); // sales tax with and without Premium (as in calc.js)
export const CITIES = ['Caerleon', 'Bridgewatch', 'Fort Sterling', 'Lymhurst', 'Martlock', 'Thetford', 'Brecilien', 'Black Market', 'Hideout'];
export const MAX_RUNS = 2000, MAX_ENTRIES = 50000, MAX_MONEY = 1e12, MAX_QTY = 1e9, MAX_FILE = 10e6;

// Every kind of entry. dir: 'out' silver you pay, 'in' silver you get, 'none' focus (points, not silver).
// market: bought or sold on the market, so order fees and sales tax apply (unless it says 'not on the market').
export const KINDS = {
  buyMat: { cat: 'mat', dir: 'out', market: true, item: true, name: 'Bought materials' },
  buyJournal: { cat: 'journal', dir: 'out', market: true, item: true, name: 'Bought empty journals' },
  station: { cat: 'station', dir: 'out', name: 'Station fee' },
  transport: { cat: 'transport', dir: 'out', name: 'Transport' },
  lost: { cat: 'transport', dir: 'out', item: true, name: 'Lost on the road' },
  repair: { cat: 'repair', dir: 'out', name: 'Repairs' },
  otherOut: { cat: 'other', dir: 'out', name: 'Other cost' },
  focus: { cat: 'focus', dir: 'none', name: 'Focus used' },
  sellCraft: { cat: 'product', dir: 'in', market: true, item: true, name: 'Sold what you crafted' },
  sellJournal: { cat: 'journal', dir: 'in', market: true, item: true, name: 'Sold full journals' },
  sellMat: { cat: 'mat', dir: 'in', market: true, item: true, name: 'Sold leftover materials' },
  otherIn: { cat: 'other', dir: 'in', name: 'Other income' }
};
// Categories for totals; 'fees' is the market tax and order fees taken out of every market entry
export const CATS = { mat: 'Materials', product: 'Crafted items', journal: 'Journals', station: 'Station fees', transport: 'Transport', repair: 'Repairs', other: 'Other', fees: 'Market tax and fees' };
export const HOW = { now: 'Instant', order: 'Order', listed: 'Listed, waiting', '': 'Not on the market' };
// A sale's how can also be 'listed': put up on a sell order that hasn't sold yet. You pay the 2.5% setup fee
// when you list, so that counts now; the sale itself (and its tax) counts once it sells.
const howOk = (k, how) => !!k && !!k.market && (how === 'now' || how === 'order' || (how === 'listed' && k.dir === 'in'));

/* ---------- money ---------- */

// Silver for one entry: gross = qty x price; an order adds the 2.5% setup fee; a sale pays sales tax.
// net is what it did to your silver (negative for a cost). A sale still listed has only paid its setup fee:
// waiting is what it brings after tax once it sells.
export function money(e) {
  const k = KINDS[e.kind];
  if (!k || k.dir === 'none') return { gross: 0, setup: 0, tax: 0, net: 0 };
  const gross = e.qty * e.price;
  if (k.market && k.dir === 'in' && e.how === 'listed') {
    const setup = gross * SETUP_FEE;
    return { gross: 0, setup, tax: 0, net: -setup, listed: true, waiting: gross * (1 - taxRate(e.prem)) };
  }
  const onMarket = !!k.market && (e.how === 'now' || e.how === 'order');
  const setup = onMarket && e.how === 'order' ? gross * SETUP_FEE : 0;
  const tax = onMarket && k.dir === 'in' ? gross * taxRate(e.prem) : 0;
  return { gross, setup, tax, net: k.dir === 'in' ? gross - setup - tax : -(gross + setup) };
}

// Totals for a list of entries: spent and got before fees, fees and tax, net profit, focus used, and the
// same split by category (out = paid, in = got, both before fees).
export function totals(list) {
  const t = { spent: 0, got: 0, fees: 0, net: 0, focus: 0, n: 0, listed: 0, listedQty: 0, cats: {} };
  for (const c of Object.keys(CATS)) t.cats[c] = { out: 0, in: 0 };
  for (const e of list) {
    const k = KINDS[e.kind];
    if (!k) continue;
    t.n++;
    if (k.dir === 'none') { t.focus += e.qty; continue; }
    const m = money(e), c = t.cats[k.cat];
    if (m.listed) { t.listed += m.waiting; t.listedQty += e.qty; }
    else if (k.dir === 'in') { t.got += m.gross; c.in += m.gross; } else { t.spent += m.gross; c.out += m.gross; }
    t.fees += m.setup + m.tax; t.cats.fees.out += m.setup + m.tax;
    t.net += m.net;
  }
  t.perFocus = t.focus > 0 ? t.net / t.focus : null;
  return t;
}

// Local calendar day of a time, 'YYYY-MM-DD' (also the value of a date input)
export const dayKey = at => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// A date input's value back to a time: noon that day, so no time zone moves it to another day
export function fromDay(v, keep) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!m) return null;
  const d = keep ? new Date(keep) : new Date(0);
  const t = new Date(+m[1], +m[2] - 1, +m[3], keep ? d.getHours() : 12, keep ? d.getMinutes() : 0).getTime();
  return validTime(t) ? t : null;
}

// Entries grouped by 'day', 'item' or 'run': [{ key, list, t }], newest day first; items and runs by most silver moved.
export function group(list, by) {
  const map = new Map();
  for (const e of list) {
    const key = by === 'day' ? dayKey(e.at) : by === 'run' ? (e.run || '') : by === 'kind' ? e.kind : (e.item || e.label.toLowerCase() || 'kind:' + e.kind);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(e);
  }
  const out = [...map].map(([key, l]) => ({ key, list: l, t: totals(l) }));
  if (by === 'day') return out.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  return out.sort((a, b) => (b.t.spent + b.t.got) - (a.t.spent + a.t.got) || b.t.focus - a.t.focus);
}

// Entries in a time window: 'all', 'today', '7', '30' (days, today included) or 'month' (this calendar month)
export function inPeriod(list, period, now = Date.now()) {
  if (period === 'all' || !period) return list;
  const d = new Date(now);
  let from;
  if (period === 'month') from = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  else {
    const days = period === 'today' ? 1 : +period;
    if (!(days > 0)) return list;
    from = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (days - 1)).getTime();
  }
  return list.filter(e => e.at >= from);
}

// What the calculator expected against what happened, line by line. For costs, `better` is planned minus
// real (spending less is better); for income, real minus planned. Lines the estimate leaves out plan 0.
export function compare(plan, list) {
  const sum = (kinds, f) => list.filter(e => kinds.includes(e.kind)).reduce((a, e) => a + f(money(e)), 0);
  const cost = m => m.gross + m.setup, got = m => m.net;
  const rows = [
    { key: 'mat', label: 'Materials', cost: true, plan: plan.mat, real: sum(['buyMat'], cost) },
    { key: 'station', label: 'Station fees', cost: true, plan: plan.station, real: sum(['station'], cost) },
    { key: 'jBuy', label: 'Empty journals', cost: true, plan: plan.jBuy, real: sum(['buyJournal'], cost) },
    { key: 'transport', label: 'Transport and losses', cost: true, plan: null, real: sum(['transport', 'lost'], cost) },
    { key: 'other', label: 'Repairs and other costs', cost: true, plan: null, real: sum(['repair', 'otherOut'], cost) },
    { key: 'revenue', label: 'Sales after tax', cost: false, plan: plan.revenue, real: sum(['sellCraft'], got) },
    { key: 'jSell', label: 'Full journals after tax', cost: false, plan: plan.jSell, real: sum(['sellJournal'], got) },
    { key: 'left', label: 'Leftovers and other income', cost: false, plan: plan.left, real: sum(['sellMat', 'otherIn'], got) }
  ].filter(r => r.plan || r.real);
  for (const r of rows) r.better = r.cost ? (r.plan || 0) - r.real : r.real - (r.plan || 0);
  const net = totals(list).net;
  return { rows, profit: { plan: plan.profit, real: net, better: net - plan.profit } };
}

// How many of the run's crafted items are recorded as sold, and how many are listed on sell orders still
export const soldCount = list => list.filter(e => e.kind === 'sellCraft' && e.how !== 'listed').reduce((a, e) => a + e.qty, 0);
export const listedCount = list => list.filter(e => e.kind === 'sellCraft' && e.how === 'listed').reduce((a, e) => a + e.qty, 0);

// A run not all sold yet: what it comes to if what's listed sells at its price and the rest at the planned
// price, after tax and fees. left: items neither sold nor listed. null when nothing is waiting to sell, or
// items are left with no planned price for them.
export function projected(plan, list) {
  const t = totals(list), listed = listedCount(list);
  const left = plan && plan.items > 0 ? Math.max(0, plan.items - soldCount(list) - listed) : 0;
  if (left > 0 && !(plan.price > 0)) return null;
  if (!(left > 0) && !(t.listed > 0)) return null;
  const each = left > 0 ? plan.price * (1 - taxRate(plan.prem !== false) - (plan.sellHow === 'order' ? SETUP_FEE : 0)) : 0;
  return { left, listed, listedNet: t.listed, each, net: t.net + t.listed + left * each };
}

// A listed sale that sold (all of it, or qty of it): that much becomes a sale by sell order at its price,
// the rest stays listed. -> a new entries array, or null if it isn't a listed sale.
export function sellListed(entries, id, qty, now = Date.now()) {
  const i = entries.findIndex(e => e.id === id);
  const e = entries[i];
  if (i < 0 || e.how !== 'listed') return null;
  const n = Math.min(e.qty, qty > 0 ? qty : e.qty), out = entries.slice();
  if (n >= e.qty) { out[i] = { ...e, how: 'order', at: now, plan: false }; return out; }
  out[i] = { ...e, qty: e.qty - n };
  out.push({ ...e, id: newId(), qty: n, how: 'order', at: now, plan: false, game: false });
  return out;
}

/* ---------- typing amounts ---------- */

// "12,345", "12.345", "1.5m", "250k", "1,5m" -> a number; NaN if it isn't one (or is negative or too big).
// A separator followed by groups of three digits is a thousands separator; otherwise ',' is a decimal point.
export function parseAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v <= MAX_MONEY ? v : NaN;
  let s = String(v ?? '').trim().toLowerCase().replace(/[\s_'’]/g, '');
  let mult = 1;
  const suf = /^(.+?)([km])$/.exec(s);
  if (suf) { s = suf[1]; mult = suf[2] === 'k' ? 1e3 : 1e6; }
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else if (/^\d+,\d+$/.test(s)) s = s.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s) && !/^\.\d+$/.test(s)) return NaN;
  const n = +s * mult;
  return n <= MAX_MONEY ? n : NaN;
}

/* ---------- saved data: everything checked, whatever is stored or imported ---------- */

let seq = 0;
export const newId = () => Date.now().toString(36) + (seq++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
const ID = /^[a-z0-9]{6,24}$/, ITEM = /^[A-Z0-9_@]{1,80}$/;
const isObj = v => v != null && typeof v === 'object' && !Array.isArray(v);
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const num = (v, max) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : 0);
const validTime = t => typeof t === 'number' && Number.isFinite(t) && t > 946684800000 && t < 4102444800000; // 2000 to 2100
const PLAN_NUM = ['crafts', 'items', 'mat', 'station', 'jBuy', 'jSell', 'revenue', 'left', 'profit', 'focus', 'price'];

function cleanPlan(p) {
  if (!isObj(p)) return null;
  const o = {};
  for (const k of PLAN_NUM) o[k] = k === 'profit' ? (typeof p[k] === 'number' && Number.isFinite(p[k]) && Math.abs(p[k]) <= MAX_MONEY ? p[k] : 0) : num(p[k], MAX_MONEY);
  o.sellCity = CITIES.includes(p.sellCity) ? p.sellCity : '';
  o.sellHow = p.sellHow === 'now' || p.sellHow === 'order' ? p.sellHow : '';
  o.craftCity = str(p.craftCity, 40);
  o.prem = p.prem !== false;
  o.est = p.est !== false; // false: some prices were missing, so there's no estimate to compare with
  return o;
}
export function cleanRun(r) {
  if (!isObj(r) || typeof r.id !== 'string' || !ID.test(r.id)) return null;
  return {
    id: r.id, name: str(r.name, 80) || 'Run', item: typeof r.item === 'string' && ITEM.test(r.item) ? r.item : null,
    created: validTime(r.created) ? r.created : Date.now(), done: r.done === true, note: str(r.note, 500), plan: cleanPlan(r.plan)
  };
}
export function cleanEntry(e, runs) {
  if (!isObj(e) || typeof e.id !== 'string' || !ID.test(e.id) || typeof e.kind !== 'string' || !Object.hasOwn(KINDS, e.kind)) return null;
  const k = KINDS[e.kind];
  return {
    id: e.id, run: typeof e.run === 'string' && runs.has(e.run) ? e.run : null, at: validTime(e.at) ? e.at : Date.now(), kind: e.kind,
    item: typeof e.item === 'string' && ITEM.test(e.item) ? e.item : null, label: str(e.label, 80),
    qty: num(e.qty, MAX_QTY), price: k.dir === 'none' ? 0 : num(e.price, MAX_MONEY),
    city: k.dir !== 'none' && CITIES.includes(e.city) ? e.city : '', how: howOk(k, e.how) ? e.how : '',
    prem: e.prem !== false, plan: e.plan === true, game: e.game === true
  };
}
// Anything -> { runs, entries, backup }: unknown fields dropped, every value checked, ids unique, limits kept.
export function clean(raw) {
  const db = { runs: [], entries: [], backup: null };
  if (!isObj(raw)) return db;
  const ids = new Set();
  for (const r of Array.isArray(raw.runs) ? raw.runs : []) {
    if (db.runs.length >= MAX_RUNS) break;
    const c = cleanRun(r);
    if (c && !ids.has(c.id)) { ids.add(c.id); db.runs.push(c); }
  }
  const eids = new Set();
  for (const e of Array.isArray(raw.entries) ? raw.entries : []) {
    if (db.entries.length >= MAX_ENTRIES) break;
    const c = cleanEntry(e, ids);
    if (c && !eids.has(c.id)) { eids.add(c.id); db.entries.push(c); }
  }
  db.backup = validTime(raw.backup) ? raw.backup : null;
  return db;
}

export function load(store = globalThis.localStorage) {
  try { return clean(JSON.parse(store.getItem(KEY) || 'null')); } catch { return clean(null); }
}
export function save(db, store = globalThis.localStorage) {
  try { store.setItem(KEY, JSON.stringify({ v: 1, runs: db.runs, entries: db.entries, backup: db.backup })); return true; } catch { return false; }
}

/* ---------- backup file ---------- */

export const FILE_APP = 'albion-crafter-tracker';
export const toFile = (db, now = Date.now()) => JSON.stringify({ app: FILE_APP, v: 1, exported: now, runs: db.runs, entries: db.entries }, null, 1);
// A backup file's text -> { db } or { error }. Only this site's backup files are read, and every value is checked.
export function fromFile(text) {
  if (typeof text !== 'string' || text.length > MAX_FILE) return { error: 'too big' };
  let raw;
  try { raw = JSON.parse(text); } catch { return { error: 'not a backup' }; }
  if (!isObj(raw) || raw.app !== FILE_APP || !Array.isArray(raw.runs) || !Array.isArray(raw.entries)) return { error: 'not a backup' };
  return { db: clean({ runs: raw.runs, entries: raw.entries }), exported: validTime(raw.exported) ? raw.exported : null };
}
// Add a backup's runs and entries to these; ones already here (same id) stay as they are.
export function merge(db, inc) {
  const runs = new Set(db.runs.map(r => r.id)), entries = new Set(db.entries.map(e => e.id));
  const addR = inc.runs.filter(r => !runs.has(r.id)).slice(0, Math.max(0, MAX_RUNS - db.runs.length));
  const addE = inc.entries.filter(e => !entries.has(e.id)).slice(0, Math.max(0, MAX_ENTRIES - db.entries.length));
  const out = clean({ runs: [...db.runs, ...addR], entries: [...db.entries, ...addE], backup: db.backup });
  return { db: out, runs: addR.length, entries: addE.length };
}

// The ledger as a spreadsheet. Text that a spreadsheet would run as a formula starts with ' instead.
export function toCsv(list, runName, label) {
  const cell = v => {
    if (typeof v === 'number') return String(Math.round(v * 100) / 100);
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['Date', 'Run', 'What', 'Item', 'Quantity', 'Price each', 'City', 'How', 'Silver', 'Tax and fees', 'Net']];
  for (const e of list) {
    const k = KINDS[e.kind], m = money(e);
    rows.push([dayKey(e.at), runName(e.run), k.name, label(e), e.qty, k.dir === 'none' ? '' : e.price, e.city, k.market ? HOW[e.how] : '',
      m.gross, m.setup + m.tax, k.dir === 'none' ? '' : m.net]);
  }
  return '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
}

/* ---------- a run from the crafting page ---------- */

// t: { name, item, prem, rows: [{ item, label, qty, price, city, how }], station, journals: { item, label, n, price, city, how } | null,
//      focus, plan: { crafts, items, mat, station, jBuy, jSell, revenue, left, profit, focus, price, sellCity, sellHow, craftCity, est } }
// Prices are before order fees: the tracker adds those itself.
// -> { run, entries }: the planned buys filled in (marked as from the plan until you change them).
export function runFromTrip(t, now = Date.now()) {
  const prem = t.prem !== false;
  const run = cleanRun({ id: newId(), name: t.name, item: t.item, created: now, done: false, note: '', plan: t.plan && { ...t.plan, prem } });
  const ids = new Set([run.id]);
  const add = (kind, o) => cleanEntry({ id: newId(), run: run.id, at: now, kind, prem, plan: true, ...o }, ids);
  const entries = [];
  for (const r of t.rows || []) if (r.qty > 0) entries.push(add('buyMat', { item: r.item, label: r.label, qty: r.qty, price: r.price, city: r.city, how: r.how }));
  if (t.journals && t.journals.n > 0) entries.push(add('buyJournal', { item: t.journals.item, label: t.journals.label, qty: t.journals.n, price: t.journals.price, city: t.journals.city, how: t.journals.how === 'order' ? 'order' : 'now' }));
  if (t.station > 0) entries.push(add('station', { label: '', qty: 1, price: t.station, city: t.plan && t.plan.craftCity && CITIES.includes(t.plan.craftCity) ? t.plan.craftCity : '' }));
  if (t.focus > 0) entries.push(add('focus', { label: '', qty: t.focus }));
  return { run, entries: entries.filter(Boolean) };
}

/* ---------- from the game (Albion Crafter Link) ---------- */

// The Link (a small program next to the game) reports your market buys and sales:
// { uid, at, type: 'buy' | 'sell', how: 'now' | 'order' | 'listed', item, qty, price (silver each, before tax and fees), city, demo }
// how 'listed' (sales only): a sell order you put up, still waiting to sell.
export const DEMO_RUN = 'Link demo';
const UID = /^[A-Za-z0-9_.:-]{1,80}$/;
export function cleanGameEvent(v) {
  if (!isObj(v) || typeof v.uid !== 'string' || !UID.test(v.uid) || (v.type !== 'buy' && v.type !== 'sell') || (v.how !== 'now' && v.how !== 'order' && !(v.how === 'listed' && v.type === 'sell'))) return null;
  if (typeof v.item !== 'string' || !ITEM.test(v.item)) return null;
  const qty = num(v.qty, MAX_QTY), price = num(v.price, MAX_MONEY);
  if (!(qty > 0) || !(price > 0)) return null;
  return { uid: v.uid, at: validTime(v.at) ? v.at : Date.now(), type: v.type, how: v.how, item: v.item, qty, price, city: CITIES.includes(v.city) ? v.city : '', demo: v.demo === true };
}

const EMPTY_JOURNAL = /_JOURNAL_[A-Z_]+_EMPTY$/, FULL_JOURNAL = /_JOURNAL_[A-Z_]+_FULL$/;

// Where a buy or sale from the game goes, and the entry for it:
//   buy:  the newest open run that plans to buy that item (its planned line shrinks by what you bought),
//         else one that already bought it; empty journals the same way
//   sell: the newest open run crafting that item; full journals to the run that bought them empty;
//         a material a run bought, as leftovers sold; else a sale of a craft with no run
// Anything else goes in the ledger with no run. Demo trades from the Link go to their own run.
// -> { db, entry, run } (db is a new object; the one passed in is left as it was) or null if it can't be added.
export function fromGame(db, raw, { premium = true, now = Date.now() } = {}) {
  const ev = cleanGameEvent(raw);
  if (!ev || db.entries.length >= MAX_ENTRIES) return null;
  const runs = db.runs.slice(), entries = db.entries.slice();
  const open = runs.filter(r => !r.done).sort((a, b) => b.created - a.created);
  const has = (r, f) => entries.some(e => e.run === r.id && f(e));
  let run = null, kind;
  if (ev.demo) {
    run = open.find(r => r.name === DEMO_RUN) || null;
    if (!run) {
      if (runs.length >= MAX_RUNS) return null;
      run = cleanRun({ id: newId(), name: DEMO_RUN, item: 'T4_MAIN_SWORD', created: now, note: 'Made-up trades from Albion Crafter Link in demo mode. Delete this run when you are done.' });
      runs.push(run);
    }
  }
  if (ev.type === 'buy') {
    kind = EMPTY_JOURNAL.test(ev.item) ? 'buyJournal' : 'buyMat';
    run = run || open.find(r => has(r, e => e.plan && e.kind === kind && e.item === ev.item)) || open.find(r => has(r, e => e.kind === kind && e.item === ev.item)) || null;
  } else if (FULL_JOURNAL.test(ev.item)) {
    kind = 'sellJournal';
    const empty = ev.item.replace(/_FULL$/, '_EMPTY');
    run = run || open.find(r => has(r, e => e.kind === 'buyJournal' && e.item === empty)) || null;
  } else {
    const craft = run ? (run.item === ev.item ? run : null) : open.find(r => r.item === ev.item);
    const mat = !craft && !ev.demo ? open.find(r => has(r, e => e.kind === 'buyMat' && e.item === ev.item)) : null;
    kind = mat ? 'sellMat' : 'sellCraft';
    run = run || craft || mat || null;
  }
  // A planned line for this buy: what's still to buy shrinks, and it goes once it's all bought
  if (run && ev.type === 'buy') {
    let left = ev.qty;
    for (let i = 0; i < entries.length && left > 0; i++) {
      const e = entries[i];
      if (e.run !== run.id || !e.plan || e.kind !== kind || e.item !== ev.item) continue;
      const take = Math.min(e.qty, left);
      left -= take;
      entries[i] = { ...e, qty: e.qty - take };
    }
    for (let i = entries.length - 1; i >= 0; i--) if (entries[i].plan && entries[i].qty <= 0) entries.splice(i, 1);
  }
  // A sell order that filled: what you listed of that item is that much smaller, and goes once it's all sold.
  // The run's listing comes first; a sale with no run of its own goes to the run that listed it.
  if (ev.type === 'sell' && ev.how === 'order') {
    const near = e => e.how === 'listed' && e.item === ev.item && (!e.city || !ev.city || e.city === ev.city);
    const order = entries.map((e, i) => i).filter(i => near(entries[i]))
      .sort((a, b) => (run ? (entries[b].run === run.id) - (entries[a].run === run.id) : 0) || entries[a].at - entries[b].at);
    if (!run && order.length && !ev.demo) {
      const r = open.find(x => x.id === entries[order[0]].run);
      if (r) { run = r; kind = entries[order[0]].kind; }
    }
    let left = ev.qty;
    for (const i of order) {
      if (left <= 0) break;
      const e = entries[i];
      if (run && e.run && e.run !== run.id) continue;
      const take = Math.min(e.qty, left);
      left -= take;
      entries[i] = { ...e, qty: e.qty - take };
    }
    for (let i = entries.length - 1; i >= 0; i--) if (entries[i].how === 'listed' && entries[i].qty <= 0) entries.splice(i, 1);
  }
  // A sell order you put up and already wrote in by hand (same item and amount): that entry is the one
  if (ev.how === 'listed') {
    const i = entries.findIndex(e => e.how === 'listed' && !e.game && e.item === ev.item && e.qty === ev.qty && (!e.city || !ev.city || e.city === ev.city)
      && (!run || !e.run || e.run === run.id));
    if (i >= 0) {
      entries[i] = { ...entries[i], game: true, price: ev.price, city: entries[i].city || ev.city };
      return { db: { ...db, runs, entries }, entry: entries[i], run: runs.find(r => r.id === entries[i].run) || null };
    }
  }
  const ids = new Set(runs.map(r => r.id));
  const entry = cleanEntry({ id: newId(), run: run ? run.id : null, at: ev.at, kind, item: ev.item, label: '', qty: ev.qty, price: ev.price, city: ev.city, how: ev.how,
    prem: run && run.plan ? run.plan.prem : premium, plan: false, game: true }, ids);
  if (!entry) return null;
  entries.push(entry);
  return { db: { ...db, runs, entries }, entry, run };
}
