// Tests for how the site treats outside data: the price API's answers, data pasted by hand, what's saved in
// the browser, and sums typed into the calculator. Run: node --test tools/test-security.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
const M = await import('../js/market.js');
const U = await import('../js/util.js');
const P = await import('../js/profile.js');
const { evaluate } = await import('../js/calcpad.js');

const clean = () => Object.getOwnPropertyNames(Object.prototype).filter(k => /polluted|^\d+$/.test(k)).length === 0;
const at = '2026-12-09T10:00:00';

test('price rows: only real item ids and the markets asked for, nothing onto Object.prototype', () => {
  const p = M.parsePrices([
    { item_id: '__proto__', city: 'pollutedA', quality: 1, sell_price_min: 5, sell_price_min_date: at },
    { item_id: 'T4_BAG', city: '__proto__', quality: 1, sell_price_min: 5, sell_price_min_date: at },
    { item_id: 'T4_BAG', city: '<b>x</b>', quality: 1, sell_price_min: 5, sell_price_min_date: at },
    { item_id: 'constructor', city: 'Martlock', quality: 1, sell_price_min: 5, sell_price_min_date: at },
    { item_id: 'T4_BAG', city: 'martlock', quality: 1, sell_price_min: 700, sell_price_min_date: at, buy_price_max: -3 },
    { item_id: 'T4_BAG', city: 'Thetford', quality: 1, sell_price_min: 1e15, buy_price_max: 'x' },
    null, 7, 'text'
  ]);
  assert.deepEqual(Object.keys(p), ['T4_BAG']);
  assert.deepEqual(Object.keys(p.T4_BAG).sort(), ['Martlock', 'Thetford']);
  assert.equal(p.T4_BAG.Martlock.s, 700);
  assert.equal(p.T4_BAG.Martlock.b, 0);              // a negative price is no price
  assert.equal(p.T4_BAG.Thetford.s, 0);              // nor is one far above anything real
  assert.ok(clean());
  assert.deepEqual(M.parsePrices({ not: 'a list' }), {});
});

test('sales history, quality prices and the 30-day series ignore the same things', () => {
  const day = { timestamp: at, item_count: 3, avg_price: 100 };
  const h = M.parseHistory([
    { item_id: '__proto__', location: 'pollutedB', quality: 1, data: [day] },
    { item_id: 'T4_BAG', location: '__proto__', quality: 1, data: [day] },
    { item_id: 'T4_BAG', location: 'Lymhurst', quality: 1, data: [day, { timestamp: 5, item_count: -9 }, null] }
  ], {}, Date.parse('2026-12-10T00:00:00Z'));
  assert.deepEqual(Object.keys(h), ['T4_BAG']);
  assert.deepEqual(Object.keys(h.T4_BAG), ['Lymhurst']);
  const q = M.parseQualityPrices([{ city: '__proto__', quality: 1, sell_price_min: 5 }, { city: 'Caerleon', quality: 9, sell_price_min: 5 }, { city: 'Caerleon', quality: 2, sell_price_min: 50 }]);
  assert.deepEqual(Object.keys(q), ['Caerleon']);
  assert.equal(q.Caerleon[1].s, 50);
  const s = M.parseSeries([{ location: '__proto__', quality: 1, data: [day] }, { location: 'Black Market', quality: 1, data: [day] }]);
  assert.deepEqual(Object.keys(s), ['Black Market']);
  assert.ok(clean());
});

test('pasted data: size limit, and only rows for real item ids count', () => {
  const m = M.emptyMarket();
  assert.throws(() => M.importPasted('[' + ' '.repeat(5e6) + ']', m), /size/);
  assert.throws(() => M.importPasted('[{"item_id":"__proto__","city":"Martlock","sell_price_min":1}]', m), /empty/);
  assert.throws(() => M.importPasted('[null, 3]', m), /empty/);
  const r = M.importPasted(JSON.stringify([
    { item_id: '__proto__', city: 'pollutedC', sell_price_min: 1 },
    { item_id: 'T5_BAG', city: 'Bridgewatch', quality: 1, sell_price_min: 900, sell_price_min_date: at }
  ]), m);
  assert.deepEqual(r, { kind: 'prices', count: 1 });
  assert.equal(m.prices.T5_BAG.Bridgewatch.s, 900);
  assert.deepEqual(Object.keys(m.pAt), ['T5_BAG']);
  assert.ok(clean());
});

test('saved prices that are not the right shape load as empty', () => {
  for (const bad of ['[1,2]', '{"prices":[],"hist":5}', '"x"', '{"prices":{"a":1}}']) {
    localStorage.setItem('aoc.market.v1.europe', bad);
    const m = M.loadMarket('europe');
    assert.ok(m.prices && typeof m.prices === 'object' && !Array.isArray(m.prices) && m.hist && typeof m.hist === 'object');
  }
  localStorage.removeItem('aoc.market.v1.europe');
});

test('escaping and saved settings', () => {
  assert.equal(U.esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  for (const [raw, want] of [['[1,2]', {}], ['"text"', {}], ['null', {}], ['{bad json', {}], ['{"a":1}', { a: 1 }]]) {
    localStorage.setItem('k', raw);
    assert.deepEqual(U.readJSON('k'), want);
  }
  assert.deepEqual(U.readJSON('missing'), {});
});

test('characters: names like "constructor" are just names; a saved one only brings back its own settings', () => {
  localStorage.setItem('aoc.chars.v1', JSON.stringify({ active: 'toString', chars: { toString: { focus: 5, sort: 'evil' }, Bob: 3 } }));
  const c = P.loadChars();
  assert.equal(c.active, 'toString');
  assert.deepEqual(Object.keys(c.chars), ['toString']);  // Bob's entry isn't a character's settings
  const s = { focus: 5, levels: {}, fce: {} };           // the page's settings mirror the active character
  P.addChar('constructor', s);
  assert.equal(P.loadChars().active, 'constructor');
  s.focus = 9;
  assert.ok(P.switchChar('toString', s));
  assert.equal(s.focus, 5);
  assert.equal(P.loadChars().chars.constructor.focus, 9);
  localStorage.setItem('aoc.chars.v1', JSON.stringify({ active: 'Ann', chars: { Ann: { focus: 1 }, Bea: { focus: 7, sort: 'evil' } } }));
  const t = { focus: 1, levels: {}, fce: {} };
  assert.ok(P.switchChar('Bea', t));
  assert.equal(t.focus, 7);
  assert.equal(t.sort, undefined);                       // not a per-character setting
  localStorage.setItem('aoc.chars.v1', '{"chars":{"__proto__":{"focus":1}},"active":"__proto__"}');
  assert.deepEqual(P.loadChars(), { active: null, chars: Object.create(null) });
  assert.ok(!P.charOptions().includes('<b>'));
  localStorage.setItem('aoc.chars.v1', JSON.stringify({ active: '<b>x</b>', chars: { '<b>x</b>': {} } }));
  assert.ok(P.charOptions().includes('&lt;b&gt;x&lt;/b&gt;'));
  localStorage.removeItem('aoc.chars.v1');
});

test('calculator: very long or very deeply nested sums are refused, not worked out', () => {
  assert.equal(evaluate('1250 × 48 − 6.5%'), 56100);
  assert.equal(evaluate('-(-(3))'), 3);
  assert.throws(() => evaluate('('.repeat(60) + '1' + ')'.repeat(60)), /too deep/);
  assert.throws(() => evaluate('-'.repeat(60) + '1'), /too deep/);
  assert.throws(() => evaluate('1+'.repeat(150) + '1'), /too long/);
});
