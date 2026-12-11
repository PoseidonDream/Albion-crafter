// Tests for the Tracker's maths and its saved data. Run: node --test tools/test-tracker.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/ledger.js';
import * as C from '../js/calc.js';

const store = new Map();
const mem = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
const id = n => 'test' + String(n).padStart(4, '0');
const at = new Date(2026, 11, 9, 15, 30).getTime();
const E = o => ({ id: id(Math.random() * 1e4 | 0), run: null, at, item: null, label: '', qty: 1, price: 0, city: '', how: '', prem: true, plan: false, ...o });

test('same fee and tax as the calculator', () => {
  assert.equal(L.SETUP_FEE, C.SETUP_FEE);
  assert.equal(L.taxRate(true), C.tax({ premium: true }));
  assert.equal(L.taxRate(false), C.tax({ premium: false }));
  for (const c of C.SELL_MARKETS) assert.ok(L.CITIES.includes(c));
});

test('money: buy now, buy order, sell order, sell now, not on the market', () => {
  assert.deepEqual(L.money(E({ kind: 'buyMat', qty: 10, price: 100, how: 'now' })), { gross: 1000, setup: 0, tax: 0, net: -1000 });
  assert.deepEqual(L.money(E({ kind: 'buyMat', qty: 10, price: 100, how: 'order' })), { gross: 1000, setup: 25, tax: 0, net: -1025 });
  // sell order: 2.5% setup + 4% tax with Premium, 8% without
  assert.deepEqual(L.money(E({ kind: 'sellCraft', qty: 2, price: 1000, how: 'order' })), { gross: 2000, setup: 50, tax: 80, net: 1870 });
  assert.deepEqual(L.money(E({ kind: 'sellCraft', qty: 2, price: 1000, how: 'order', prem: false })), { gross: 2000, setup: 50, tax: 160, net: 1790 });
  assert.deepEqual(L.money(E({ kind: 'sellCraft', qty: 2, price: 1000, how: 'now' })), { gross: 2000, setup: 0, tax: 80, net: 1920 });
  // not traded on the market: no fees either way
  assert.deepEqual(L.money(E({ kind: 'sellCraft', qty: 2, price: 1000, how: '' })), { gross: 2000, setup: 0, tax: 0, net: 2000 });
  assert.deepEqual(L.money(E({ kind: 'transport', qty: 1, price: 5000, how: 'order' })), { gross: 5000, setup: 0, tax: 0, net: -5000 });
  assert.deepEqual(L.money(E({ kind: 'focus', qty: 3000, price: 99 })), { gross: 0, setup: 0, tax: 0, net: 0 });
  // the calculator's sale after tax matches
  const net = 1000 * (1 - C.tax({ premium: true }) - C.SETUP_FEE);
  assert.ok(Math.abs(L.money(E({ kind: 'sellCraft', qty: 1, price: 1000, how: 'order' })).net - net) < 1e-9);
});

test('totals by category, fees on their own, focus and silver per focus', () => {
  const t = L.totals([
    E({ kind: 'buyMat', qty: 100, price: 50, how: 'order' }),     // 5000 + 125 fee
    E({ kind: 'buyJournal', qty: 2, price: 1000, how: 'now' }),   // 2000
    E({ kind: 'station', price: 700 }),
    E({ kind: 'transport', price: 300 }),
    E({ kind: 'lost', qty: 1, price: 1000 }),
    E({ kind: 'repair', price: 200 }),
    E({ kind: 'focus', qty: 4000 }),
    E({ kind: 'sellCraft', qty: 5, price: 3000, how: 'order' }),  // 15000 - 375 - 600
    E({ kind: 'sellJournal', qty: 2, price: 2000, how: 'now' }),  // 4000 - 160
    E({ kind: 'otherIn', price: 100 })
  ]);
  assert.equal(t.n, 10);
  assert.equal(t.spent, 5000 + 2000 + 700 + 300 + 1000 + 200);
  assert.equal(t.got, 15000 + 4000 + 100);
  assert.equal(t.fees, 125 + 375 + 600 + 160);
  assert.equal(t.net, t.got - t.spent - t.fees);
  assert.equal(t.focus, 4000);
  assert.equal(t.perFocus, t.net / 4000);
  assert.deepEqual(t.cats.transport, { out: 1300, in: 0 });
  assert.deepEqual(t.cats.journal, { out: 2000, in: 4000 });
  assert.deepEqual(t.cats.fees, { out: t.fees, in: 0 });
  assert.equal(L.totals([]).perFocus, null);
});

test('ledger: days newest first, items and runs, periods', () => {
  const day = (d, h = 12) => new Date(2026, 11, d, h).getTime();
  const list = [
    E({ kind: 'buyMat', item: 'T4_PLANKS', label: 'Pine Planks', qty: 10, price: 10, at: day(1), run: 'a' }),
    E({ kind: 'buyMat', item: 'T4_PLANKS', label: 'Pine Planks', qty: 10, price: 10, at: day(3, 23), run: 'a' }),
    E({ kind: 'transport', label: 'Mount', price: 50, at: day(3, 1) }),
    E({ kind: 'sellCraft', item: 'T4_BAG', label: 'Bag', qty: 1, price: 900, how: 'now', at: day(9), run: 'b' })
  ];
  const days = L.group(list, 'day');
  assert.deepEqual(days.map(g => g.key), ['2026-12-09', '2026-12-03', '2026-12-01']);
  assert.equal(days[1].list.length, 2);
  assert.equal(days[1].t.spent, 150);
  const items = L.group(list, 'item');
  assert.deepEqual(items.map(g => g.key), ['T4_BAG', 'T4_PLANKS', 'mount']);
  assert.deepEqual(L.group(list, 'run').map(g => g.key).sort(), ['', 'a', 'b']);
  const now = day(9, 18);
  assert.equal(L.inPeriod(list, 'today', now).length, 1);
  assert.equal(L.inPeriod(list, '7', now).length, 3);
  assert.equal(L.inPeriod(list, 'month', now).length, 4);
  assert.equal(L.inPeriod(list, 'all', now).length, 4);
  assert.equal(L.dayKey(day(3, 23)), '2026-12-03');
  assert.equal(L.dayKey(L.fromDay('2026-12-03')), '2026-12-03');
  assert.equal(L.dayKey(L.fromDay('2026-12-05', day(3, 23))), '2026-12-05');
  assert.equal(L.fromDay('3 Dec'), null);
});

test('typing amounts: separators, k and m, nothing else', () => {
  const cases = { '12345': 12345, '12,345': 12345, '12.345.678': 12345678, '1.5': 1.5, '1,5': 1.5, '250k': 250000, '1.5m': 1500000,
    '1,5M': 1500000, ' 2 000 ': 2000, '1,250k': 1250000, '0': 0, '.5k': 500 };
  for (const [s, n] of Object.entries(cases)) assert.equal(L.parseAmount(s), n, s);
  for (const s of ['', 'abc', '-5', '1e5', '5x', '1,2,3', 'Infinity', '9999999m', '1..2']) assert.ok(Number.isNaN(L.parseAmount(s)), s);
  assert.equal(L.parseAmount(42), 42);
  assert.ok(Number.isNaN(L.parseAmount(-1)));
});

test('planned against real', () => {
  const plan = { mat: 5000, station: 700, jBuy: 2000, jSell: 3800, revenue: 14000, left: 100, profit: 10200 };
  const c = L.compare(plan, [
    E({ kind: 'buyMat', qty: 100, price: 48, how: 'now' }),        // 4800: 200 better
    E({ kind: 'station', price: 700 }),
    E({ kind: 'transport', price: 500 }),                          // not in the estimate
    E({ kind: 'sellCraft', qty: 5, price: 3000, how: 'order' })    // 14025: 25 better
  ]);
  const by = Object.fromEntries(c.rows.map(r => [r.key, r]));
  assert.equal(by.mat.real, 4800); assert.equal(by.mat.better, 200);
  assert.equal(by.transport.plan, null); assert.equal(by.transport.better, -500);
  assert.equal(by.revenue.real, 14025); assert.equal(by.revenue.better, 25);
  assert.equal(by.jBuy.real, 0); assert.equal(by.jBuy.better, 2000);
  assert.equal(c.profit.real, 14025 - 4800 - 700 - 500);
  assert.equal(c.profit.better, c.profit.real - 10200);
  assert.ok(!('other' in by)); // nothing planned or spent there: no line
});

test('what the rest comes to at the planned price', () => {
  const plan = { items: 10, price: 1000, sellHow: 'order', prem: true };
  const list = [E({ kind: 'buyMat', qty: 1, price: 5000, how: 'now' }), E({ kind: 'sellCraft', qty: 4, price: 1100, how: 'order' })];
  const p = L.projected(plan, list);
  assert.equal(p.left, 6);
  assert.ok(Math.abs(p.each - 1000 * (1 - 0.04 - 0.025)) < 1e-9);
  assert.ok(Math.abs(p.net - (L.totals(list).net + 6 * p.each)) < 1e-9);
  assert.ok(L.projected({ ...plan, sellHow: 'now', prem: false }, list).each - 920 < 1e-9);
  assert.equal(L.projected({ ...plan, items: 4 }, list), null);   // all sold
  assert.equal(L.projected({ ...plan, price: 0 }, list), null);
  assert.equal(L.projected(null, list), null);
});

test('saved data: checked field by field, nothing onto Object.prototype', () => {
  const raw = {
    runs: [
      { id: 'run0001', name: '<b>Bags</b>\u0000', item: 'T4_BAG', created: at, done: true, plan: { mat: 5, profit: -3, sellCity: 'Nowhere', evil: 1 }, extra: 'x' },
      { id: 'run0001', name: 'dupe' }, { id: '__proto__' }, { id: 'BAD ID' }, null, 'x'
    ],
    entries: [
      { id: 'ent0001', run: 'run0001', at, kind: 'sellCraft', item: 'T4_BAG', label: 'x'.repeat(500), qty: 2, price: 100, city: 'Lymhurst', how: 'order', prem: false },
      { id: 'ent0002', run: 'nope', at: 'yesterday', kind: 'buyMat', qty: -5, price: 1e20, city: '<img>', how: 'steal', item: 'a b' },
      { id: 'ent0003', kind: '__proto__' }, { id: 'ent0004', kind: 'constructor' }, { id: 'ent0005', kind: 'toString' },
      { id: 'ent0006', kind: 'focus', qty: 100, price: 50, city: 'Lymhurst' }, { id: 'ent0006', kind: 'focus' },
      JSON.parse('{"id":"ent0007","kind":"station","__proto__":{"polluted":1}}')
    ],
    backup: 'soon'
  };
  const db = L.clean(raw);
  assert.equal(db.runs.length, 1);
  assert.equal(db.runs[0].name, '<b>Bags</b>');           // text is escaped where it's shown, not here
  assert.deepEqual(Object.keys(db.runs[0]).sort(), ['created', 'done', 'id', 'item', 'name', 'note', 'plan']);
  assert.deepEqual(Object.keys(db.runs[0].plan).sort(), ['craftCity', 'crafts', 'est', 'focus', 'items', 'jBuy', 'jSell', 'left', 'mat', 'prem', 'price', 'profit', 'revenue', 'sellCity', 'sellHow', 'station']);
  assert.equal(db.runs[0].plan.sellCity, ''); assert.equal(db.runs[0].plan.profit, -3); assert.ok(!('evil' in db.runs[0].plan));
  assert.deepEqual(db.entries.map(e => e.id), ['ent0001', 'ent0002', 'ent0006', 'ent0007']);
  const [a, b, f] = db.entries;
  assert.equal(a.label.length, 80); assert.equal(a.run, 'run0001'); assert.equal(a.prem, false);
  assert.equal(b.run, null); assert.equal(b.qty, 0); assert.equal(b.price, 0); assert.equal(b.city, ''); assert.equal(b.how, ''); assert.equal(b.item, null);
  assert.ok(Number.isFinite(b.at));
  assert.equal(f.price, 0); assert.equal(f.city, ''); // focus has no price or city
  assert.equal({}.polluted, undefined);
  assert.equal(db.backup, null);
  assert.deepEqual(L.clean('nonsense'), { runs: [], entries: [], backup: null });
  assert.deepEqual(L.clean([1, 2]), { runs: [], entries: [], backup: null });
});

test('save, load, backup file, merge, limits', () => {
  const db = L.clean({ runs: [{ id: 'run0001', name: 'A' }], entries: [{ id: 'ent0001', run: 'run0001', kind: 'station', qty: 1, price: 5 }] });
  assert.ok(L.save(db, mem));
  assert.deepEqual(L.load(mem), db);
  store.set(L.KEY, '{not json');
  assert.deepEqual(L.load(mem), { runs: [], entries: [], backup: null });
  assert.equal(L.save(db, { setItem() { throw new Error('full'); } }), false);

  const file = L.toFile(db);
  const back = L.fromFile(file);
  assert.deepEqual(back.db.runs, db.runs); assert.deepEqual(back.db.entries, db.entries);
  assert.ok(back.exported > 0);
  assert.equal(L.fromFile('{"runs":[],"entries":[]}').error, 'not a backup');
  assert.equal(L.fromFile('<html>').error, 'not a backup');
  assert.equal(L.fromFile('x'.repeat(L.MAX_FILE + 1)).error, 'too big');

  const other = L.clean({ runs: [{ id: 'run0001', name: 'changed' }, { id: 'run0002', name: 'B' }], entries: [{ id: 'ent0002', run: 'run0002', kind: 'repair', price: 9 }] });
  const m = L.merge(db, other);
  assert.equal(m.runs, 1); assert.equal(m.entries, 1);
  assert.equal(m.db.runs.find(r => r.id === 'run0001').name, 'A'); // what's here stays
  assert.equal(m.db.entries.find(e => e.id === 'ent0002').run, 'run0002');

  const many = L.clean({ entries: Array.from({ length: L.MAX_ENTRIES + 5 }, (_, i) => ({ id: 'e' + String(i).padStart(7, '0'), kind: 'station' })) });
  assert.equal(many.entries.length, L.MAX_ENTRIES);
});

test('spreadsheet: formulas neutralised, numbers kept', () => {
  const csv = L.toCsv([E({ kind: 'otherIn', label: '=HYPERLINK("http://x")', price: 1234.567 })], () => '+run', e => e.label);
  const row = csv.split('\r\n')[1];
  assert.ok(row.includes(`"'=HYPERLINK(""http://x"")"`));
  assert.ok(row.includes("'+run"));
  assert.ok(row.endsWith(',1234.57,0,1234.57'));
});

test('a run from the crafting page', () => {
  const { run, entries } = L.runFromTrip({
    name: 'Bag 4.0 × 10', item: 'T4_BAG', prem: true,
    rows: [{ item: 'T4_CLOTH', label: 'Simple Cloth', qty: 80, price: 120, city: 'Lymhurst', how: 'order' },
      { item: 'T4_LEATHER', label: 'Worked Leather', qty: 0, price: 1, city: 'Martlock', how: 'now' },
      { item: 'T4_LEATHER', label: 'Worked Leather', qty: 80, price: 150, city: 'Hideout?', how: '' }],
    station: 1200, journals: { item: 'T4_JOURNAL_TOOLMAKER_EMPTY', label: 'Journal', n: 2, price: 900, city: 'Martlock', how: 'order' }, focus: 0,
    plan: { crafts: 10, items: 10, mat: 21600, station: 1200, jBuy: 1800, jSell: 3000, revenue: 40000, left: 50, profit: 19450, sellCity: 'Martlock', sellHow: 'order', craftCity: 'Martlock' }
  }, at);
  assert.equal(run.name, 'Bag 4.0 × 10'); assert.equal(run.item, 'T4_BAG'); assert.equal(run.plan.profit, 19450); assert.equal(run.created, at);
  assert.equal(run.plan.prem, true);
  assert.deepEqual(entries.map(e => e.kind), ['buyMat', 'buyMat', 'buyJournal', 'station']); // nothing to buy: no line
  assert.ok(entries.every(e => e.run === run.id && e.plan && e.at === at));
  assert.equal(entries[1].city, ''); assert.equal(entries[1].how, '');
  assert.equal(entries[3].city, 'Martlock');
  assert.equal(entries[2].how, 'order');
  assert.equal(run.plan.est, true);
  assert.equal(L.runFromTrip({ name: 'x', plan: { est: false } }).run.plan.est, false);
  assert.equal(new Set(entries.map(e => e.id)).size, entries.length);
  assert.equal(L.totals(entries).spent, 80 * 120 + 80 * 150 + 1800 + 1200);
  assert.equal(L.totals(entries).fees, 80 * 120 * 0.025 + 1800 * 0.025);
});

test('from the game: only good trades from the Link are read', () => {
  const ok = { uid: 'mail-71', at, type: 'sell', how: 'order', item: 'T6_2H_BOW@1', qty: 3, price: 50000, city: 'Caerleon' };
  assert.deepEqual(L.cleanGameEvent(ok), { ...ok, demo: false });
  for (const bad of [null, [], 'x', { ...ok, uid: '<b>' }, { ...ok, uid: '' }, { ...ok, type: 'steal' }, { ...ok, how: 'later' }, { ...ok, item: 'T4_BAG"><img>' },
    { ...ok, qty: 0 }, { ...ok, qty: -1 }, { ...ok, price: NaN }, { ...ok, price: '5' }, { ...ok, qty: 1e12 }]) assert.equal(L.cleanGameEvent(bad), null, JSON.stringify(bad));
  assert.equal(L.cleanGameEvent({ ...ok, how: 'listed' }).how, 'listed');
  assert.equal(L.cleanGameEvent({ ...ok, type: 'buy', how: 'listed' }), null);
  assert.equal(L.cleanGameEvent({ ...ok, city: 'Atlantis' }).city, '');
  assert.equal(L.cleanGameEvent({ ...ok, __proto__: { polluted: 1 } }).polluted, undefined);
});

test('from the game: buys fill the run that planned them, sales go to the run crafting the item', () => {
  const trip = L.runFromTrip({
    name: 'Broadsword', item: 'T4_MAIN_SWORD', prem: false,
    rows: [{ item: 'T4_METALBAR', label: '', qty: 32, price: 140, city: 'Martlock', how: 'now' }, { item: 'T4_LEATHER', label: '', qty: 16, price: 180, city: 'Martlock', how: 'order' }],
    journals: { item: 'T4_JOURNAL_WARRIOR_EMPTY', label: '', n: 2, price: 900, city: 'Martlock', how: 'now' }, station: 500,
    plan: { crafts: 2, items: 2, price: 11000, profit: 3000, est: true }
  }, at);
  const older = L.cleanRun({ id: 'oldrun01', name: 'Old', item: 'T4_MAIN_SWORD', created: at - 864e5 });
  const doneRun = L.cleanRun({ id: 'donerun1', name: 'Done', item: 'T4_METALBAR', created: at + 1, done: true });
  let db = { runs: [older, trip.run, doneRun], entries: trip.entries, backup: null };
  const ev = o => ({ uid: 'u' + Math.random().toString(36).slice(2, 8), at: at + 1000, how: 'now', city: 'Martlock', ...o });
  const planned = (d, item) => d.entries.filter(e => e.plan && e.item === item);

  // Part of the planned bars: the planned line shrinks, the real buy is in the run
  let r = L.fromGame(db, ev({ type: 'buy', item: 'T4_METALBAR', qty: 20, price: 141 }), { premium: true });
  assert.equal(r.run.id, trip.run.id);
  assert.deepEqual([r.entry.kind, r.entry.qty, r.entry.price, r.entry.how, r.entry.game, r.entry.plan, r.entry.prem], ['buyMat', 20, 141, 'now', true, false, false]);
  assert.equal(planned(r.db, 'T4_METALBAR')[0].qty, 12);
  assert.equal(db.entries.length, trip.entries.length, 'the db passed in is left as it was');
  db = r.db;
  // The rest and more: the planned line goes
  db = L.fromGame(db, ev({ type: 'buy', item: 'T4_METALBAR', qty: 15, price: 139 })).db;
  assert.equal(planned(db, 'T4_METALBAR').length, 0);
  assert.equal(db.entries.filter(e => e.item === 'T4_METALBAR' && !e.plan).reduce((a, e) => a + e.qty, 0), 35);
  // Still found once nothing is planned: it already bought bars
  assert.equal(L.fromGame(db, ev({ type: 'buy', item: 'T4_METALBAR', qty: 1, price: 140 })).run.id, trip.run.id);
  // A filled buy order for leather; empty journals
  r = L.fromGame(db, ev({ type: 'buy', how: 'order', item: 'T4_LEATHER', qty: 16, price: 171 }));
  assert.equal(r.run.id, trip.run.id); assert.equal(planned(r.db, 'T4_LEATHER').length, 0); db = r.db;
  r = L.fromGame(db, ev({ type: 'buy', item: 'T4_JOURNAL_WARRIOR_EMPTY', qty: 2, price: 880 }));
  assert.deepEqual([r.entry.kind, r.run.id], ['buyJournal', trip.run.id]); db = r.db;
  // Sales: the craft to the newest open run crafting it, full journals to the run that bought them, leftover bars as leftovers
  r = L.fromGame(db, ev({ type: 'sell', how: 'order', item: 'T4_MAIN_SWORD', qty: 1, price: 11500 }));
  assert.deepEqual([r.entry.kind, r.run.id, r.entry.how], ['sellCraft', trip.run.id, 'order']); db = r.db;
  r = L.fromGame(db, ev({ type: 'sell', item: 'T4_JOURNAL_WARRIOR_FULL', qty: 2, price: 9000 }));
  assert.deepEqual([r.entry.kind, r.run.id], ['sellJournal', trip.run.id]); db = r.db;
  r = L.fromGame(db, ev({ type: 'sell', item: 'T4_METALBAR', qty: 3, price: 150 }));
  assert.deepEqual([r.entry.kind, r.run.id], ['sellMat', trip.run.id]);
  // Nothing open uses it: the ledger, no run (a done run isn't filled)
  r = L.fromGame(db, ev({ type: 'buy', item: 'T8_ORE@3', qty: 5, price: 9000, city: 'Atlantis' }));
  assert.deepEqual([r.run, r.entry.run, r.entry.kind, r.entry.city, r.entry.prem], [null, null, 'buyMat', '', true]);
  r = L.fromGame(db, ev({ type: 'sell', item: 'T5_BAG', qty: 1, price: 4000 }), { premium: false });
  assert.deepEqual([r.run, r.entry.kind, r.entry.prem], [null, 'sellCraft', false]);
  // When the newest run is done, the older open one crafting the item gets the sale
  db.runs = db.runs.map(x => (x.id === trip.run.id ? { ...x, done: true } : x));
  assert.equal(L.fromGame(db, ev({ type: 'sell', item: 'T4_MAIN_SWORD', qty: 1, price: 1 })).run.id, 'oldrun01');
  // Totals count it: 1 sword sold with a sell order, no Premium in this run
  const t = L.totals(L.fromGame({ runs: [], entries: [] }, ev({ type: 'sell', how: 'order', item: 'T4_BAG', qty: 1, price: 1000 }), { premium: false }).db.entries);
  assert.equal(t.net, 1000 - 25 - 80);
  // Bad trades and a full tracker add nothing
  assert.equal(L.fromGame(db, { ...ev({ type: 'buy', item: 'T4_BAG', qty: 1, price: 1 }), item: '<x>' }), null);
  assert.equal(L.fromGame({ runs: [], entries: new Array(L.MAX_ENTRIES).fill(null) }, ev({ type: 'buy', item: 'T4_BAG', qty: 1, price: 1 })), null);
  // Saved and read back with the game mark
  assert.equal(L.clean({ runs: db.runs, entries: db.entries }).entries.filter(e => e.game).length, db.entries.filter(e => e.game).length);
});

test('from the game: demo trades go to their own run', () => {
  const trip = L.runFromTrip({ name: 'Broadsword', item: 'T4_MAIN_SWORD', rows: [{ item: 'T4_METALBAR', qty: 32, price: 140, city: 'Martlock', how: 'now' }] }, at);
  let db = { runs: [trip.run], entries: trip.entries, backup: null };
  let r = L.fromGame(db, { uid: 'buy-1', at, type: 'buy', how: 'now', item: 'T4_METALBAR', qty: 32, price: 141, demo: true }, { now: at + 5 });
  assert.equal(r.run.name, L.DEMO_RUN); assert.notEqual(r.run.id, trip.run.id);
  assert.equal(r.db.entries.filter(e => e.plan && e.item === 'T4_METALBAR')[0].qty, 32, 'the real run is untouched');
  db = r.db;
  r = L.fromGame(db, { uid: 'mail-2', at, type: 'sell', how: 'order', item: 'T4_MAIN_SWORD', qty: 1, price: 11500, demo: true });
  assert.equal(r.run.name, L.DEMO_RUN); assert.equal(r.db.runs.filter(x => x.name === L.DEMO_RUN).length, 1);
  assert.equal(r.entry.kind, 'sellCraft');
});

test('sell orders still listed: setup fee now, the sale when it sells', () => {
  const listed = E({ kind: 'sellCraft', item: 'T4_MAIN_SWORD', qty: 3, price: 10000, how: 'listed', city: 'Martlock' });
  const m = L.money(listed);
  assert.deepEqual([m.gross, m.setup, m.tax, m.net, m.listed], [0, 750, 0, -750, true]);
  assert.ok(Math.abs(m.waiting - 30000 * 0.96) < 1e-9);
  assert.equal(L.money({ ...listed, prem: false }).waiting, 30000 * 0.92);
  // Only sales can be listed; anything else drops it
  assert.equal(L.cleanEntry(listed, new Set()).how, 'listed');
  assert.equal(L.cleanEntry({ ...listed, kind: 'buyMat' }, new Set()).how, '');
  assert.equal(L.cleanEntry({ ...listed, kind: 'otherIn' }, new Set()).how, '');
  // Totals: the fee counts, the sale doesn't yet
  const buy = E({ kind: 'buyMat', qty: 1, price: 20000, how: 'now' });
  const t = L.totals([buy, listed]);
  assert.deepEqual([t.got, t.fees, t.net, t.listedQty], [0, 750, -20750, 3]);
  assert.ok(Math.abs(t.listed - 28800) < 1e-9);
  assert.equal(L.soldCount([listed]), 0);
  assert.equal(L.listedCount([listed]), 3);
  // Projection: listed at its price, the rest at the plan's
  const p = L.projected({ items: 5, price: 9000, sellHow: 'order', prem: true }, [buy, listed]);
  assert.equal(p.left, 2);
  assert.ok(Math.abs(p.net - (-20750 + 28800 + 2 * 9000 * (1 - 0.04 - 0.025))) < 1e-6);
  const noPlan = L.projected(null, [buy, listed]);
  assert.equal(noPlan.left, 0);
  assert.ok(Math.abs(noPlan.net - (-20750 + 28800)) < 1e-6);
  // Some sold: fees stay the same in all, the sold part pays tax
  let es = L.sellListed([buy, listed], listed.id, 2, at + 1);
  const sold = es.find(e => e.how === 'order'), still = es.find(e => e.how === 'listed');
  assert.deepEqual([sold.qty, still.qty, sold.price, sold.at], [2, 1, 10000, at + 1]);
  const t2 = L.totals(es);
  assert.ok(Math.abs(t2.fees - (750 + 20000 * 0.04)) < 1e-9);
  assert.equal(L.soldCount(es), 2);
  // All sold
  es = L.sellListed(es, still.id, 0, at + 2);
  assert.equal(es.filter(e => e.how === 'listed').length, 0);
  assert.equal(L.soldCount(es), 3);
  assert.equal(L.sellListed(es, buy.id, 1), null);
});

test('from the game: a sell order that fills takes from what was listed', () => {
  const run = L.cleanRun({ id: 'listrun1', name: 'Swords', item: 'T4_MAIN_SWORD', created: at });
  const other = L.cleanRun({ id: 'otherrun', name: 'Older swords', item: 'T5_MAIN_SWORD', created: at - 1 });
  const l1 = L.cleanEntry({ id: 'listed01', run: run.id, at, kind: 'sellCraft', item: 'T4_MAIN_SWORD', qty: 3, price: 10000, city: 'Martlock', how: 'listed' }, new Set([run.id]));
  const l2 = L.cleanEntry({ id: 'listed02', run: other.id, at, kind: 'sellCraft', item: 'T5_MAIN_SWORD', qty: 2, price: 30000, city: 'Lymhurst', how: 'listed' }, new Set([other.id]));
  let db = { runs: [run, other], entries: [l1, l2], backup: null };
  const ev = o => ({ uid: 'u' + Math.random().toString(36).slice(2, 8), at: at + 1000, type: 'sell', how: 'order', city: 'Martlock', ...o });
  let r = L.fromGame(db, ev({ item: 'T4_MAIN_SWORD', qty: 2, price: 10000 }));
  assert.equal(r.run.id, run.id);
  assert.equal(r.db.entries.find(e => e.id === 'listed01').qty, 1);
  assert.deepEqual([r.entry.how, r.entry.qty], ['order', 2]);
  db = r.db;
  r = L.fromGame(db, ev({ item: 'T4_MAIN_SWORD', qty: 1, price: 10000 }));
  assert.equal(r.db.entries.some(e => e.id === 'listed01'), false, 'all sold: the listing goes');
  // Sold now doesn't touch listings; another city's sale doesn't either
  r = L.fromGame(r.db, ev({ item: 'T5_MAIN_SWORD', qty: 1, price: 30000, how: 'now', city: 'Lymhurst' }));
  assert.equal(r.db.entries.find(e => e.id === 'listed02').qty, 2);
  r = L.fromGame(r.db, ev({ item: 'T5_MAIN_SWORD', qty: 1, price: 30000, city: 'Martlock' }));
  assert.equal(r.db.entries.find(e => e.id === 'listed02').qty, 2);
  // A sale with no run crafting it goes to the run that listed it
  r = L.fromGame(r.db, ev({ item: 'T5_MAIN_SWORD', qty: 1, price: 31000, city: 'Lymhurst' }));
  assert.equal(r.run.id, other.id);
  assert.equal(r.db.entries.find(e => e.id === 'listed02').qty, 1);
});

test('from the game: a sell order you put up is listed, and shrinks as it fills', () => {
  const run = L.cleanRun({ id: 'bagrun01', name: 'Bags', item: 'T6_BAG', created: at });
  let db = { runs: [run], entries: [], backup: null };
  const ev = o => ({ uid: 'u' + Math.random().toString(36).slice(2, 8), at: at + 1000, type: 'sell', item: 'T6_BAG', city: 'Lymhurst', ...o });
  let r = L.fromGame(db, ev({ uid: 'listed-20', how: 'listed', qty: 3, price: 4000 }));
  assert.deepEqual([r.run.id, r.entry.kind, r.entry.how, r.entry.qty, r.entry.game], ['bagrun01', 'sellCraft', 'listed', 3, true]);
  assert.equal(L.listedCount(r.db.entries), 3); assert.equal(L.soldCount(r.db.entries), 0);
  db = r.db;
  // Two sell: the listing shrinks to one, the sale is recorded
  db = L.fromGame(db, ev({ how: 'order', qty: 2, price: 4000 })).db;
  assert.equal(L.listedCount(db.entries), 1); assert.equal(L.soldCount(db.entries), 2);
  // The last one sells: the listing goes
  db = L.fromGame(db, ev({ how: 'order', qty: 1, price: 4000 })).db;
  assert.equal(db.entries.filter(e => e.how === 'listed').length, 0); assert.equal(L.soldCount(db.entries), 3);
  // Written in by hand already: that entry becomes the game's, not a second one
  const hand = L.cleanEntry({ id: 'ent00099', run: 'bagrun01', at, kind: 'sellCraft', item: 'T6_BAG', qty: 4, price: 3900, city: '', how: 'listed', prem: true }, new Set(['bagrun01']));
  db = { ...db, entries: [...db.entries, hand] };
  r = L.fromGame(db, ev({ uid: 'listed-21', how: 'listed', qty: 4, price: 3950 }));
  assert.equal(r.db.entries.length, db.entries.length);
  assert.deepEqual([r.entry.id, r.entry.game, r.entry.price, r.entry.city], ['ent00099', true, 3950, 'Lymhurst']);
});
