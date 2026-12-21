// Run with: node --test tools/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../js/calc.js';
import * as L from '../js/levels.js';
import * as K from '../js/calcpad.js';
import * as M from '../js/market.js';

const data = JSON.parse(readFileSync(new URL('../data/items.json', import.meta.url), 'utf8'));
const item = id => data.items.find(x => x.id === id);
const S = (o = {}) => ({ ...C.DEFAULTS, ...o });
const near = (a, b, eps = 0.001) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);
const T = Date.parse('2026-11-27T12:00:00Z');
const at = T - 3600e3;

test('return rates match the game', () => {
  const sword = item('T4_MAIN_SWORD'), bar = item('T5_METALBAR');
  let r = C.rates(sword, 'Caerleon', S(), data);          // no sword bonus in Caerleon
  near(r.rN, 0.1525); near(r.rF, 0.4350);
  r = C.rates(sword, 'Lymhurst', S(), data);              // Lymhurst: swords +15%
  near(r.rN, 0.2481); near(r.rF, 0.4792);
  r = C.rates(bar, 'Thetford', S(), data);                // Thetford: ore refining +40%
  near(r.rN, 0.3671); near(r.rF, 0.5392);
  r = C.rates(bar, 'Thetford', S({ daily: 10 }), data);
  near(r.rN, 1 - 1 / 1.68);
});

test('auto picks the bonus city', () => {
  assert.equal(C.craftCityFor(item('T4_MAIN_SWORD'), S(), data), 'Lymhurst');
  assert.equal(C.craftCityFor(item('T5_METALBAR'), S(), data), 'Thetford');
  assert.equal(C.craftCityFor(item('T5_PLANKS'), S(), data), 'Fort Sterling');
  assert.equal(C.craftCityFor(item('T4_POTION_HEAL'), S(), data), 'Brecilien');
  assert.equal(C.craftCityFor(item('T8_MEAL_STEW'), S(), data), 'Caerleon');
  assert.equal(C.craftCityFor(item('T4_MAIN_SWORD'), S({ craftCity: 'Martlock' }), data), 'Martlock');
});

test('focus cost follows Destiny Board levels', () => {
  const sword = item('T4_MAIN_SWORD');
  assert.equal(C.focusCost(sword, S(), data), 1286);
  const s = S({ levels: { sword: { m: 100, s: { MAIN_SWORD: 100 } } } });
  assert.equal(C.fceFor(sword, s, data), 3000 + 25000 + 3000);
  assert.equal(C.focusCost(sword, s, data), Math.round(1286 * Math.pow(0.5, 3.1)));
  // Calibrating from the in-game number reproduces it for the other tiers and enchants
  const fce = C.fceFromGame(sword, 400);
  const cal = S({ fce: { 'sword|MAIN_SWORD': fce } });
  assert.ok(Math.abs(C.focusCost(sword, cal, data) - 400) <= 1);
  const t6 = item('T6_MAIN_SWORD@2');
  assert.equal(C.focusCost(t6, cal, data), Math.round(t6.f * Math.pow(0.5, fce / 10000)));
});

test('profit with and without focus', () => {
  const sword = item('T4_MAIN_SWORD'); // 16 bars + 8 leather
  const m = { prices: {
    T4_METALBAR: { Lymhurst: { s: 100, sd: at, b: 90, bd: at } },
    T4_LEATHER: { Lymhurst: { s: 200, sd: at } },
    T4_MAIN_SWORD: { Lymhurst: { s: 4000, sd: at, b: 3500, bd: at } }
  } };
  const e = C.evaluate(sword, S(), m, data, T);
  assert.equal(e.craftCity, 'Lymhurst');
  const raw = 16 * 100 + 8 * 200;
  near(e.costN, raw * (1 - e.rN));
  near(e.costF, raw * (1 - e.rF));
  near(e.revenueN, 4000 * (1 - 0.04 - 0.025));
  near(e.profitN, e.revenueN - e.costN);
  assert.equal(e.status, e.profitN > 0 ? 'profit' : 'focus');
  near(e.spf, e.profitF / 1286);

  // Instant sell to buy orders: tax only, no setup fee. No premium: 8%.
  const e2 = C.evaluate(sword, S({ sellBasis: 'buyorder', premium: false }), m, data, T);
  near(e2.revenueN, 3500 * 0.92);

  // Buying with buy orders adds the setup fee; leather has no buy order so its listing is used.
  const e3 = C.evaluate(sword, S({ buyMode: 'order' }), m, data, T);
  near(e3.costN, (16 * 90 * 1.025 + 8 * 200) * (1 - e3.rN));

  // Station fee: item value 384 x 0.1125 nutrition x 500 silver per 100 nutrition
  const e4 = C.evaluate(sword, S({ stationFee: 500 }), m, data, T);
  near(e4.fee, 384 * 0.1125 * 5);
  near(e4.profitN, e.profitN - e4.fee);
});

test('missing and stale prices', () => {
  const sword = item('T4_MAIN_SWORD');
  const old = T - 72 * 3600e3;
  const m = { prices: { T4_METALBAR: { Lymhurst: { s: 100, sd: at } }, T4_LEATHER: { Lymhurst: { s: 200, sd: old } },
    T4_MAIN_SWORD: { Lymhurst: { s: 4000, sd: at } } } };
  const e = C.evaluate(sword, S(), m, data, T);
  assert.equal(e.status, 'nodata');
  assert.deepEqual(e.missing, ['T4_LEATHER']);
  const e2 = C.evaluate(sword, S({ maxAge: 0 }), m, data, T);
  assert.equal(e2.priced, true);
  const e3 = C.evaluate(sword, S({ overrides: { T4_LEATHER: 210 } }), m, data, T);
  assert.equal(e3.priced, true);
});

test('artifacts are never returned', () => {
  const it = item('T4_MAIN_SCIMITAR_MORGANA');
  const m = { prices: {
    T4_METALBAR: { Lymhurst: { s: 100, sd: at } }, T4_LEATHER: { Lymhurst: { s: 200, sd: at } },
    T4_ARTEFACT_MAIN_SCIMITAR_MORGANA: { Lymhurst: { s: 10000, sd: at } }, T4_MAIN_SCIMITAR_MORGANA: { Lymhurst: { s: 20000, sd: at } }
  } };
  const e = C.evaluate(it, S(), m, data, T);
  near(e.costN, 3200 * (1 - e.rN) + 10000);
  near(e.costF, 3200 * (1 - e.rF) + 10000);
});

test('best market and cheapest resources', () => {
  const sword = item('T4_MAIN_SWORD');
  const m = { prices: {
    T4_METALBAR: { Lymhurst: { s: 100, sd: at }, Martlock: { s: 80, sd: at } },
    T4_LEATHER: { Lymhurst: { s: 200, sd: at }, Caerleon: { s: 150, sd: at } },
    T4_MAIN_SWORD: { Lymhurst: { s: 4000, sd: at }, 'Black Market': { s: 9000, sd: at, b: 5000, bd: at } }
  } };
  const e = C.evaluate(sword, S({ buyCity: 'cheapest', sellCity: 'best' }), m, data, T);
  assert.equal(e.rows[0].unit.city, 'Martlock');
  assert.equal(e.rows[1].unit.city, 'Caerleon');
  assert.equal(e.sale.city, 'Black Market');   // Black Market sells to buy orders
  assert.equal(e.sale.p, 5000);
});

test('potions make several per craft; butchering returns product', () => {
  const pot = item('T4_POTION_HEAL');
  const m = { prices: { T4_BURDOCK: { Brecilien: { s: 50, sd: at } }, T3_EGG: { Brecilien: { s: 20, sd: at } },
    T4_POTION_HEAL: { Brecilien: { s: 300, sd: at } } } };
  const e = C.evaluate(pot, S(), m, data, T);
  assert.equal(e.amount, 5);
  near(e.revenueN, 5 * 300 * 0.935);

  const meat = item('T6_MEAT');
  const m2 = { prices: { T6_FARM_SHEEP_GROWN: { Caerleon: { s: 5000, sd: at } }, T6_MEAT: { Caerleon: { s: 400, sd: at } } } };
  const e2 = C.evaluate(meat, S({ craftCity: 'Caerleon' }), m2, data, T);
  near(e2.costN, 5000);
  near(e2.outN, 18 * 1.18);
  near(e2.outF, 18 * 1.77);
});

test('batch uses focus first, then normal crafts', () => {
  const sword = item('T4_MAIN_SWORD');
  const m = { prices: { T4_METALBAR: { Lymhurst: { s: 100, sd: at } }, T4_LEATHER: { Lymhurst: { s: 200, sd: at } },
    T4_MAIN_SWORD: { Lymhurst: { s: 4000, sd: at } } } };
  const s = S({ focus: 3000 });
  const e = C.evaluate(sword, s, m, data, T);
  const b = C.batch(e, s, 10, true);
  assert.equal(b.Nf, 2); assert.equal(b.Nn, 8);
  assert.equal(b.focusUsed, 2 * 1286);
  // 10 crafts reuse every craft's returns but the last one's (a no-focus craft), which are left over
  const need = 16 * 10 - 16 * (2 * e.rF + 8 * e.rN - e.rN);
  assert.equal(b.rows[0].buy, Math.ceil(need));
  near(b.rows[0].left, Math.ceil(need) - need + 16 * e.rN);
  near(b.revenue, 10 * e.sale.net);
  // leftovers count at their price, so the batch matches 2 focus crafts + 8 normal ones
  near(b.profit, 2 * e.profitF + 8 * e.profitN, 0.5 * (100 + 200));
  const one = C.batch(e, s, 1, false);
  assert.equal(one.rows[0].buy, 16);                       // the first craft needs the full recipe
  near(one.rows[0].left, 16 * e.rN);
});

test('today\'s plan and the next level', () => {
  const mk = (id, o) => ({ item: { id }, priced: true, outF: 1, outN: 1, ...o });
  const a = mk('A', { fc: 100, profitF: 500, costF: 1000, spf: 5, profitN: 100, costN: 1100, perDay: 20 });
  const b = mk('B', { fc: 50, profitF: 100, costF: 800, spf: 2, profitN: -10, costN: 900, perDay: 50 });
  const c = mk('C', { fc: 0, profitF: null, costF: 0, spf: null, profitN: 300, costN: 1000, perDay: 5 });
  const d = mk('D', { fc: 0, profitF: null, costF: 0, spf: null, profitN: 900, costN: 1000, perDay: null }); // no sales data
  const p = C.dayPlan([a, b, c, d], { focus: 2500, silver: 1e6, days: 1 });
  const by = id => p.picks.find(x => x.e.item.id === id);
  assert.equal(by('A').nf, 20);          // best silver per focus, capped at 20 sold a day (uses 2,000 focus)
  assert.equal(by('B').nf, 10);          // the last 500 focus
  assert.equal(by('C').nn, 5);           // then silver, capped by sales
  assert.equal(by('D'), undefined);      // unknown sales: left out
  assert.equal(p.focus, 2500); near(p.profit, 20 * 500 + 10 * 100 + 5 * 300);
  const tight = C.dayPlan([a, c], { focus: 0, silver: 2500, days: 1 });
  assert.equal(by('A').nn, 0); assert.equal(tight.picks[0].e.item.id, 'C'); assert.equal(tight.picks[0].nn, 2);
  // Next level: own specialization helps this item most, the mastery and the other specs equally
  const sword = item('T4_MAIN_SWORD');
  const g = C.specGains(sword, S({ levels: {} }), data, 10);
  assert.deepEqual(g.map(x => x.what), ['mastery', 'own', 'other']);
  assert.equal(g[0].fcAfter, Math.round(sword.f * Math.pow(0.5, 300 / 10000)));   // 30 x 10
  assert.equal(g[1].fcAfter, Math.round(sword.f * Math.pow(0.5, 2800 / 10000)));  // 250 x 10 + 30 x 10
  assert.equal(g[2].fcAfter, g[0].fcAfter);
  const refined = C.specGains(item('T5_METALBAR'), S({ levels: {} }), data, 10);
  assert.ok(!refined.some(x => x.what === 'mastery'));                 // refining has no mastery level
});

test('journal profit is added per craft', () => {
  const sword = item('T4_MAIN_SWORD');
  assert.deepEqual(sword.j, ['T4_JOURNAL_WARRIOR', 1200, 3600]);
  const m = { prices: {
    T4_METALBAR: { Lymhurst: { s: 100, sd: at } }, T4_LEATHER: { Lymhurst: { s: 200, sd: at } },
    T4_MAIN_SWORD: { Lymhurst: { s: 4000, sd: at } },
    T4_JOURNAL_WARRIOR_EMPTY: { Lymhurst: { s: 1000, sd: at } }, T4_JOURNAL_WARRIOR_FULL: { Lymhurst: { s: 7000, sd: at } }
  } };
  const off = C.evaluate(sword, S({ journals: false }), m, data, T);
  const on = C.evaluate(sword, S(), m, data, T);
  const per = (7000 * 0.935 - 1000) / 3;
  near(on.jv, per);
  near(on.profitN, off.profitN + per);
  near(on.profitF, off.profitF + per);
  const b = C.batch(on, S(), 9, false);
  near(b.journalCount, 3);
  near(b.profit, b.revenue + 9 * per - b.cost + b.leftValue);
  // No journal prices: no journal profit, the craft is still priced
  const m2 = { prices: { ...m.prices, T4_JOURNAL_WARRIOR_FULL: undefined } };
  const e2 = C.evaluate(sword, S(), m2, data, T);
  assert.equal(e2.jv, 0); assert.equal(e2.priced, true);
  // A full journal worth less than an empty one: left out, not counted as a loss
  const m3 = { prices: { ...m.prices, T4_JOURNAL_WARRIOR_FULL: { Lymhurst: { s: 1000, sd: at } } } };
  const e3 = C.evaluate(sword, S(), m3, data, T);
  assert.ok(e3.journal.value < 0); assert.equal(e3.jv, 0); near(e3.profitN, off.profitN);
  // Potions and refining fill no journal
  assert.equal(item('T4_POTION_HEAL').j, undefined);
  assert.equal(item('T5_METALBAR').j, undefined);
});

test('route plan picks the cheapest cities within the stop limit', () => {
  const sword = item('T4_MAIN_SWORD'); // crafted in Lymhurst
  const m = { prices: {
    T4_METALBAR: { Lymhurst: { s: 100, sd: at }, Thetford: { s: 70, sd: at }, Martlock: { s: 90, sd: at } },
    T4_LEATHER: { Lymhurst: { s: 200, sd: at }, Martlock: { s: 150, sd: at }, Thetford: { s: 190, sd: at } },
    T4_MAIN_SWORD: { Lymhurst: { s: 4000, sd: at } }
  } };
  const r0 = C.routePlan(sword, S(), data, m, 0, T);
  assert.deepEqual(r0.plan, { T4_METALBAR: 'Lymhurst', T4_LEATHER: 'Lymhurst' });
  assert.deepEqual(r0.cities, []);
  // One extra city: Martlock (16 bars x 90 + 8 leather x 150) and Thetford (16 x 70 + 8 x 190) both cost 2,640
  const r1 = C.routePlan(sword, S(), data, m, 1, T);
  assert.equal(r1.cities.length, 1);
  assert.ok(Math.abs(r1.cost - 2640 * (1 - 0.2481)) < 1, String(r1.cost));
  const r2 = C.routePlan(sword, S(), data, m, 2, T);
  assert.deepEqual(r2.plan, { T4_METALBAR: 'Thetford', T4_LEATHER: 'Martlock' });
  assert.deepEqual(r2.cities.sort(), ['Martlock', 'Thetford']);
  // The plan feeds evaluate
  const e = C.evaluate(sword, S({ buyPlan: r2.plan }), m, data, T);
  assert.equal(e.rows[0].unit.city, 'Thetford'); assert.equal(e.rows[1].unit.city, 'Martlock');
  // Your own price needs no city
  const r3 = C.routePlan(sword, S({ overrides: { T4_LEATHER: 1 } }), data, m, 1, T);
  assert.deepEqual(r3.plan, { T4_METALBAR: 'Thetford' });
});

test('quick fill sets whole masteries', () => {
  const s = S({ levels: {}, fce: { 'sword|MAIN_SWORD': 9999 } });
  L.fillLines(s, data, ['sword'], 100);
  assert.equal(s.levels.sword.m, 100);
  assert.equal(Object.keys(s.levels.sword.s).length, L.specsOf(data, 'sword').length);
  assert.ok(Object.values(s.levels.sword.s).every(v => v === 100));
  assert.equal(s.fce['sword|MAIN_SWORD'], undefined); // filling replaces an in-game calibration
  const armor = L.linesInGroup(data, L.groupOf(data, 'plate_armor'));
  assert.deepEqual(armor.sort(), ['cloth_armor', 'cloth_helmet', 'cloth_shoes', 'leather_armor', 'leather_helmet', 'leather_shoes', 'plate_armor', 'plate_helmet', 'plate_shoes']);
  L.fillLines(s, data, armor, 250);  // clamps to 100
  assert.equal(s.levels.plate_helmet.m, 100);
  // focus cost with every Swords spec at 100: 30*100 + 250*100 + 30*(8 specs * 100)
  assert.equal(C.fceFor(item('T4_MAIN_SWORD'), s, data), 3000 + 25000 + 30 * 100 * L.specsOf(data, 'sword').length);
  L.clearLines(s, ['sword']);
  assert.equal(s.levels.sword, undefined);
  L.fillLines(s, data, ['plate_armor'], 0);
  assert.equal(s.levels.plate_armor, undefined);
});

test('a link fills in levels', () => {
  const link = L.parseLevelHash(data, '#char=FIVEGUYS&set=refine_ore.T4:100,refine_ore.m:50,potion.m:100,potion.HEAL:38,potion.NOPE:5,food.SOUP:250,junk,furniture.m:9');
  assert.equal(link.name, 'FIVEGUYS');
  assert.equal(link.count, 4);                                  // refining has no mastery, NOPE isn't a spec, furniture has no node
  assert.deepEqual(link.levels, { refine_ore: { m: 0, s: { T4: 100 } }, potion: { m: 100, s: { HEAL: 38 } }, food: { m: 0, s: { SOUP: 100 } } });
  assert.equal(L.parseLevelHash(data, '#set=junk'), null);
  assert.equal(L.parseLevelHash(data, ''), null);
  assert.deepEqual(L.parseLevelHash(data, L.levelHash('FIVEGUYS', link.levels)).levels, link.levels);
  const s = S({ levels: { potion: { m: 10, s: { ENERGY: 50 } }, sword: { m: 7, s: {} } }, fce: { 'potion|HEAL': 123 } });
  L.applyLevels(s, link.levels);
  assert.deepEqual(s.levels.potion, { m: 100, s: { HEAL: 38 } });   // a named mastery is replaced whole
  assert.deepEqual(s.levels.sword, { m: 7, s: {} });                // others stay
  assert.equal(s.fce['potion|HEAL'], undefined);
});

test('masteries match the Destiny Board', () => {
  const specs = line => L.specsOf(data, line).sort();
  // Refining: only T4 to T8 nodes, no mastery level
  for (const r of ['ore', 'wood', 'fiber', 'hide', 'rock']) {
    assert.deepEqual(specs('refine_' + r), ['T4', 'T5', 'T6', 'T7', 'T8']);
    assert.equal(data.lines['refine_' + r].mastery, false);
  }
  assert.equal(item('T3_METALBAR').s, '');
  const s = S({ levels: { refine_ore: { m: 100, s: { T5: 100 } } } });
  assert.equal(C.fceFor(item('T5_METALBAR'), s, data), 250 * 100 + 30 * 100); // the mastery number is ignored
  // Gathering: one mastery per gathering type with Cap, Garb and Workboots; tools sit in it with no specialization
  assert.deepEqual(specs('gatherer_wood'), ['ARMOR', 'HEAD', 'SHOES']);
  assert.equal(item('T4_2H_TOOL_AXE').l, 'gatherer_wood');
  assert.equal(item('T4_2H_TOOL_AXE').s, '');
  assert.equal(item('T4_2H_TOOL_SIEGEHAMMER').l, 'siege');
  assert.equal(item('T4_2H_TOOL_TRACKING').l, 'tracking');
  assert.equal(data.lines.tools, undefined);
  // Capes: one specialization; Black Hands is crafted as a dagger; alcohol is the Alchemist's Bootlegger
  assert.deepEqual(specs('cape'), ['CAPE']);
  assert.equal(item('T4_2H_IRONGAUNTLETS_HELL').l, 'dagger');
  assert.equal(item('T6_ALCOHOL').l, 'potion');
  assert.equal(item('T6_ALCOHOL').s, 'ALCOHOL');
  // Mounts: a mastery with no specializations; furniture: no node at all
  assert.deepEqual(specs('mount'), []);
  assert.equal(data.lines.furniture.noLevels, true);
  assert.ok(!L.linesInGroup(data, L.groupOf(data, 'furniture')).includes('furniture'));
});

test('every item in the data is well formed', () => {
  assert.ok(data.items.length > 5000);
  for (const it of data.items) {
    assert.ok(it.id && it.t >= 1 && it.t <= 8, it.id);
    assert.ok(it.r.length > 0, it.id);
    for (const [rid, q] of it.r) assert.ok(rid && q > 0, it.id);
    assert.ok(data.lines[it.l], 'line ' + it.l);
  }
});

test('buying everything in one city and carrying it', () => {
  const now = T;
  const m = { prices: {
    T4_ORE: { Thetford: { s: 100, sd: at, b: 90, bd: at }, Martlock: { s: 80, sd: at, b: 0, bd: 0 }, Lymhurst: { s: 95, sd: at, b: 0, bd: 0 } },
    T3_METALBAR: { Thetford: { s: 50, sd: at, b: 0, bd: 0 }, Lymhurst: { s: 40, sd: at, b: 0, bd: 0 } },
    T6_MOUNT_OX: { Martlock: { s: 200000, sd: at, b: 0, bd: 0 }, Lymhurst: { s: 190000, sd: at, b: 0, bd: 0 } },
    T8_MOUNT_OX: { Caerleon: { s: 900000, sd: at, b: 0, bd: 0 } },
    T8_MOUNT_MAMMOTH_TRANSPORT: { Caerleon: { s: 2000000, sd: at, b: 0, bd: 0 } }
  }, hist: {} };
  const s = S({ buyMode: 'instant' });
  const rows = [{ id: 'T4_ORE', buy: 100 }, { id: 'T3_METALBAR', buy: 50 }];
  const t = C.cityTotals(rows, s, m, now);
  // Lymhurst has both: 100*95 + 50*40; Thetford has both: 100*100 + 50*50; Martlock lacks bars
  assert.deepEqual(t.slice(0, 3).map(x => [x.city, x.cost, x.missing.length]), [['Lymhurst', 11500, 0], ['Thetford', 12500, 0], ['Martlock', 8000, 1]]);
  assert.equal(C.cityTotals(rows, S({ overrides: { T3_METALBAR: 10 } }), m, now)[0].cost, 100 * 80 + 50 * 10); // own price kept; Martlock now complete
  // An estimate (no one selling there now) comes after real prices, as on a trip, even when it's cheaper
  m.hist.T3_METALBAR = { Martlock: { avg: 10, n: 5 } };
  const te = C.cityTotals(rows, S({ buyMode: 'instant', estimate: true }), m, now);
  assert.deepEqual(te.slice(0, 3).map(x => [x.city, x.cost, x.est]), [['Lymhurst', 11500, []], ['Thetford', 12500, []], ['Martlock', 8500, ['T3_METALBAR']]]);
  delete m.hist.T3_METALBAR;
  // weights come from the game data
  assert.ok(C.weightOf(data, 'T4_METALBAR') > 0);
  assert.equal(C.weightOf(data, 'T4_METALBAR_LEVEL1@1'), C.weightOf(data, 'T4_METALBAR_LEVEL1'));
  near(C.loadKg(data, [['T4_METALBAR', 10], ['T5_PLANKS', 2]]), 10 * C.weightOf(data, 'T4_METALBAR') + 2 * C.weightOf(data, 'T5_PLANKS'));
  // mounts: published carry weights, and the right picks for a load
  const kg = id => data.mounts.find(x => x.id === id).kg;
  assert.equal(kg('T8_MOUNT_OX'), 3200);
  assert.ok(Math.abs(kg('T8_MOUNT_MAMMOTH_TRANSPORT') - 22521) <= 2);
  const o = C.mountOptions(data, m, s, 1500, now);
  assert.equal(o.fits.id, 'T6_MOUNT_OX');                  // 1,578 kg is enough and cheapest
  assert.equal(o.fits.city, 'Lymhurst');
  assert.equal(o.value.id, 'T8_MOUNT_MAMMOTH_TRANSPORT');  // 2,000,000 / 22,520 kg is the least per kg
  assert.equal(o.list.find(x => x.id === 'T8_MOUNT_OX').trips, 1);
  assert.equal(C.mountOptions(data, m, s, 5000, now).fits.id, 'T8_MOUNT_MAMMOTH_TRANSPORT');
  assert.equal(C.mountOptions(data, m, s, 5000, now).list.find(x => x.id === 'T6_MOUNT_OX').trips, 4);
});

test('calculator', () => {
  const v = t => K.evaluate(t);
  assert.equal(v('1250*48'), 60000);
  assert.equal(v('1,250 × 48 − 2,000'), 58000);
  assert.equal(v('2+3*4'), 14);
  assert.equal(v('(2+3)*4'), 20);
  assert.equal(v('1.5m / 3'), 500000);
  assert.equal(v('250k + 1k'), 251000);
  assert.equal(v('48000 - 6.5%'), 44880);     // takes 6.5% off
  assert.equal(v('1000 + 10%'), 1100);
  assert.equal(v('200 * 4%'), 8);
  assert.equal(v('-5 + 2'), -3);
  assert.equal(v('10 ÷ 4'), 2.5);
  assert.equal(v(''), null);
  assert.throws(() => v('2 +'));
  assert.throws(() => v('(2'));
  assert.throws(() => v('alert(1)'));
  assert.equal(K.format(1234567.891), '1,234,567.89');
});

test("don't sell in Caerleon", () => {
  const m = { prices: { X: {
    Caerleon: { s: 500, sd: at, b: 0, bd: 0 }, 'Black Market': { s: 0, sd: 0, b: 600, bd: at }, Martlock: { s: 300, sd: at, b: 0, bd: 0 }
  } }, hist: {} };
  const best = s => C.salePrice(m, 'X', 'best', S({ sellBasis: 'listing', ...s }), T);
  assert.equal(best({}).city, 'Black Market');                       // the Black Market pays most
  assert.equal(best({ skipSell: C.CAERLEON }).city, 'Martlock');      // skipping Caerleon skips its Black Market too
  assert.equal(C.salePrice(m, 'X', 'Caerleon', S({ sellBasis: 'listing', skipSell: C.CAERLEON }), T).city, 'Caerleon'); // picking it yourself still works
});

test('avoid Brecilien', () => {
  const avoid = { avoid: C.BRECILIEN };
  const bag = item('T4_BAG');
  assert.equal(C.craftCityFor(bag, S(), data), 'Brecilien');             // its +15% for bags
  assert.notEqual(C.craftCityFor(bag, S(avoid), data), 'Brecilien');
  assert.equal(C.craftCityFor(bag, S({ ...avoid, craftCity: 'Brecilien' }), data), 'Brecilien'); // picked yourself
  const m = { prices: {
    X: { Brecilien: { s: 100, sd: at, b: 900, bd: at }, Martlock: { s: 300, sd: at, b: 500, bd: at } },
    T8_MOUNT_OX: { Brecilien: { s: 800000, sd: at, b: 0, bd: 0 }, Martlock: { s: 900000, sd: at, b: 0, bd: 0 } }
  }, hist: {} };
  assert.equal(C.resourceUnit(m, 'X', 'cheapest', S(), T).city, 'Brecilien');
  assert.equal(C.resourceUnit(m, 'X', 'cheapest', S(avoid), T).city, 'Martlock');
  assert.equal(C.salePrice(m, 'X', 'best', S({ sellBasis: 'buyorder' }), T).city, 'Brecilien');
  assert.equal(C.salePrice(m, 'X', 'best', S({ sellBasis: 'buyorder', ...avoid }), T).city, 'Martlock');
  assert.ok(C.cityTotals([{ id: 'X', buy: 1 }], S(), m, T).some(t => t.city === 'Brecilien'));
  assert.ok(!C.cityTotals([{ id: 'X', buy: 1 }], S(avoid), m, T).some(t => t.city === 'Brecilien'));
  const ox = o => C.mountOptions(data, m, S(o), 1000, T).list.find(x => x.id === 'T8_MOUNT_OX');
  assert.equal(ox({}).city, 'Brecilien');
  assert.equal(ox(avoid).city, 'Martlock');
  const tr = o => C.bestTrade('X', S({ sellBasis: 'buyorder', buyMode: 'instant', ...o }), m, data, { days: 0 }, T);
  assert.equal(tr({}).sell.city, 'Brecilien');                          // buy in Martlock, sell in Brecilien
  assert.equal(tr(avoid), null);                                         // Martlock to Martlock is no trade
});

test('not buying in Caerleon', () => {
  const pick = item('T4_2H_TOOL_PICK'), cape = item('T4_CAPEITEM_FW_BRIDGEWATCH'); // tools: +15% in Caerleon; capes: no bonus anywhere
  const p = (c, s) => [c, { s, sd: at, b: 0, bd: 0 }];
  const m = { prices: {
    T4_PLANKS: Object.fromEntries([p('Caerleon', 100), p('Lymhurst', 130), p('Martlock', 140)]),
    T4_METALBAR: Object.fromEntries([p('Caerleon', 200), p('Martlock', 230), p('Thetford', 260)]),
    T4_2H_TOOL_PICK: Object.fromEntries([p('Caerleon', 5000), p('Martlock', 4000)]),
    T6_MOUNT_OX: Object.fromEntries([p('Caerleon', 100000), p('Lymhurst', 190000)])
  }, hist: {} };
  const no = { skipBuy: ['Caerleon'] };
  // Ties go to a city you buy (and sell) in; a real bonus still wins
  assert.equal(C.craftCityFor(cape, S(), data), 'Caerleon');
  assert.equal(C.craftCityFor(cape, S(no), data), 'Bridgewatch');
  assert.equal(C.craftCityFor(cape, S({ skipSell: C.CAERLEON }), data), 'Bridgewatch');
  assert.equal(C.craftCityFor(pick, S(no), data), 'Caerleon');
  // Crafting in Caerleon without buying there: the cheapest other city
  let e = C.evaluate(pick, S(no), m, data, T);
  assert.equal(e.craftCity, 'Caerleon');
  assert.deepEqual(e.rows.map(r => r.unit.city), ['Lymhurst', 'Martlock']);
  assert.equal(C.evaluate(pick, S(), m, data, T).rows[0].unit.city, 'Caerleon');
  // ... and a route: "craft city only" is one other city, +1 adds another
  let r = C.routePlan(pick, S(no), data, m, 0, T);
  assert.equal(r.home, 'Caerleon'); assert.deepEqual(r.cities, ['Martlock']); assert.deepEqual(r.plan, { T4_PLANKS: 'Martlock', T4_METALBAR: 'Martlock' });
  r = C.routePlan(pick, S(no), data, m, 1, T);
  assert.deepEqual(r.plan, { T4_PLANKS: 'Lymhurst', T4_METALBAR: 'Martlock' });
  assert.ok(!Object.values(C.routePlan(pick, S(no), data, m, 6, T).plan).includes('Caerleon'));
  assert.deepEqual(C.routePlan(pick, S(), data, m, 0, T).plan, { T4_PLANKS: 'Caerleon', T4_METALBAR: 'Caerleon' });
  // a price you click still counts
  e = C.evaluate(pick, S({ ...no, buyPlan: { T4_PLANKS: 'Caerleon' } }), m, data, T);
  assert.equal(e.rows[0].unit.city, 'Caerleon');
  // one-city totals and mounts leave it out
  assert.ok(!C.cityTotals(e.rows.map(x => ({ id: x.id, buy: 1 })), S(no), m, T).some(x => x.city === 'Caerleon'));
  assert.equal(C.mountOptions(data, m, S(), 1000, T).list.find(x => x.id === 'T6_MOUNT_OX').city, 'Caerleon');
  assert.equal(C.mountOptions(data, m, S(no), 1000, T).list.find(x => x.id === 'T6_MOUNT_OX').city, 'Lymhurst');
  // Not selling in Caerleon when it's the craft city: the best other city
  assert.equal(C.evaluate(pick, S({ sellBasis: 'listing' }), m, data, T).sale.city, 'Caerleon');
  assert.equal(C.evaluate(pick, S({ sellBasis: 'listing', skipSell: C.CAERLEON }), m, data, T).sale.city, 'Martlock');
  // Trade: buying and selling are skipped separately
  const tm = { prices: { T4_PLANKS: Object.fromEntries([p('Caerleon', 100), p('Lymhurst', 120), p('Martlock', 300)]) }, hist: {} };
  const tr = o => C.bestTrade('T4_PLANKS', S({ sellBasis: 'listing', buyMode: 'instant' }), tm, data, { days: 0, ...o }, T);
  assert.equal(tr({}).buy.city, 'Caerleon');
  assert.equal(tr({ skipBuy: ['Caerleon'] }).buy.city, 'Lymhurst');
  assert.equal(tr({ skipSell: C.CAERLEON }).buy.city, 'Caerleon');
});

test('from raw resources to the item', () => {
  const ids = ['T6_METALBAR', 'T6_LEATHER', 'T6_ORE', 'T6_HIDE', 'T5_METALBAR', 'T5_LEATHER', 'T5_ORE', 'T5_HIDE', 'T4_METALBAR', 'T4_LEATHER',
    'T4_ORE', 'T4_HIDE', 'T3_METALBAR', 'T3_LEATHER', 'T3_ORE', 'T3_HIDE', 'T2_METALBAR', 'T2_LEATHER', 'T2_ORE', 'T2_HIDE', 'T6_MAIN_SWORD'];
  const prices = {};
  for (const id of ids) prices[id] = Object.fromEntries(C.MARKETS.map(c => [c, { s: id === 'T6_MAIN_SWORD' ? 90000 : 100 * +id[1], sd: at, b: 0, bd: 0 }]));
  const m = { prices, hist: {} };
  const refs = new Map(data.items.filter(i => i.rf).map(i => [i.id, i]));
  const s = S({ journals: false }), rs = S({ journals: false, craftCity: 'auto' });
  const e = C.evaluate(item('T6_MAIN_SWORD'), s, m, data, T), b = C.batch(e, s, 10, false);
  const p = C.rawPlan(e, b, refs, rs, m, data, {}, T);
  const bars = b.rows.find(r => r.id === 'T6_METALBAR').buy;
  assert.ok(bars < 160 && bars > 100);                                   // crafting returns: fewer than 16 x 10
  const step = p.steps.find(x => x.id === 'T6_METALBAR');
  assert.equal(step.count, bars);
  assert.equal(step.e.craftCity, 'Thetford');                            // ore is refined in its bonus city
  const ore = p.buys.find(x => x.id === 'T6_ORE').count;
  assert.equal(ore, C.batch(step.e, rs, bars, false).rows.find(r => r.id === 'T6_ORE').buy);
  assert.ok(ore < 4 * bars && ore > 2 * bars);                           // refining returns: fewer than 4 per bar
  assert.ok(p.buys.some(x => x.id === 'T5_METALBAR'));                   // lower tier bought refined
  near(p.profit, b.revenue - p.cost + b.leftValue + p.left);
  near(p.cost, p.raw + p.fees + b.extra);
  const deep = C.rawPlan(e, b, refs, rs, m, data, { deep: true }, T);
  assert.ok(!deep.buys.some(x => refs.has(x.id)));                       // only raw resources
  for (const t of [2, 3, 4, 5, 6]) assert.ok(deep.buys.some(x => x.id === `T${t}_ORE`), `T${t}_ORE`);
  const withFocus = C.rawPlan(e, b, refs, { ...rs, focus: 0 }, m, data, { focus: 30000 }, T);
  assert.ok(withFocus.focus > 0 && withFocus.focus <= 30000);
  assert.ok(withFocus.raw < p.raw);                                      // focus returns more
  // most crafts for a budget
  const cost = N => C.rawPlan(e, C.batch(e, s, N, false), refs, rs, m, data, {}, T).cost;
  const most = C.mostCrafts(cost(25) + 1, cost);
  assert.ok(most.N >= 25 && cost(most.N + 1) > cost(25) + 1);
  assert.equal(C.mostCrafts(1, cost).N, 0);
  // no more than sells in the days you set
  assert.equal(C.salesCap(e, s, 0, false), null);                         // no limit
  assert.equal(C.salesCap({ ...e, perDay: 4 }, s, 3, false), 12);         // 4 a day x 3 days, one sword a craft
  assert.equal(C.salesCap({ ...e, perDay: 0.2 }, s, 3, false), 0);        // not even one sells in time
  assert.equal(C.salesCap({ ...e, perDay: null }, s, 3, false), 0);       // no sales data
});

test('estimates fill missing prices', () => {
  const m = { prices: {
    X: { Bridgewatch: { s: 0, sd: 0, b: 0, bd: 0 }, Martlock: { s: 900, sd: at, b: 0, bd: 0 }, Lymhurst: { s: 700, sd: T - 10 * 864e5, b: 0, bd: 0 } }
  }, hist: { X: { Bridgewatch: { avg: 1000, n: 4 } } } };
  const sale = (city, o = {}) => C.salePrice(m, 'X', city, S({ sellBasis: 'listing', ...o }), T);
  assert.equal(sale('Bridgewatch'), null);                                    // off unless asked
  const est = sale('Bridgewatch', { estimate: true });
  assert.equal(est.p, 1000); assert.equal(est.est, 'avg');                    // 7-day average there
  near(est.net, 1000 * (1 - 0.04 - C.SETUP_FEE));
  const old = sale('Lymhurst', { estimate: true });
  assert.equal(old.p, 700); assert.equal(old.est, 'old');                     // past maxAge, last seen
  assert.equal(sale('best', { estimate: true }).city, 'Bridgewatch');         // where it sells beats where it hasn't sold
  m.hist.X.Martlock = { avg: 900, n: 2 };
  assert.equal(sale('best', { estimate: true }).city, 'Martlock');            // both sell: a real price beats a higher estimate
  assert.equal(sale('Martlock', { estimate: true }).est, undefined);
  const unit = C.resourceUnit(m, 'X', 'Bridgewatch', S({ estimate: true, buyMode: 'instant' }), T);
  assert.equal(unit.u, 1000); assert.equal(unit.est, 'avg');
  assert.equal(C.resourceUnit(m, 'X', 'cheapest', S({ estimate: true, buyMode: 'instant' }), T).city, 'Martlock');
  // an item with no current sell price gets a profit, marked as estimated
  const sword = item('T4_MAIN_SWORD');
  const mats = Object.fromEntries(sword.r.map(([id]) => [id, { Lymhurst: { s: 100, sd: at, b: 0, bd: 0 } }]));
  const m2 = { prices: mats, hist: { T4_MAIN_SWORD: { Lymhurst: { avg: 5000, n: 3 } } } };
  const s2 = S({ craftCity: 'Lymhurst', journals: false });
  assert.equal(C.evaluate(sword, s2, m2, data, T).priced, false);
  const e = C.evaluate(sword, { ...s2, estimate: true }, m2, data, T);
  assert.equal(e.priced, true); assert.deepEqual(e.est, ['T4_MAIN_SWORD']);
});

test('quality chances', () => {
  near(C.QUALITY.reduce((a, b) => a + b, 0), 1);
  const q = C.qualityValue([100, 150, 300, null, null]);   // Excellent and Masterpiece sell like Outstanding
  near(q.ev, 0.689 * 100 + 0.25 * 150 + 0.05 * 300 + 0.011 * 300);
  near(q.gain, q.ev / 100 - 1);
  assert.equal(C.qualityValue([null, 200, null, null, null]), null);
});

test('making the materials yourself and enchanting', () => {
  const s = S({ buyMode: 'instant' });
  const price = (p) => ({ s: p, sd: at, b: 0, bd: 0 });
  const everywhere = p => Object.fromEntries(C.MARKETS.map(c => [c, price(p)]));
  const m = { prices: { T4_ORE: everywhere(40), T3_METALBAR: everywhere(50), T4_METALBAR: everywhere(200), T4_LEATHER: everywhere(150),
    T4_RUNE: everywhere(30), T4_SOUL: everywhere(80) }, hist: {} };
  const bar = item('T4_METALBAR');
  const u = C.refineUnit(bar, S({ buyCity: 'craft', buyMode: 'instant' }), m, data, T);
  assert.equal(u.city, 'Thetford');
  near(u.n, (2 * 40 + 1 * 50) * (1 - 0.3671), 0.05);       // 2 ore + 1 previous bar, 36.7% returned
  const refs = new Map([['T4_METALBAR', bar]]);
  const rows = [{ id: 'T4_METALBAR', buy: 20, unit: { u: 200, how: 'listing' } }, { id: 'T4_LEATHER', buy: 12, unit: { u: 150, how: 'listing' } }];
  const ch = C.chainPlan(rows, refs, S({ buyCity: 'craft', buyMode: 'instant' }), m, data, T);
  assert.equal(ch.rows.length, 1);                            // leather has no refining recipe here
  near(ch.save, (200 - u.n) * 20, 0.5);
  // Enchanting: Claymore .2 = plain Claymore + 384 runes + 384 souls
  const byId = new Map(data.items.map(i => [i.id, i]));
  const ep = C.enchantPath(item('T4_2H_CLAYMORE@2'), byId, s, m, data, T);
  assert.deepEqual(ep.steps.map(x => [x.id, x.count]), [['T4_RUNE', 384], ['T4_SOUL', 384]]);
  assert.equal(ep.upCost, 384 * 30 + 384 * 80);
  near(ep.plainCost, C.evaluate(item('T4_2H_CLAYMORE'), s, m, data, T).costN, 0.01); // crafted in its bonus city, with returns
  near(ep.total, ep.plainCost + ep.upCost, 0.01);
});

test('trading between cities', () => {
  const m = { prices: { T4_PLANKS: {
    Lymhurst: { s: 100, sd: at, b: 0, bd: 0 }, Martlock: { s: 160, sd: at, b: 0, bd: 0 }, Caerleon: { s: 300, sd: at, b: 0, bd: 0 }
  } }, hist: { T4_PLANKS: { Lymhurst: { avg: 100, n: 500 }, Martlock: { avg: 155, n: 40 }, Caerleon: { avg: 290, n: 10 } } } };
  const s = S({ buyMode: 'instant', sellBasis: 'listing', premium: true });
  const net = p => p * (1 - 0.04 - 0.025);
  let t = C.bestTrade('T4_PLANKS', s, m, data, { kg: 3200, budget: 1e6, days: 0 }, T);
  assert.equal(t.buy.city, 'Lymhurst'); assert.equal(t.sell.city, 'Caerleon');
  near(t.profit, net(300) - 100);
  t = C.bestTrade('T4_PLANKS', s, m, data, { kg: 3200, budget: 1e6, days: 0, skip: C.CAERLEON }, T);
  assert.equal(t.sell.city, 'Martlock');
  assert.equal(t.units, Math.floor(3200 / C.weightOf(data, 'T4_PLANKS')));
  assert.equal(t.limit, 'weight');
  t = C.bestTrade('T4_PLANKS', s, m, data, { kg: 3200, budget: 1e6, days: 2, skip: C.CAERLEON }, T);
  assert.equal(t.units, 80); assert.equal(t.limit, 'sales');      // 40 a day x 2 days
  t = C.bestTrade('T4_PLANKS', s, m, data, { kg: 3200, budget: 1000, days: 0, skip: C.CAERLEON }, T);
  assert.equal(t.units, 10); assert.equal(t.limit, 'budget');
  // ... and no more than the buy city sells in those days: the cheapest listing is often only a few
  m.hist.T4_PLANKS.Lymhurst.n = 25;
  t = C.bestTrade('T4_PLANKS', s, m, data, { kg: 3200, budget: 1e6, days: 2, skip: C.CAERLEON }, T);
  assert.equal(t.units, 50); assert.equal(t.limit, 'supply'); assert.equal(t.buyPerDay, 25);
  t = C.bestTrade('T4_PLANKS', s, m, data, { kg: 3200, budget: 1e6, days: 0, skip: C.CAERLEON }, T);
  assert.equal(t.limit, 'weight');                                  // no limit without days
  delete m.hist.T4_PLANKS.Lymhurst;                                  // no sales data where you buy: none to count on
  t = C.bestTrade('T4_PLANKS', s, m, data, { kg: 3200, budget: 1e6, days: 2, skip: C.CAERLEON }, T);
  assert.equal(t.units, 0); assert.equal(t.limit, 'supply'); assert.ok(t.noBuyHist);
  // With a sales limit, a city with no sales data counts as selling none, so a city with data wins
  const m2 = { prices: m.prices, hist: { T4_PLANKS: { Lymhurst: { avg: 100, n: 500 }, Martlock: { avg: 155, n: 40 } } } };
  m2.prices.T4_PLANKS.Thetford = { s: 400, sd: at, b: 0, bd: 0 };   // pays more, but no sales data
  t = C.bestTrade('T4_PLANKS', s, m2, data, { kg: 3200, budget: 1e6, days: 2, skip: C.CAERLEON }, T);
  assert.equal(t.sell.city, 'Martlock'); assert.equal(t.units, 80);
  // cheapest place to buy can skip cities
  assert.equal(C.resourceUnit(m2, 'T4_PLANKS', 'cheapest', S({ buyMode: 'instant' }), T).city, 'Lymhurst');
  assert.notEqual(C.resourceUnit(m2, 'T4_PLANKS', 'cheapest', S({ buyMode: 'instant', skipBuy: ['Lymhurst'] }), T).city, 'Lymhurst');
});

test('a trip fills your mount and silver with several items', () => {
  const m = { prices: {
    T4_PLANKS: { Lymhurst: { s: 100, sd: at }, Martlock: { s: 200, sd: at } },
    T4_METALBAR: { Lymhurst: { s: 100, sd: at }, Martlock: { s: 160, sd: at } }
  }, hist: {
    T4_PLANKS: { Lymhurst: { avg: 100, n: 500 }, Martlock: { avg: 200, n: 10 } },
    T4_METALBAR: { Lymhurst: { avg: 100, n: 500 }, Martlock: { avg: 160, n: 1000 } }
  } };
  const s = S({ buyMode: 'instant', sellBasis: 'listing', premium: true });
  const net = p => p * (1 - 0.04 - 0.025), ids = ['T4_PLANKS', 'T4_METALBAR'];
  // silver runs out: planks first (more profit per silver) up to what sells in 2 days, then bars with the rest
  let trips = C.bestTrips(ids, s, m, data, { budget: 10000, days: 2 }, T);
  assert.equal(trips.length, 1);
  let [r] = trips;
  assert.deepEqual([r.buy, r.sell, r.picks.map(p => [p.id, p.n, p.limit])], ['Lymhurst', 'Martlock', [['T4_PLANKS', 20, 'sales'], ['T4_METALBAR', 80, 'budget']]]);
  near(r.profit, 20 * (net(200) - 100) + 80 * (net(160) - 100));
  near(r.spend, 10000);
  const single = Math.max(...ids.map(id => C.bestTrade(id, s, m, data, { budget: 10000, days: 2 }, T).trip));
  assert.ok(r.profit > single);                                   // more than the best single item (bars alone: 100)
  // the mount is full: no more weight than it carries, and each item within its sales limit
  const wP = C.weightOf(data, 'T4_PLANKS'), wM = C.weightOf(data, 'T4_METALBAR'), kg = 20 * wP + 30 * wM;
  [r] = C.bestTrips(ids, s, m, data, { kg, days: 2 }, T);
  assert.ok(r.kg <= kg + 1e-9);
  assert.ok(r.picks.every(p => p.n <= Math.min(p.sales, p.supply)));
  assert.ok(r.profit >= Math.max(...ids.map(id => C.bestTrade(id, s, m, data, { kg, days: 2 }, T).trip)) - 1e-9);
  // never less than the best single trade, whatever the order would pick first
  for (const o of [{ kg: 300, budget: 7000, days: 3 }, { kg: 50, days: 1 }, { budget: 2500, days: 5 }]) {
    const best = Math.max(...ids.map(id => C.bestTrade(id, s, m, data, o, T).trip));
    assert.ok(C.bestTrips(ids, s, m, data, o, T)[0].profit >= best - 1e-9, JSON.stringify(o));
  }
  // nothing to limit a trip: no plan; not buying in Lymhurst: no trip makes money
  assert.deepEqual(C.bestTrips(ids, s, m, data, {}, T), []);
  assert.deepEqual(C.bestTrips(ids, s, m, data, { budget: 10000, days: 2, skipBuy: ['Lymhurst'] }, T), []);
  // a city with no sales data counts as selling none within the days, as for one trade
  delete m.hist.T4_PLANKS.Martlock;
  assert.deepEqual(C.bestTrips(ids, s, m, data, { budget: 10000, days: 2 }, T)[0].picks.map(p => p.id), ['T4_METALBAR']);
});

test('laborers', () => {
  const j = data.journals.T4_JOURNAL_ORE;
  assert.equal(j.n, 48);
  near(j.loot.reduce((a, x) => a + x[1], 0), 1, 0.001);
  const m = { prices: Object.fromEntries(j.loot.map(([id]) => [id, { Martlock: { s: 100, sd: at, b: 0, bd: 0 } }])), hist: {} };
  const v = C.laborerValue(j, S({ sellBasis: 'listing', premium: true }), m, 'Martlock', 1.5, T);
  near(v.items, 72);
  near(v.value, 72 * 100 * (1 - 0.065), 0.5);
  const merc = C.laborerValue(data.journals.T4_JOURNAL_MERCENARY, S(), { prices: {}, hist: {} }, 'Martlock', 1, T);
  assert.equal(merc.value, data.journals.T4_JOURNAL_MERCENARY.loot[0][2] * data.journals.T4_JOURNAL_MERCENARY.n);
});

test('a laborer value resting on loot that has not sold in 4 weeks says so', () => {
  const j = data.journals.T4_JOURNAL_ORE, [top] = j.loot.slice().sort((a, b) => b[1] - a[1]);
  const m = { prices: Object.fromEntries(j.loot.map(([id]) => [id, { Martlock: { s: 100, sd: at, b: 0, bd: 0 } }])), hist: {}, hAt: {} };
  const s = S({ sellBasis: 'listing', premium: true });
  assert.equal(C.laborerValue(j, s, m, 'Martlock', 1.5, T).unsold, 0); // no history fetched: nothing known
  for (const [id] of j.loot) m.hAt[id] = T;
  near(C.laborerValue(j, s, m, 'Martlock', 1.5, T).unsold, 1); // fetched, and none sold anywhere
  for (const [id] of j.loot) if (id !== top[0]) m.hist[id] = { Martlock: { avg: 100, n: 2 } };
  near(C.laborerValue(j, s, m, 'Martlock', 1.5, T).unsold, top[1] / j.loot.reduce((a, x) => a + x[1], 0), 1e-9);
  m.hist[top[0]] = { Lymhurst: { avg: 100, n: 5 } }; // sells elsewhere, but not where it's sold here
  near(C.laborerValue(j, s, m, 'Martlock', 1.5, T).unsold, top[1] / j.loot.reduce((a, x) => a + x[1], 0), 1e-9);
  m.hist[top[0]].Martlock = { avg: 100, n: 0.1 };
  assert.equal(C.laborerValue(j, s, m, 'Martlock', 1.5, T).unsold, 0);
  assert.equal(C.noSales(m, top[0], { city: 'Martlock', basis: 'listing' }), false);
  assert.equal(C.noSales(m, top[0], { city: 'Thetford', basis: 'listing' }), true);
  assert.equal(C.noSales(m, top[0], { city: 'Thetford', basis: 'buyorder' }), false); // a buy order sells at once
  assert.equal(C.noSales(m, 'T4_JOURNAL_ORE_FULL', { city: 'Martlock', basis: 'listing' }), false); // history not fetched
  // selling now to buy orders: nothing counts as unsold
  delete m.hist[top[0]].Martlock;
  for (const [id] of j.loot) Object.assign(m.prices[id].Martlock, { b: 90, bd: at });
  const now = C.laborerValue(j, S({ sellBasis: 'buyorder', premium: true }), m, 'Martlock', 1.5, T);
  near(now.covered, 1);
  assert.equal(now.unsold, 0);
  assert.ok(C.laborerValue(j, s, m, 'Martlock', 1.5, T).unsold > 0);
});

test('sales history counts every quality and looks back 4 weeks when the last 7 days are empty', () => {
  const now = Date.parse('2026-12-06T12:00:00Z'), day = n => new Date(now - n * 864e5).toISOString().slice(0, 10) + 'T00:00:00';
  const row = (item_id, quality, data, location = 'Fort Sterling') => ({ item_id, location, quality, data: data.map(([d, item_count, avg_price]) => ({ timestamp: day(d), item_count, avg_price })) });
  const h = M.parseHistory([
    row('A', 1, [[2, 2, 100], [20, 50, 90]]), row('A', 2, [[1, 3, 110]]), row('A', 4, [[1, 5, 200]]),
    row('B', 1, [[20, 14, 50], [40, 99, 10]]),
    row('C', 5, [[1, 1, 999]]), row('C', 1, [[10, 7, 300]])
  ], {}, now);
  near(h.A['Fort Sterling'].n, 10 / 7);                  // Normal, Good and Excellent sales together, last 7 days
  assert.equal(h.A['Fort Sterling'].avg, 106);           // price from Normal to Outstanding only: (2*100 + 3*110) / 5
  assert.equal(h.A['Fort Sterling'].w, undefined);
  near(h.B['Fort Sterling'].n, 14 / 28);                 // nothing in 7 days: the 4-week pace, older sales ignored
  assert.equal(h.B['Fort Sterling'].w, 28);
  assert.equal(h.B['Fort Sterling'].avg, 50);
  near(h.C['Fort Sterling'].n, 1 / 7);                   // only a Masterpiece sold this week
  assert.equal(h.C['Fort Sterling'].avg, 300);           // its price isn't used; the 4-week Normal price is
  assert.equal(h.C['Fort Sterling'].hi, undefined);      // ... and with a Normal price, no better-quality one
  assert.equal(h.A['Fort Sterling'].hi, undefined);
  // only Excellent and Masterpiece in 4 weeks: avg 0, and hi is what they sold for, over the same days as n
  const h2 = M.parseHistory([row('D', 4, [[1, 2, 900], [2, 2, 1100]]), row('D', 5, [[20, 1, 5000]]), row('E', 4, [[15, 3, 700]])], {}, now);
  assert.deepEqual([h2.D['Fort Sterling'].avg, h2.D['Fort Sterling'].hi], [0, 1000]); // last 7 days: (2*900 + 2*1100) / 4
  assert.deepEqual([h2.E['Fort Sterling'].avg, h2.E['Fort Sterling'].hi, h2.E['Fort Sterling'].w], [0, 700, 28]);
  const s = M.parseSeries([row('A', 1, [[2, 2, 100]]), row('A', 2, [[2, 2, 120], [3, 1, 130]]), row('A', 5, [[4, 1, 900]])]);
  assert.deepEqual(s['Fort Sterling'].map(p => [p.n, p.avg]), [[1, 0], [1, 130], [4, 110]]);
  const [r] = M.historyRequests('europe', ['T4_BAG'], new Date(now));
  assert.match(r.url, /qualities=1,2,3,4,5&time-scale=24&date=11-7-2026&end_date=12-6-2026/);
});

test('sales history saved under the old Normal-only rule is dropped, prices kept', () => {
  const store = {};
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  store['aoc.market.v1.europe'] = JSON.stringify({ prices: { A: { Lymhurst: { s: 5 } } }, hist: { A: { Lymhurst: { avg: 5, n: 1 } } }, pAt: { A: 1 }, hAt: { A: 1 } });
  const m = M.loadMarket('europe');
  assert.deepEqual([m.prices.A.Lymhurst.s, m.pAt.A, Object.keys(m.hist).length, Object.keys(m.hAt).length], [5, 1, 0, 0]);
  M.saveMarket('europe', { ...m, hist: { A: { Lymhurst: { avg: 6, n: 2 } } }, hAt: { A: 2 } });
  assert.equal(M.loadMarket('europe').hist.A.Lymhurst.n, 2);
  delete globalThis.localStorage;
});

test('with no price in the sell city: sell now to a buy order there, else in the best city that has one', () => {
  const sword = item('T4_MAIN_SWORD');
  const mats = { T4_METALBAR: { Lymhurst: { s: 100, sd: at } }, T4_LEATHER: { Lymhurst: { s: 200, sd: at } } };
  const fb = S({ fallbackSell: true });
  // a buy order in the sell city: sold there, instantly, with no setup fee
  let m = { prices: { ...mats, T4_MAIN_SWORD: { Lymhurst: { b: 3000, bd: at }, Martlock: { s: 9000, sd: at } } } };
  let e = C.evaluate(sword, fb, m, data, T);
  assert.deepEqual([e.sale.city, e.sale.basis, e.sale.now, e.sale.insteadOf], ['Lymhurst', 'buyorder', true, undefined]);
  near(e.sale.net, 3000 * (1 - 0.04));
  // recent sales there come first (an estimate of the sell order), then the buy order
  m.hist = { T4_MAIN_SWORD: { Lymhurst: { avg: 4500, n: 2 } } };
  e = C.evaluate(sword, S({ fallbackSell: true, estimate: true }), m, data, T);
  assert.deepEqual([e.sale.p, e.sale.est, e.sale.now], [4500, 'avg', undefined]);
  // nothing at all in the sell city: the best other city, marked
  m = { prices: { ...mats, T4_MAIN_SWORD: { Martlock: { s: 9000, sd: at }, Thetford: { s: 7000, sd: at }, Caerleon: { s: 20000, sd: at } } } };
  e = C.evaluate(sword, S({ fallbackSell: true, skipSell: C.CAERLEON }), m, data, T);
  assert.deepEqual([e.sale.city, e.sale.insteadOf, e.sellCity, e.priced], ['Martlock', 'Lymhurst', 'Martlock', true]);
  // turned off: no price, as before
  e = C.evaluate(sword, S(), m, data, T);
  assert.deepEqual([e.sale, e.priced], [null, false]);
  // a sell city you picked yourself falls back too; full journals never move
  e = C.evaluate(sword, S({ fallbackSell: true, sellCity: 'Bridgewatch' }), m, data, T);
  assert.equal(e.sale.insteadOf, 'Bridgewatch');
  assert.equal(e.journal.full, null);
});

test('a listing far above what it sold for this week counts at the week’s average', () => {
  const m = { prices: { X: { Lymhurst: { s: 3000, sd: at, b: 800, bd: at } } }, hist: { X: { Lymhurst: { avg: 1000, n: 1 } } } };
  const sale = (o = {}) => C.salePrice(m, 'X', 'Lymhurst', S({ sellBasis: 'listing', ...o }), T);
  let x = sale();
  assert.deepEqual([x.p, x.listed, x.basis, x.est], [1000, 3000, 'listing', undefined]); // on by default
  near(x.net, 1000 * (1 - 0.04 - C.SETUP_FEE));
  assert.deepEqual([sale({ priceCheck: false }).p, sale({ priceCheck: false }).listed], [3000, undefined]);
  m.prices.X.Lymhurst.s = 1400;                                               // under 1.5x: the listing stands
  assert.equal(sale().p, 1400);
  m.prices.X.Lymhurst.s = 3000;
  m.hist.X.Lymhurst = { avg: 1000, n: 2 / 7 };                                // 2 sold this week: too few to judge
  assert.equal(sale().p, 3000);
  m.hist.X.Lymhurst = { avg: 1000, n: 2 / 28, w: 28, aw: 28 };                // 2 sold in 4 weeks: too few
  assert.equal(sale().p, 3000);
  m.hist.X.Lymhurst = { avg: 1000, n: 4 / 28, w: 28, aw: 28 };                // none this week: the 4-week average
  assert.deepEqual([sale().p, sale().listed, sale().aw], [1000, 3000, 28]);
  // only Excellent and Masterpiece sold there: their average is the yardstick (they sell for more, so it's lenient)
  m.hist.X.Lymhurst = { avg: 0, hi: 1500, n: 5 / 28, w: 28 };
  assert.deepEqual([sale().p, sale().listed, sale().hiq, sale().aw], [1500, 3000, true, 28]);
  m.hist.X.Lymhurst = { avg: 0, hi: 2500, n: 1 };
  assert.deepEqual([sale().p, sale().listed, sale().hiq], [3000, undefined, undefined]); // under 1.5x of what they sold for
  m.hist.X.Lymhurst = { avg: 0, n: 1 };                                       // no prices at all: unchecked
  assert.equal(sale().p, 3000);
  m.hist.X.Lymhurst = { avg: 1000, hi: 99, n: 1 };                           // a Normal price always comes first
  assert.deepEqual([sale().p, sale().hiq], [1000, undefined]);
  m.hist.X.Lymhurst = { avg: 1000, n: 1 };
  assert.equal(sale({ sellBasis: 'buyorder' }).p, 800);                       // buy orders are what you get now: never changed
  assert.equal(sale({ sellBasis: 'buyorder' }).jump, undefined);
  // ... but one far above what it sold for lately is flagged: the price jumped and may fall back
  m.prices.X.Lymhurst.b = 1600;
  assert.deepEqual([sale({ sellBasis: 'buyorder' }).p, sale({ sellBasis: 'buyorder' }).jump], [1600, { avg: 1000 }]);
  m.hist.X.Lymhurst = { avg: 1000, n: 4 / 28, w: 28, aw: 28 };
  assert.deepEqual(sale({ sellBasis: 'buyorder' }).jump, { avg: 1000, aw: 28 });
  m.hist.X.Lymhurst = { avg: 1000, n: 2 / 7 };                                // too few sold to judge
  assert.equal(sale({ sellBasis: 'buyorder' }).jump, undefined);
  m.hist.X.Lymhurst = { avg: 1000, n: 1 };
  m.prices.X.Lymhurst.b = 800;
  assert.equal(C.salePrice(m, 'X', 'Lymhurst', S({ overrides: { X: 5000 } }), T).p, 5000); // your own price wins
});

test('the best city to sell in is one where it sells', () => {
  const m = { prices: { X: { Caerleon: { s: 20000, sd: at }, Martlock: { s: 9000, sd: at }, Thetford: { s: 7000, sd: at } } }, hist: {} };
  const best = (o = {}) => C.salePrice(m, 'X', 'best', S(o), T);
  assert.equal(best().city, 'Caerleon');                                      // no sales data at all: the highest price, as before
  m.hist.X = { Martlock: { avg: 8500, n: 1 } };
  assert.equal(best().city, 'Martlock');                                      // Caerleon hasn't sold one in 4 weeks
  m.hist.X.Caerleon = { avg: 19000, n: 0.2 };
  assert.equal(best().city, 'Caerleon');                                      // now it has
  delete m.hist.X.Caerleon;
  m.prices.X['Black Market'] = { b: 15000, bd: at };                         // a buy order sells instantly, history or not
  assert.equal(best().city, 'Black Market');
  delete m.prices.X['Black Market'];
  const sword = item('T4_MAIN_SWORD');                                        // the sell-elsewhere fallback picks the same way
  const mats = { T4_METALBAR: { Lymhurst: { s: 100, sd: at } }, T4_LEATHER: { Lymhurst: { s: 200, sd: at } } };
  const e = C.evaluate(sword, S({ fallbackSell: true }), { prices: { ...mats, T4_MAIN_SWORD: m.prices.X }, hist: { T4_MAIN_SWORD: { Thetford: { avg: 7000, n: 3 } } } }, data, T);
  assert.deepEqual([e.sale.city, e.sale.insteadOf, e.perDay], ['Thetford', 'Lymhurst', 3]);
});

test('an item that sells most days is measured up to its last day of data, not up to today', () => {
  const now = Date.parse('2026-12-06T12:00:00Z'), day = n => new Date(now - n * 864e5).toISOString().slice(0, 10) + 'T00:00:00';
  const row = (item_id, quality, data) => ({ item_id, location: 'Lymhurst', quality, data: data.map(([d, item_count, avg_price]) => ({ timestamp: day(d), item_count, avg_price })) });
  const week = (from, n, p) => Array.from({ length: 7 }, (_, i) => [from + i, n, p]);
  const h = M.parseHistory([
    row('A', 1, week(12, 10, 100)), row('A', 2, week(12, 5, 130)),   // sold every day until 12 days ago, then no data
    row('B', 1, [[10, 4, 50], [15, 2, 60]]),                          // two sales days: rare, measured as before
    row('C', 1, week(1, 3, 70)), row('C', 5, [[20, 1, 999]])          // sells every day up to yesterday
  ], {}, now);
  const a = h.A.Lymhurst, b = h.B.Lymhurst, c = h.C.Lymhurst;
  assert.deepEqual([a.n, a.avg, a.w, a.at], [15, 110, undefined, Date.parse(day(12) + 'Z')]); // 15 a day, (10*100 + 5*130) / 15
  near(b.n, 6 / 28); assert.deepEqual([b.w, b.at, b.avg], [28, undefined, 53]);            // nothing in 7 days: the 4-week pace
  near(c.n, 3); assert.equal(c.at, Date.parse(day(1) + 'Z'));                             // the Masterpiece 20 days ago is outside the week
});

test('a trip prices every material it can, using an estimate rather than leaving one out', () => {
  const it = item('T6_SHOES_LEATHER_FEY@2'), [[lea], [art]] = it.r;
  const home = C.craftCityFor(it, S(), data);
  const m = { prices: { [lea]: { Martlock: { s: 26000, sd: at } } },
    hist: { [lea]: { [home]: { avg: 28000, n: 50 } }, [art]: { 'Fort Sterling': { avg: 170000, n: 7 } } } };
  // one extra city: Fort Sterling for the artifact (only an estimate there), the leather at its estimate at home
  const r = C.routePlan(it, S({ estimate: true }), data, m, 1, T);
  assert.deepEqual([r.missing, r.plan[art], r.plan[lea], r.cities], [0, 'Fort Sterling', home, ['Fort Sterling']]);
  // two extra cities: the real leather price wins over the estimate
  const r2 = C.routePlan(it, S({ estimate: true }), data, m, 2, T);
  assert.deepEqual([r2.missing, r2.plan[lea], r2.ests], [0, 'Martlock', 1]);
});

test('a city or artifact cape is a cape: its plain cape, crest and hearts are all bought at market prices', () => {
  const cape = item('T6_CAPEITEM_FW_BRIDGEWATCH'); // T6 cape + T6 crest + 3 Beasthearts, nothing returned, no focus
  assert.equal(cape.c, 'cape');
  assert.equal(cape.pq, 1);
  assert.ok(!data.groups.some(g => g.cats.some(c => c.key === 'factioncape')));
  const m = { prices: {
    T6_CAPE: { Lymhurst: { s: 20000, sd: at } },
    T6_CAPEITEM_FW_BRIDGEWATCH_BP: { Lymhurst: { s: 5000, sd: at } },
    T1_FACTION_STEPPE_TOKEN_1: { Lymhurst: { s: 30000, sd: at } },
    T6_CAPEITEM_FW_BRIDGEWATCH: { Lymhurst: { s: 200000, sd: at } }
  } };
  const e = C.evaluate(cape, S({ craftCity: 'Lymhurst' }), m, data, T);
  assert.deepEqual(e.missing, []);
  assert.equal(e.fc, 0);
  near(e.costN, 20000 + 5000 + 3 * 30000);
  near(e.profitN, 200000 * (1 - 0.04 - 0.025) - e.costN);
  const heart = e.rows.find(r => r.id === 'T1_FACTION_STEPPE_TOKEN_1');
  assert.equal(heart.qty, 3);
  near(heart.unit.u, 30000);
  // without a heart price the cape can't be priced, instead of counting the hearts as free
  const { T1_FACTION_STEPPE_TOKEN_1: _, ...noHeart } = m.prices;
  assert.deepEqual(C.evaluate(cape, S({ craftCity: 'Lymhurst' }), { prices: noHeart }, data, T).missing, ['T1_FACTION_STEPPE_TOKEN_1']);
});

test('enchanting it yourself is bought on a route, like the trip', () => {
  // Claymore .1: the plain Claymore needs bars and leather, .1 directly needs .1 bars and .1 leather, plus 384 runes.
  // Lymhurst (where it's crafted) sells only the plain materials; Martlock sells the runes and the .1 materials.
  const price = p => ({ s: p, sd: at, b: 0, bd: 0 });
  const m = { prices: {
    T4_METALBAR: { Lymhurst: price(200) }, T4_LEATHER: { Lymhurst: price(150) },
    T4_RUNE: { Martlock: price(30) }, 'T4_METALBAR_LEVEL1@1': { Martlock: price(400) }, 'T4_LEATHER_LEVEL1@1': { Martlock: price(300) }
  }, hist: {} };
  const byId = new Map(data.items.map(i => [i.id, i]));
  const v = item('T4_2H_CLAYMORE@1'), s = S({ buyCity: 'craft', buyMode: 'instant', craftCity: 'Lymhurst' });
  const home = C.enchantPath(v, byId, s, m, data, T);              // craft city only: no runes, no .1 materials there
  assert.equal(home.total, null); assert.equal(home.direct, null);
  const far = C.enchantPath(v, byId, s, m, data, T, 1);            // one more city: Martlock
  assert.equal(far.steps[0].unit.city, 'Martlock');
  near(far.upCost, 384 * 30);
  near(far.plainCost, C.evaluate(item('T4_2H_CLAYMORE'), s, m, data, T).costN, 0.01);
  near(far.total, far.plainCost + far.upCost, 0.01);
  const r = C.routePlan(v, s, data, m, 1, T);
  near(far.direct, C.evaluate(v, { ...s, buyPlan: r.plan }, m, data, T).costN, 0.01);
});

test('items with the same bonus everywhere can be crafted in any city', () => {
  const city = item('T4_CAPEITEM_FW_BRIDGEWATCH'), plain = item('T4_CAPE'), sword = item('T4_MAIN_SWORD');
  assert.deepEqual(C.tieCities(city, S(), data), C.MARKETS);
  assert.deepEqual(C.tieCities(city, S({ skipBuy: C.CAERLEON }), data), C.MARKETS.filter(c => c !== 'Caerleon'));
  assert.equal(C.tieCities(city, S({ craftCity: 'Lymhurst' }), data), null);   // you picked the city
  assert.equal(C.tieCities(plain, S(), data), null);                            // capes: +15% in Brecilien
  assert.deepEqual(C.tieCities(plain, S({ avoid: C.BRECILIEN }), data), C.MARKETS.filter(c => c !== 'Brecilien'));
  assert.equal(C.tieCities(sword, S(), data), null);
});

test('what your levels can craft', () => {
  const lv = levels => S({ levels });
  const sword = t => item(`T${t}_MAIN_SWORD`);
  assert.equal(C.hasLevels(lv({})), false);
  assert.equal(C.hasLevels(lv({ sword: { m: 0, s: {} } })), false);
  assert.equal(C.hasLevels(lv({ sword: { m: 0, s: { MAIN_SWORD: 5 } } })), true);
  // T2 and T3 need nothing; T4 the mastery at 1, T5 at 10, T6 at 30, T7 at 60, T8 at 100
  const s45 = lv({ sword: { m: 45, s: {} } });
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].filter(t => C.canCraft(sword(t), s45, data)), [2, 3, 4, 5, 6]);
  assert.deepEqual([4, 5, 6, 7, 8].filter(t => C.canCraft(sword(t), lv({}), data)), []);
  assert.equal(C.canCraft(sword(8), lv({ sword: { m: 100, s: {} } }), data), true);
  // enchantments need the same tier
  assert.equal(C.canCraft(item('T6_MAIN_SWORD@3'), s45, data), true);
  assert.equal(C.canCraft(item('T7_MAIN_SWORD@1'), s45, data), false);
  // a specialization counts as at least that much mastery, and levels in another line don't count
  assert.equal(C.canCraft(sword(7), lv({ sword: { m: 0, s: { MAIN_SWORD: 60 } } }), data), true);
  assert.equal(C.canCraft(sword(5), lv({ axe: { m: 100, s: {} } }), data), false);
  // off-hands: T8 at 76
  assert.equal(C.canCraft(item('T8_OFF_SHIELD'), lv({ shieldtype: { m: 80, s: {} } }), data), true);
  assert.equal(C.canCraft(item('T8_MAIN_SWORD'), lv({ sword: { m: 80, s: {} } }), data), false);
  // city capes are open to everyone; the base cape they're made from is not
  assert.equal(C.canCraft(item('T8_CAPEITEM_FW_MARTLOCK'), lv({}), data), true);
  assert.equal(C.canCraft(item('T8_CAPE'), lv({}), data), false);
  assert.equal(C.craftNeed(item('T6_CAPE'), data).level, 30);
  // refining: T4 is open, higher tiers need their own node, or the one below at 100
  const bar = t => item(`T${t}_METALBAR`);
  const ore = specs => lv({ refine_ore: { m: 0, s: specs } });
  assert.equal(C.canCraft(bar(4), lv({}), data), true);
  assert.equal(C.canCraft(bar(5), lv({}), data), false);
  assert.equal(C.canCraft(bar(5), ore({ T4: 100 }), data), true);
  assert.equal(C.canCraft(bar(6), ore({ T4: 100 }), data), false);
  assert.equal(C.canCraft(bar(6), ore({ T7: 20 }), data), true); // a higher node means this one was passed
  assert.equal(C.canCraft(item('T6_METALBAR_LEVEL2@2'), ore({ T6: 3 }), data), true);
  // furniture has no levels
  assert.equal(C.canCraft(data.items.find(x => x.l === 'furniture' && x.t === 8), lv({}), data), true);
});
