// Live prices from the Albion Online Data Project (albion-online-data.com).
// Prices come from players running the data client, so some are minutes old and some hours.

import { SELL_MARKETS } from './calc.js';

export const SERVERS = {
  europe: { name: 'Europe', host: 'https://europe.albion-online-data.com' },
  americas: { name: 'Americas', host: 'https://west.albion-online-data.com' },
  asia: { name: 'Asia', host: 'https://east.albion-online-data.com' }
};
const LOCATIONS = SELL_MARKETS; // all cities plus the Black Market, fetched together
const MAX_URL = 3900;           // the API rejects URLs over 4096 characters
const PARALLEL = 2;             // the API allows 180 requests a minute
const REUSE_MIN = 30;           // prices younger than this are not fetched again unless asked
const HIST_DAYS = 7;
const HIST_BACK = 28;           // look this far back when nothing sold in the last 7 days
const PRICE_Q = 3;              // Normal, Good and Outstanding sell for about the same; Excellent and Masterpiece for more
const STEADY = 4;               // sold on this many of 7 days: sells most days, so a gap at the end of its history is unknown
const TIMEOUT = 45000;          // a request that hangs this long is retried, then reported as a network error
const MAX_PASTE = 5e6;          // characters of pasted data; more than every link's output together
const MAX_PRICE = 1e12;         // silver; anything above (or below 0) is not a real market price

const parseDate = v => {
  if (typeof v !== 'string' || !v || v.startsWith('0001')) return 0;
  const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : v + 'Z');
  return Number.isFinite(t) ? t : 0;
};
const mdy = d => `${d.getUTCMonth() + 1}-${d.getUTCDate()}-${d.getUTCFullYear()}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The API's answers (and data pasted by hand) are outside data: only real item ids and the cities asked
// for are kept, so no key can reach an object's prototype ("__proto__"), and numbers must be real prices.
export const validId = id => typeof id === 'string' && /^[A-Z0-9_@]{1,80}$/.test(id);
const amount = v => { const n = +v; return Number.isFinite(n) && n > 0 && n <= MAX_PRICE ? n : 0; };
const rowsOf = rows => (Array.isArray(rows) ? rows.filter(r => r && typeof r === 'object') : []);

function locationQuery() { return LOCATIONS.map(encodeURIComponent).join(','); }

// Split ids so each request URL stays under the API's length limit.
export function chunk(ids, fixedLen) {
  const out = [];
  let cur = [], len = fixedLen;
  for (const id of ids) {
    if (cur.length && len + id.length + 1 > MAX_URL) { out.push(cur); cur = []; len = fixedLen; }
    cur.push(id); len += id.length + 1;
  }
  if (cur.length) out.push(cur);
  return out;
}

// One request per chunk of ids: [{ url, ids }]
export function priceRequests(server, ids) {
  const base = `${SERVERS[server].host}/api/v2/stats/prices/`;
  const q = `.json?locations=${locationQuery()}&qualities=1`;
  return chunk(ids, base.length + q.length).map(c => ({ url: base + c.join(',') + q, ids: c }));
}

export function historyRequests(server, ids, now = new Date()) {
  const from = new Date(now.getTime() - (HIST_BACK + 1) * 864e5);
  const base = `${SERVERS[server].host}/api/v2/stats/history/`;
  const q = `.json?locations=${locationQuery()}&qualities=1,2,3,4,5&time-scale=24&date=${mdy(from)}&end_date=${mdy(now)}`;
  return chunk(ids, base.length + q.length).map(c => ({ url: base + c.join(',') + q, ids: c }));
}

// Rows from /prices -> { id: { city: { s, sd, b, bd } } }
export function parsePrices(rows, into = {}) {
  for (const r of rowsOf(rows)) {
    if (!validId(r.item_id) || (r.quality && r.quality !== 1)) continue;
    const id = r.item_id, city = normCity(r.city);
    if (!city) continue;
    const s = amount(r.sell_price_min), b = amount(r.buy_price_max);
    (into[id] || (into[id] = {}))[city] = { s, sd: s ? parseDate(r.sell_price_min_date) : 0, b, bd: b ? parseDate(r.buy_price_max_date) : 0 };
  }
  return into;
}

// Rows from /history -> { id: { city: { avg, n, w?, aw?, at? } } }, every quality counted together:
//   n    sold a day over the last 7 days, or over the last 28 when nothing sold in the last 7 (then w = 28)
//   avg  average sale price of Normal to Outstanding quality (they sell for about the same), last 7 days,
//        else the last 28 (then aw = 28)
//   hi   when no Normal to Outstanding sold in those 4 weeks (avg 0), the average price of what did sell
//        (Excellent and Masterpiece), over the same days as n. They sell for more, so it's an upper bound.
//   at   for an item that sells most days (sold on STEADY of the 7 days up to its last day of data), n and avg
//        are measured over those 7 days, and `at` is that last day. History stops where the last player with the
//        data client looked, often days ago: the days since are unknown, not days without sales.
// Only counting Normal quality missed most sales: Good alone sells more than Normal.
export function parseHistory(rows, into = {}, now = Date.now()) {
  const slack = 12 * 3600e3, cut7 = now - HIST_DAYS * 864e5 - slack, cut28 = now - HIST_BACK * 864e5 - slack;
  const acc = {};
  for (const r of rowsOf(rows)) {
    if (!validId(r.item_id) || !Array.isArray(r.data)) continue;
    const q = +r.quality || 1, city = normCity(r.location || r.city);
    if (!city) continue;
    const byCity = acc[r.item_id] || (acc[r.item_id] = {});
    const days = byCity[city] || (byCity[city] = new Map()); // day -> { n: sold, c: Normal-Outstanding sold, s: their silver, a: everyone's silver }
    for (const p of rowsOf(r.data)) {
      const t = parseDate(p.timestamp), n = amount(p.item_count);
      if (t < cut28 || !n) continue;
      const d = days.get(t) || days.set(t, { n: 0, c: 0, s: 0, a: 0 }).get(t);
      d.n += n; d.a += amount(p.avg_price) * n;
      if (q <= PRICE_Q) { d.c += n; d.s += amount(p.avg_price) * n; }
    }
  }
  const sum = (list, from) => list.reduce((a, [t, d]) => (t >= from ? { n: a.n + d.n, c: a.c + d.c, s: a.s + d.s, a: a.a + d.a } : a), { n: 0, c: 0, s: 0, a: 0 });
  for (const id in acc) for (const city in acc[id]) {
    const list = [...acc[id][city]], all = sum(list, -Infinity);
    const last = list.reduce((a, [t]) => Math.max(a, t), 0);
    const upTo = last - (HIST_DAYS - 1) * 864e5 - 3600e3; // the 7 days up to the last day of data
    const steady = list.filter(([t]) => t >= upTo).length >= STEADY;
    const w7 = sum(list, steady ? upTo : cut7), back = !w7.n && all.n > 0;
    const c = w7.c || all.c, s = w7.c ? w7.s : all.s, win = back ? all : w7;
    (into[id] || (into[id] = {}))[city] = { avg: c ? Math.round(s / c) : 0, n: back ? all.n / HIST_BACK : w7.n / HIST_DAYS,
      ...(back ? { w: HIST_BACK } : {}), ...(!w7.c && all.c ? { aw: HIST_BACK } : {}), ...(steady ? { at: last } : {}),
      ...(!c && win.a > 0 ? { hi: Math.round(win.a / win.n) } : {}) };
  }
  return into;
}

// The market's name as this site writes it, or null for anything that isn't one of the markets asked for
function normCity(c) {
  if (typeof c !== 'string') return null;
  const k = c.trim().toLowerCase();
  if (/^black ?market$/.test(k)) return 'Black Market';
  if (/^fort ?sterling$/.test(k)) return 'Fort Sterling';
  return LOCATIONS.find(x => x.toLowerCase() === k) || null;
}

// One attempt, given up after TIMEOUT or when `signal` aborts. No cookies or referrer go with it.
async function fetchOnce(url, signal) {
  const ctl = new AbortController(), stop = () => ctl.abort();
  const timer = setTimeout(stop, TIMEOUT);
  if (signal) { if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true }); }
  try {
    const res = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { Accept: 'application/json' } });
    return { res, body: res.ok ? await res.text() : '' };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', stop);
  }
}

async function getJson(url, signal) {
  for (let attempt = 0; ; attempt++) {
    let res, body;
    try {
      ({ res, body } = await fetchOnce(url, signal));
    } catch (e) {
      if (signal && signal.aborted) throw e;
      if (attempt < 2) { await sleep(1500 * (attempt + 1)); continue; }
      const err = new Error('network'); err.kind = 'network'; throw err;
    }
    if (res.status === 429 && attempt < 5) { await sleep(10000 * (attempt + 1)); continue; }
    if (res.status >= 500 && attempt < 2) { await sleep(3000); continue; }
    if (!res.ok) { const err = new Error('HTTP ' + res.status); err.kind = 'http'; err.status = res.status; throw err; }
    try { return JSON.parse(body); } catch { const err = new Error('not JSON'); err.kind = 'http'; err.status = res.status; throw err; }
  }
}

/* ---------- cache ---------- */

const KEY = server => 'aoc.market.v1.' + server;
const HIST_VER = 4; // 2: every quality, 4 weeks back. 3: steady sellers up to their last day of data. 4: hi, what better qualities sold for. Sales history saved under an older rule is fetched again.

export function emptyMarket() { return { prices: {}, hist: {}, pAt: {}, hAt: {}, hv: HIST_VER }; }

export function loadMarket(server) {
  try {
    const raw = localStorage.getItem(KEY(server));
    if (raw) {
      const m = JSON.parse(raw), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
      if (m && obj(m) === m && m.prices && m.hist) {
        const kept = { prices: obj(m.prices), hist: obj(m.hist), pAt: obj(m.pAt), hAt: obj(m.hAt), hv: m.hv };
        return kept.hv === HIST_VER ? kept : { ...kept, hist: {}, hAt: {}, hv: HIST_VER };
      }
    }
  } catch { /* storage blocked or corrupt */ }
  return emptyMarket();
}

export function saveMarket(server, m) {
  try { localStorage.setItem(KEY(server), JSON.stringify(m)); return true; }
  catch {
    // Over the storage quota: keep prices, drop history, try once more.
    try { localStorage.setItem(KEY(server), JSON.stringify({ ...m, hist: {}, hAt: {} })); } catch { /* memory only */ }
    return false;
  }
}

export function clearMarket(server) { try { localStorage.removeItem(KEY(server)); } catch { /* ignore */ } }

/* ---------- loading ---------- */

// Fetch prices (and sales history for `histIds`) into `m`. Only ids not fetched in the last
// REUSE_MIN minutes are requested, unless `force`. onProgress(done, total) after each request.
export async function update(server, m, { priceIds, histIds = [], force = false, onProgress, signal, now = Date.now() }) {
  const due = (ids, at) => ids.filter(id => force || !at[id] || now - at[id] > REUSE_MIN * 60e3);
  const pIds = due([...new Set(priceIds)], m.pAt), hIds = due([...new Set(histIds)], m.hAt);
  const jobs = [
    ...priceRequests(server, pIds).map(r => ({ ...r, kind: 'p' })),
    ...historyRequests(server, hIds, new Date(now)).map(r => ({ ...r, kind: 'h' }))
  ];
  let done = 0, failed = null;
  if (onProgress) onProgress(0, jobs.length);
  const queue = jobs.slice();
  async function worker() {
    while (queue.length && !failed) {
      const job = queue.shift();
      try {
        const rows = await getJson(job.url, signal);
        const ids = job.ids;
        if (job.kind === 'p') {
          for (const id of ids) { delete m.prices[id]; m.pAt[id] = now; }
          parsePrices(rows, m.prices);
        } else {
          for (const id of ids) { delete m.hist[id]; m.hAt[id] = now; }
          parseHistory(rows, m.hist, now);
        }
      } catch (e) {
        if (signal && signal.aborted) return;
        failed = e;
      }
      done++;
      if (onProgress) onProgress(done, jobs.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, jobs.length) }, worker));
  if (failed) throw failed;
  return { requests: jobs.length, prices: pIds.length, history: hIds.length };
}

// Data pasted by hand (from opening an API link): works for both /prices and /history output.
// Only rows for real item ids count; anything else in the text is ignored.
export function importPasted(text, m, now = Date.now()) {
  if (typeof text !== 'string' || text.length > MAX_PASTE) throw new Error('size');
  const rows = rowsOf(JSON.parse(text)).filter(r => validId(r.item_id));
  if (!rows.length) throw new Error('empty');
  const ids = [...new Set(rows.map(r => r.item_id))];
  if (Array.isArray(rows[0].data)) {
    parseHistory(rows, m.hist, now);
    for (const id of ids) m.hAt[id] = now;
    return { kind: 'history', count: ids.length };
  }
  if (!('sell_price_min' in rows[0])) throw new Error('format');
  parsePrices(rows, m.prices);
  for (const id of ids) m.pAt[id] = now;
  return { kind: 'prices', count: ids.length };
}

/* ---------- one item in detail ---------- */

// Prices of every quality of one item: { city: [ {s, sd, b, bd} | null x5 ] } (Normal..Masterpiece).
export function parseQualityPrices(rows) {
  const out = {};
  for (const r of rowsOf(rows)) {
    const q = +r.quality || 1, city = normCity(r.city);
    if (!city || !Number.isInteger(q) || q < 1 || q > 5) continue;
    const s = amount(r.sell_price_min), b = amount(r.buy_price_max);
    (out[city] || (out[city] = [null, null, null, null, null]))[q - 1] = { s, sd: s ? parseDate(r.sell_price_min_date) : 0, b, bd: b ? parseDate(r.buy_price_max_date) : 0 };
  }
  return out;
}
export const qualityUrl = (server, id) => `${SERVERS[server].host}/api/v2/stats/prices/${encodeURIComponent(id)}.json?locations=${locationQuery()}&qualities=1,2,3,4,5`;
export async function qualityPrices(server, id, signal) { return parseQualityPrices(await getJson(qualityUrl(server, id), signal)); }

// Daily sales of one item over `days` days: { city: [{ t, avg, n }] } oldest first. n counts every
// quality; avg is the average price of Normal to Outstanding (0 on a day only better ones sold).
export function parseSeries(rows) {
  const by = {};
  for (const r of rowsOf(rows)) {
    const city = normCity(r.location || r.city);
    if (!city || !Array.isArray(r.data)) continue;
    const q = +r.quality || 1, days = by[city] ||= new Map();
    for (const p of rowsOf(r.data)) {
      const t = parseDate(p.timestamp), n = amount(p.item_count);
      if (!t) continue;
      const d = days.get(t) || days.set(t, { t, n: 0, c: 0, s: 0 }).get(t);
      d.n += n;
      if (q <= PRICE_Q) { d.c += n; d.s += amount(p.avg_price) * n; }
    }
  }
  const out = {};
  for (const city in by) out[city] = [...by[city].values()].map(d => ({ t: d.t, avg: d.c ? Math.round(d.s / d.c) : 0, n: d.n })).sort((a, b) => a.t - b.t);
  return out;
}
export const seriesUrl = (server, id, days = 30, now = new Date()) => {
  const from = new Date(now.getTime() - days * 864e5);
  return `${SERVERS[server].host}/api/v2/stats/history/${encodeURIComponent(id)}.json?locations=${locationQuery()}&qualities=1,2,3,4,5&time-scale=24&date=${mdy(from)}&end_date=${mdy(now)}`;
};
export async function salesSeries(server, id, days = 30, signal) { return parseSeries(await getJson(seriesUrl(server, id, days), signal)); }
