// Tracker page: what your crafting really cost and made. Runs (one batch each: what you bought, station
// fees, transport, journals, focus, what it sold for, against the calculator's estimate) and a ledger of
// every entry with totals per day, item, category or run. Saved in this browser only (js/ledger.js);
// the backup file is the way to keep it or move it to another device.
import * as L from './ledger.js?v=2';
import * as P from './profile.js?v=2';
import './i18n.js'; // the header's language button; the Tracker itself is English only
import { esc, ok, fmt, fmtS, fmt1, cls, debounce, readJSON, writeJSON } from './util.js';

const $ = id => document.getElementById(id);
const UI_KEY = 'aoc.trackerui.v1';
const PERIODS = [['all', 'All time'], ['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['month', 'This month']];
const GROUPS = [['day', 'Day'], ['item', 'Item'], ['cat', 'Category'], ['run', 'Run']];
const FILTER_CATS = [...Object.entries(L.CATS).filter(([k]) => k !== 'fees'), ['focus', 'Focus']];
const PAGE = 100, BACKUP_DAYS = 7, MAX_GROUPS = 200;
const BUY_HOW = [['now', 'Buy now'], ['order', 'Buy order'], ['', 'Not on the market']];
const SELL_HOW = [['order', 'Sell order, sold'], ['listed', 'Sell order, still listed'], ['now', 'Sell now'], ['', 'Not on the market']];
const WHAT = { transport: 'Mount, travel, hauling…', lost: 'What you lost', station: 'Station fee', repair: 'Repairs', otherOut: 'What it was', otherIn: 'What it was', focus: 'Focus' };

let db = L.load();
const ui = (() => {
  const u = { period: '30', by: 'day', cat: '', run: 'all', q: '', list: 'all', ...readJSON(UI_KEY) };
  if (!PERIODS.some(([v]) => v === u.period)) u.period = '30';
  if (!GROUPS.some(([v]) => v === u.by)) u.by = 'day';
  if (!FILTER_CATS.some(([v]) => v === u.cat)) u.cat = '';
  if (typeof u.run !== 'string' || u.run.length > 24) u.run = 'all';
  if (typeof u.q !== 'string') u.q = ''; else u.q = u.q.slice(0, 80);
  if (!['all', 'open', 'done'].includes(u.list)) u.list = 'all';
  return u;
})();
const saveUi = () => writeJSON(UI_KEY, ui);
const premium = readJSON('aoc.settings.v1').premium !== false; // tax for new sales: the Premium setting on the other pages
let view = 'runs', sel = null, shown = PAGE, undo = null, pendingImport = null, askedPersist = false;
let names = null;            // base item id -> name (data/items.json, English)
const byName = new Map();    // lower-case name -> base item id

/* ---------- helpers ---------- */
const runById = id => (id ? db.runs.find(r => r.id === id) || null : null);
const entriesOf = id => db.entries.filter(e => e.run === id).sort((a, b) => a.at - b.at);
const runIds = () => new Set(db.runs.map(r => r.id));
const nameOf = id => (names && id ? names[id.replace(/@\d$/, '')] || null : null);
const labelOf = e => e.label || nameOf(e.item) || '';
const itemFor = label => byName.get(String(label || '').trim().toLowerCase()) || null;
const fold = s => String(s).toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
const iconUrl = id => `https://render.albiononline.com/v1/item/${encodeURIComponent(id)}.png?size=80&quality=1`;
const icon = (id, size = '') => (id ? `<img class="ic ${size}" src="${iconUrl(id)}" alt="" loading="lazy" decoding="async">` : `<span class="ic ic-none ${size}" aria-hidden="true"></span>`);
document.addEventListener('error', e => { if (e.target instanceof HTMLImageElement && e.target.classList.contains('ic')) e.target.style.visibility = 'hidden'; }, true);
const tierOf = id => { const t = /^T(\d)/.exec(id || ''), x = /@(\d)$/.exec(id || ''); return t ? `<span class="tier">${t[1]}.${x ? x[1] : 0}</span>` : ''; };
const LOCALE = 'en-GB';
const dateText = at => new Date(at).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const dayText = key => new Date(L.fromDay(key)).toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const amount = n => (Number.isInteger(n) ? fmt(n) : n.toLocaleString('en-US', { maximumFractionDigits: 2 }));
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const opt = (v, t, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
const kindOptions = cur => Object.entries(L.KINDS).map(([k, v]) => opt(k, v.name, cur)).join('');
const cityOptions = cur => opt('', 'No city', cur) + L.CITIES.map(c => opt(c, c, cur)).join('');
const howOptions = (kind, cur) => (L.KINDS[kind].dir === 'in' ? SELL_HOW : BUY_HOW).map(([v, t]) => opt(v, t, cur)).join('');
const runOptions = (cur, all) => (all ? opt('all', 'All runs', cur) : '') + opt('', 'No run', cur) +
  [...db.runs].sort((a, b) => b.created - a.created).map(r => opt(r.id, r.name, cur)).join('');
const typing = () => { const a = document.activeElement; return !!(a && a.matches && a.matches('input:not([type=button]),select,textarea')); };

function commit(added) {
  const saved = L.save(db);
  P.flashSaved(saved);
  // A browser may clear a site's storage when space runs low; ask it to keep this one once there's something to keep
  if (saved && added && !askedPersist) {
    askedPersist = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {}); } catch { /* not offered */ }
  }
  backupNote();
}

function toast(text, undoFn) {
  undo = undoFn;
  $('toastText').textContent = text;
  $('toastUndo').hidden = !undoFn;
  $('toast').hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { $('toast').hidden = true; undo = null; }, 7000);
}

/* ---------- views ---------- */
function fromHash() {
  const h = location.hash.slice(1), m = /^run=([a-z0-9]{6,24})$/.exec(h);
  view = h === 'ledger' ? 'ledger' : 'runs';
  if (m && runById(m[1])) sel = m[1];
  if (!runById(sel)) sel = db.runs.length ? [...db.runs].sort((a, b) => b.created - a.created)[0].id : null;
}
function setHash() { history.replaceState(null, '', view === 'ledger' ? '#ledger' : sel ? '#run=' + sel : location.pathname + location.search); }

function render() {
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  $('runsView').hidden = view !== 'runs';
  $('ledgerView').hidden = view !== 'ledger';
  backupNote();
  if (view === 'runs') { renderRunList(); renderRun(); } else renderLedger();
}

function backupNote() {
  const n = db.entries.length, days = db.backup ? Math.floor((Date.now() - db.backup) / 864e5) : null;
  $('backupNote').textContent = !n && !db.runs.length ? 'Saved in this browser only: nothing is sent anywhere. Download a backup to keep it safe or move it to another device.'
    : db.backup ? `Last backup ${days <= 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago'}. Saved in this browser only.` : 'No backup yet. Saved in this browser only.';
  $('backupWarn').hidden = !(n && (days == null || days >= BACKUP_DAYS));
}

/* ---------- runs ---------- */
function renderRunList() {
  document.querySelectorAll('[data-list]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.list === ui.list)));
  if (!db.runs.length) {
    $('runList').innerHTML = '<div class="empty"><p style="margin:0 0 10px">No runs yet. On the Crafting page, open an item and press Track this craft: a run starts with its buys filled in. Or start an empty one with New run.</p><a class="btn quiet" href="index.html">Go to the Crafting page</a></div>';
    return;
  }
  const list = db.runs.filter(r => ui.list === 'all' || (ui.list === 'done') === r.done).sort((a, b) => b.created - a.created);
  $('runList').innerHTML = list.map(r => {
    const es = entriesOf(r.id), t = L.totals(es), p = r.plan;
    const sold = p && p.items ? ` · ${fmt(L.soldCount(es))} / ${fmt(p.items)} sold` : '';
    return `<button type="button" class="rank" data-run="${r.id}" aria-current="${r.id === sel}">${icon(r.item)}
      <span class="main"><span class="name" data-no-tr>${esc(r.name)}</span><span class="sub">${esc(dateText(r.created))} · ${plural(es.length, 'entry', 'entries')}${sold}</span></span>
      <span class="right"><span class="p ${cls(t.net)}">${fmtS(t.net)}</span><span class="tag ${r.done ? 'profit' : 'focus'}">${r.done ? 'Done' : 'Open'}</span></span></button>`;
  }).join('') || `<p class="empty">No ${ui.list === 'done' ? 'finished' : 'open'} runs.</p>`;
}

function renderRun() {
  const r = runById(sel);
  if (!r) {
    $('run').innerHTML = `<p class="empty">${db.runs.length ? 'Pick a run on the left.' : 'A run is one batch: what you buy, station fees, transport, journals, focus and what it sells for. The tracker works out the market tax and order fees and shows what you really made.'}</p>`;
    return;
  }
  const p = r.plan;
  const meta = [`Started ${dateText(r.created)}`];
  if (p) meta.push(`plan: ${plural(p.crafts, 'craft', 'crafts')}${p.craftCity ? ` in ${p.craftCity}` : ''}, sell ${fmt(p.items)}${p.sellCity ? ` in ${p.sellCity}` : ''}${p.price ? ` at ${fmt(p.price)}` : ''}`);
  $('run').innerHTML = `
    <button type="button" class="linkbtn backlink narrow-only" data-tolist>↑ Back to the runs</button>
    <div class="bench-head">
      <div class="run-title">${icon(r.item, 'lg')}
        <div style="display:grid;gap:4px;min-width:0;flex:1">
          <input type="text" class="run-name" id="runName" maxlength="80" value="${esc(r.name)}" aria-label="Run name" data-no-tr>
          <span class="muted">${esc(meta.join(' · '))}</span></div></div>
      <div class="ctl">
        <div class="seg" role="group" aria-label="Run status"><button type="button" data-done="0" aria-pressed="${!r.done}">Open</button><button type="button" data-done="1" aria-pressed="${r.done}">Done</button></div>
        <button type="button" class="btn quiet" data-delrun>Delete run</button>
      </div>
    </div>
    <div id="runSum" class="sec"></div>
    <section class="sec">
      <div class="sec-head"><h3>Entries</h3><span class="note">Change anything to what really happened. Market tax and order fees are worked out for you.</span></div>
      <div id="runEntries" class="ents"></div>
    </section>
    <section class="sec">
      <div class="sec-head"><h3>Add an entry</h3></div>
      <div class="quick">${['buyMat', 'sellCraft', 'station', 'transport', 'lost', 'buyJournal', 'sellJournal', 'focus', 'repair', 'otherOut'].map(k => `<button type="button" class="btn quiet" data-quick="${k}">+ ${esc(L.KINDS[k].name)}</button>`).join('')}<button type="button" class="btn quiet" data-quick="sellCraft" data-qhow="listed">+ Put on a sell order</button></div>
      ${addForm('runAdd', false)}
    </section>
    <section class="sec">
      <div class="run-meta">
        <label class="field" style="flex:1 1 260px"><span class="lbl">What you're crafting</span><input type="text" id="runItem" list="itemNames" maxlength="80" value="${esc(nameOf(r.item) || '')}" placeholder="Item name" data-no-tr></label>
        <label class="field" style="flex:2 1 320px"><span class="lbl">Notes</span><textarea id="runNote" rows="2" maxlength="500" data-no-tr>${esc(r.note)}</textarea></label>
      </div>
    </section>`;
  renderRunSum();
  renderRunEntries();
  prefill($('runAdd'), 'buyMat');
}

function tiles(t, extra = []) {
  const list = [['Spent', fmt(t.spent), ''], ['Sales', fmt(t.got), ''], ['Market tax and fees', fmt(t.fees), ''], ['Profit', fmtS(t.net), cls(t.net)]];
  if (t.focus) list.push(['Focus used', fmt(t.focus), ''], ['Silver per focus', fmt1(t.perFocus), cls(t.perFocus)]);
  return `<div class="totals">${[...list, ...extra].map(([k, v, c, sub]) => `<div class="tot"><span>${k}</span><b class="${c}">${v}</b>${sub ? `<span>${sub}</span>` : ''}</div>`).join('')}</div>`;
}

function renderRunSum() {
  const r = runById(sel);
  if (!r || !$('runSum')) return;
  const es = entriesOf(r.id), t = L.totals(es), p = r.plan, est = !!(p && p.est), sold = L.soldCount(es), proj = L.projected(p, es);
  const extra = [];
  if (est) extra.push(['Estimate', fmtS(p.profit), cls(p.profit), 'from the crafting page']);
  if (p && p.items) extra.push(['Sold', `${fmt(sold)} / ${fmt(p.items)}`, sold >= p.items ? 'pos' : '', proj && proj.left ? `${fmt(proj.left)} not listed yet` : '']);
  if (t.listed > 0) extra.push(['On sell orders', fmt(t.listed), '', `${fmt(t.listedQty)} listed, after tax`]);
  let sum;
  if (!es.length) sum = 'Nothing recorded yet. Add what you buy, pay and sell below.';
  else if (proj && !r.done) {
    const parts = [proj.listedNet > 0 ? `the ${fmt(t.listedQty)} on sell orders sell at their prices` : '', proj.left > 0 ? `the other ${fmt(proj.left)} sell at ${fmt(p.price)}` : ''].filter(Boolean);
    sum = `Profit so far <b class="${cls(t.net)}">${fmtS(t.net)}</b>. If ${parts.join(' and ')}, about <b class="${cls(proj.net)}">${fmtS(proj.net)}</b>${est ? ` (the estimate was ${fmtS(p.profit)})` : ''}.`;
  }
  else if (est) { const d = t.net - p.profit; sum = `${r.done ? 'Real profit' : 'Profit so far'} <b class="${cls(t.net)}">${fmtS(t.net)}</b>, ${Math.abs(d) < 0.5 ? 'the same as the estimate' : `<b class="${cls(d)}">${fmt(Math.abs(d))} ${d > 0 ? 'more' : 'less'}</b> than the estimate of ${fmtS(p.profit)}`}.`; }
  else sum = `${r.done ? 'Profit' : 'Profit so far'} <b class="${cls(t.net)}">${fmtS(t.net)}</b>.`;
  let cmp = '';
  if (est) {
    const c = L.compare(p, es);
    const row = x => `<tr><td>${esc(x.label)}</td><td>${x.plan == null ? '<span class="muted" title="The calculator doesn\'t count this">not in it</span>' : fmt(x.plan)}</td><td>${fmt(x.real)}</td><td class="${cls(x.better)}">${fmtS(x.better)}</td></tr>`;
    cmp = `<details class="help cmp"${es.some(e => !e.plan) ? ' open' : ''}><summary>Estimate against what happened</summary>
      <div class="scroll"><table class="chain"><thead><tr><th>Line</th><th>Estimate</th><th>Real</th><th>Better (+) or worse (−)</th></tr></thead><tbody>
      ${c.rows.map(row).join('')}
      <tr class="cur"><td><b>Profit</b></td><td>${fmtS(c.profit.plan)}</td><td>${fmtS(c.profit.real)}</td><td class="${cls(c.profit.better)}">${fmtS(c.profit.better)}</td></tr></tbody></table></div>
      ${p.left > 0.5 ? `<p class="note">The estimate counts the materials left over after the batch (about ${fmt(p.left)}) as profit. Record them under Sold leftover materials if you sell them.</p>` : ''}
      ${p.focus ? `<p class="note">The estimate used ${fmt(p.focus)} focus.</p>` : ''}</details>`;
  }
  $('runSum').innerHTML = `<p class="summary">${sum}</p>${tiles(t, extra)}${cmp}`;
}

// The silver an entry made or cost, and below it the tax and fees, or where it came from
function netCell(e) {
  const k = L.KINDS[e.kind], m = L.money(e), fees = m.setup + m.tax;
  if (k.dir === 'none') return `<b>${fmt(e.qty)}</b><small>focus</small>`;
  if (m.listed) return `<b class="${cls(m.net)}">${fmtS(m.net)}</b><small>setup fee · about ${fmt(m.waiting)} when it sells</small>
    <span class="sold-ctl" data-soldbox="${e.id}"><button type="button" class="linkbtn" data-sold="${e.id}">Sold</button>${e.qty > 1 ? ` · <button type="button" class="linkbtn" data-somesold="${e.id}">Some sold</button>` : ''}</span>`;
  const note = [fees ? `${fmt(fees)} tax and fees` : '', e.game ? 'from the game' : e.plan ? 'from the plan' : ''].filter(Boolean).join(' · ');
  return `<b class="${cls(m.net)}">${fmtS(m.net)}</b><small>${note}</small>`;
}
const ENT_HEAD = (withRun) => `<div class="ent ent-h${withRun ? ' wr' : ''}" aria-hidden="true"><span>Date</span><span>What</span><span>Item or note</span><span>Qty</span><span>Price each</span><span>City</span><span>How</span>${withRun ? '<span>Run</span>' : ''}<span class="r">Silver</span><span></span></div>`;
function entryRow(e, withRun) {
  const k = L.KINDS[e.kind], m = L.money(e), r = withRun ? runById(e.run) : null;
  const f = (cl, label, html) => `<label class="f ${cl}"><span>${label}</span>${html}</label>`;
  return `<div class="ent${withRun ? ' wr' : ''}${e.plan ? ' planned' : ''}${m.listed ? ' listed' : ''}" data-e="${e.id}">
    ${f('f-date', 'Date', `<input type="date" data-f="at" value="${L.dayKey(e.at)}">`)}
    ${f('f-kind', 'What', `<select data-f="kind">${kindOptions(e.kind)}</select>`)}
    ${f('f-label', k.item ? 'Item' : 'Note', `<input type="text" data-f="label" maxlength="80" value="${esc(labelOf(e))}"${k.item ? ' list="itemNames"' : ''} placeholder="${esc(WHAT[e.kind] || 'Item name')}" data-no-tr>`)}
    ${f('f-qty', k.dir === 'none' ? 'Focus' : 'Quantity', `<input type="text" inputmode="decimal" data-f="qty" value="${amount(e.qty)}">`)}
    ${k.dir === 'none' ? '<span class="f f-price"></span>' : f('f-price', 'Price each', `<input type="text" inputmode="decimal" data-f="price" value="${amount(e.price)}">`)}
    ${k.dir === 'none' ? '<span class="f f-city"></span>' : f('f-city', 'City', `<select data-f="city">${cityOptions(e.city)}</select>`)}
    ${k.market ? f('f-how', 'How', `<select data-f="how">${howOptions(e.kind, e.how)}</select>`) : '<span class="f f-how"></span>'}
    ${withRun ? `<span class="f f-run"><span>Run</span>${r ? `<button type="button" class="linkbtn" data-open="${r.id}" data-no-tr>${esc(r.name)}</button>` : '<span class="muted">No run</span>'}</span>` : ''}
    <span class="f f-net">${netCell(e)}</span>
    <button type="button" class="x" data-del="${e.id}" aria-label="Remove this entry" title="Remove this entry">✕</button>
  </div>`;
}

function renderRunEntries() {
  const r = runById(sel);
  if (!r || !$('runEntries')) return;
  const es = entriesOf(r.id);
  $('runEntries').innerHTML = es.length
    ? ENT_HEAD(false) + es.map(e => entryRow(e, false)).join('') + (es.some(e => e.plan) ? '<p class="note">Lines marked “from the plan” were filled in from the crafting page. Change them to what you really paid.</p>' : '')
    : '<p class="empty">No entries yet.</p>';
}

/* ---------- adding entries ---------- */
function addForm(id, withRun) {
  return `<form class="addform" id="${id}" autocomplete="off" novalidate>
    <label class="f f-kind"><span class="lbl">What</span><select name="kind">${kindOptions('buyMat')}</select></label>
    <label class="f f-label"><span class="lbl" data-labeltext>Item</span><input type="text" name="label" list="itemNames" maxlength="80" data-no-tr></label>
    <label class="f"><span class="lbl" data-qtytext>Quantity</span><input type="text" inputmode="decimal" name="qty"></label>
    <label class="f" data-price><span class="lbl">Price each</span><input type="text" inputmode="decimal" name="price" placeholder="12,000 or 1.2k"></label>
    <label class="f" data-city><span class="lbl">City</span><select name="city">${cityOptions('')}</select></label>
    <label class="f" data-how><span class="lbl">How</span><select name="how"></select></label>
    <label class="f f-date"><span class="lbl">Date</span><input type="date" name="at" value="${L.dayKey(Date.now())}"></label>
    ${withRun ? `<label class="f"><span class="lbl">Run</span><select name="run">${runOptions(ui.run !== 'all' && runById(ui.run) ? ui.run : '', false)}</select></label>` : ''}
    <button type="submit" class="btn fill">Add</button>
    <p class="note" data-msg role="status" aria-live="polite"></p>
  </form>`;
}

// Set a form up for a kind of entry, with what the run's plan says where it helps
function prefill(form, kind, keep) {
  if (!form) return;
  const k = L.KINDS[kind], el = form.elements, run = form.id === 'runAdd' ? runById(sel) : runById(el.run && el.run.value), p = run && run.plan;
  el.kind.value = kind;
  form.querySelector('[data-labeltext]').textContent = k.item ? 'Item' : 'What';
  el.label.placeholder = WHAT[kind] || 'Item name';
  if (k.item) el.label.setAttribute('list', 'itemNames'); else el.label.removeAttribute('list');
  form.querySelector('[data-qtytext]').textContent = k.dir === 'none' ? 'Focus points' : 'Quantity';
  form.querySelector('[data-price]').hidden = k.dir === 'none';
  form.querySelector('[data-how]').hidden = !k.market;
  form.querySelector('[data-city]').hidden = k.dir === 'none';
  const prevHow = el.how.value;
  el.how.innerHTML = k.market ? howOptions(kind, k.dir === 'in' ? 'order' : 'now') : '';
  if (keep) { if ([...el.how.options].some(o => o.value === prevHow)) el.how.value = prevHow; return; }
  el.label.value = ''; el.price.value = ''; el.qty.value = k.item || k.dir === 'none' ? '' : '1';
  if (!['buyMat', 'sellMat'].includes(kind) || form.dataset.kind !== kind) el.city.value = '';
  form.dataset.kind = kind;
  if (!run) return;
  const es = entriesOf(run.id), last = kd => es.filter(e => e.kind === kd).pop();
  if (kind === 'sellCraft') {
    el.label.value = nameOf(run.item) || '';
    if (p) {
      const left = Math.max(0, p.items - L.soldCount(es) - L.listedCount(es));
      el.qty.value = left ? amount(left) : '';
      el.price.value = p.price ? amount(Math.round(p.price)) : '';
      if (p.sellCity) el.city.value = p.sellCity;
      if (p.sellHow) el.how.value = p.sellHow;
    }
  } else if (kind === 'station' && p && L.CITIES.includes(p.craftCity)) el.city.value = p.craftCity;
  else if (kind === 'sellJournal' || kind === 'buyJournal') {
    const j = last('buyJournal') || last('sellJournal');
    if (j) { el.label.value = labelOf(j).replace(/\s*\((Empty|Full|Boş|Dolu)\)$/, '') + (kind === 'sellJournal' ? ' (Full)' : ' (Empty)'); el.qty.value = amount(j.qty); }
  }
}

function submitAdd(form) {
  const el = form.elements, kind = el.kind.value, k = L.KINDS[kind], msg = form.querySelector('[data-msg]');
  if (!k) return;
  const qty = L.parseAmount(el.qty.value), price = k.dir === 'none' ? 0 : L.parseAmount(el.price.value);
  if (!(qty > 0)) { msg.textContent = k.dir === 'none' ? 'Type the focus points used.' : 'Type a quantity.'; el.qty.focus(); return; }
  if (k.dir !== 'none' && !(price > 0)) { msg.textContent = 'Type a price, like 12,000 or 1.2k.'; el.price.focus(); return; }
  const day = el.at.value, at = !day || day === L.dayKey(Date.now()) ? Date.now() : L.fromDay(day);
  const run = form.id === 'runAdd' ? sel : (el.run && el.run.value) || null;
  const label = el.label.value.trim();
  const e = L.cleanEntry({ id: L.newId(), run, at: at || Date.now(), kind, item: k.item ? itemFor(label) : null, label,
    qty: k.dir === 'none' ? Math.round(qty) : qty, price, city: k.dir === 'none' ? '' : el.city.value, how: el.how.value, prem: premium, plan: false }, runIds());
  if (!e) return;
  if (db.entries.length >= L.MAX_ENTRIES) { msg.textContent = `The tracker holds up to ${fmt(L.MAX_ENTRIES)} entries. Download a backup and delete old runs to add more.`; return; }
  db.entries.push(e);
  commit(true);
  msg.textContent = '';
  el.label.value = ''; el.price.value = ''; if (k.item || k.dir === 'none') el.qty.value = '';
  if (form.id === 'runAdd') { renderRunEntries(); renderRunSum(); renderRunList(); prefill(form, kind, true); }
  else renderLedger(true);
  (k.item ? el.label : k.dir === 'none' ? el.qty : el.price).focus();
  toast(`Added: ${L.KINDS[kind].name}${label ? ' · ' + label : ''}`, () => { db.entries = db.entries.filter(x => x.id !== e.id); commit(); render(); });
}

/* ---------- sell orders that sell ---------- */
// "Sold": all of a listed sale sold; "Some sold": type how many, the rest stays listed
function markSold(id, qty) {
  const e = db.entries.find(x => x.id === id);
  const out = e && L.sellListed(db.entries, id, qty);
  if (!out) return;
  const before = db.entries;
  db.entries = out;
  commit(true);
  render();
  const n = qty > 0 ? Math.min(qty, e.qty) : e.qty;
  toast(`Sold: ${amount(n)} × ${labelOf(e) || 'item'}`, () => { db.entries = before; commit(); render(); });
}
function askSome(id) {
  const box = document.querySelector(`[data-soldbox="${id}"]`), e = db.entries.find(x => x.id === id);
  if (!box || !e) return;
  box.innerHTML = `<input type="text" inputmode="decimal" aria-label="How many sold" placeholder="how many" size="6"> <button type="button" class="linkbtn" data-soldok>OK</button>`;
  const inp = box.querySelector('input');
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); box.querySelector('[data-soldok]').click(); } });
  inp.focus();
}

/* ---------- editing entries ---------- */
function onEntryChange(el) {
  const row = el.closest('[data-e]');
  const i = row ? db.entries.findIndex(x => x.id === row.dataset.e) : -1;
  if (i < 0) return;
  const e = { ...db.entries[i] }, f = el.dataset.f;
  let rebuild = false;
  if (f === 'at') { const t = L.fromDay(el.value, e.at); if (t) e.at = t; else { el.value = L.dayKey(e.at); return; } }
  else if (f === 'kind') { if (!L.KINDS[el.value]) return; e.kind = el.value; const k = L.KINDS[e.kind]; if (k.market && !e.how) e.how = k.dir === 'in' ? 'order' : 'now'; rebuild = true; }
  else if (f === 'label') { e.label = el.value; e.item = L.KINDS[e.kind].item ? itemFor(el.value) : null; }
  else if (f === 'qty' || f === 'price') {
    const n = L.parseAmount(el.value);
    if (!Number.isFinite(n)) { el.value = amount(e[f]); el.setAttribute('aria-invalid', 'true'); toast(f === 'qty' ? 'That isn’t a quantity.' : 'That isn’t a price: type it like 12,000 or 1.2k.'); return; }
    el.removeAttribute('aria-invalid');
    e[f] = f === 'qty' && L.KINDS[e.kind].dir === 'none' ? Math.round(n) : n;
    el.value = amount(e[f]);
  } else if (f === 'city') e.city = el.value;
  else if (f === 'how') e.how = el.value;
  else return;
  e.plan = false;
  const c = L.cleanEntry(e, runIds());
  if (!c) return;
  db.entries[i] = c;
  commit();
  if (rebuild) { const focus = row.querySelector('[data-f="kind"]') === el; row.outerHTML = entryRow(c, view === 'ledger'); if (focus) { const n = document.querySelector(`[data-e="${c.id}"] [data-f="kind"]`); if (n) n.focus(); } }
  else { row.classList.remove('planned'); row.querySelector('.f-net').innerHTML = netCell(c); }
  if (view === 'runs') { renderRunSum(); renderRunList(); } else renderLedger(true);
}

function removeEntry(id) {
  const i = db.entries.findIndex(x => x.id === id);
  if (i < 0) return;
  const [e] = db.entries.splice(i, 1);
  commit();
  if (view === 'runs') { renderRunEntries(); renderRunSum(); renderRunList(); } else renderLedger(true);
  toast(`Removed: ${L.KINDS[e.kind].name}${labelOf(e) ? ' · ' + labelOf(e) : ''}`, () => { if (!db.entries.some(x => x.id === e.id)) db.entries.splice(Math.min(i, db.entries.length), 0, e); commit(); render(); });
}

/* ---------- run actions ---------- */
function newRun() {
  if (db.runs.length >= L.MAX_RUNS) { toast(`The tracker holds up to ${fmt(L.MAX_RUNS)} runs. Delete old ones to start more.`); return; }
  const r = L.cleanRun({ id: L.newId(), name: `Run ${dateText(Date.now())}`, created: Date.now() });
  db.runs.push(r); sel = r.id; view = 'runs';
  if (ui.list === 'done') { ui.list = 'all'; saveUi(); }
  commit(); setHash(); render();
  const n = $('runName'); if (n) { n.focus(); n.select(); }
}
function deleteRun() {
  const r = runById(sel);
  if (!r) return;
  const es = entriesOf(r.id);
  if (es.length && !confirm(`Delete “${r.name}” and its ${plural(es.length, 'entry', 'entries')}?`)) return;
  const before = { runs: db.runs.slice(), entries: db.entries.slice() };
  db.runs = db.runs.filter(x => x.id !== r.id);
  db.entries = db.entries.filter(e => e.run !== r.id);
  sel = null; fromHash(); commit(); setHash(); render();
  toast(`Deleted: ${r.name}`, () => { db.runs = before.runs; db.entries = before.entries; sel = r.id; commit(); setHash(); render(); });
}
function selectRun(id) {
  sel = id; view = 'runs'; setHash(); render();
  if (matchMedia('(max-width: 1179px)').matches) $('run').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- ledger ---------- */
function filtered() {
  let l = L.inPeriod(db.entries, ui.period);
  if (ui.cat) l = l.filter(e => L.KINDS[e.kind].cat === ui.cat);
  if (ui.run !== 'all') l = l.filter(e => (e.run || '') === ui.run);
  if (ui.q.trim()) {
    const q = fold(ui.q.trim());
    l = l.filter(e => { const r = runById(e.run); return fold(`${labelOf(e)} ${r ? r.name : ''} ${e.city}`).includes(q); });
  }
  return l.slice().sort((a, b) => b.at - a.at);
}

function groupsTable(list) {
  if (!list.length) return '<p class="empty">Nothing recorded for this.</p>';
  if (ui.by === 'cat') {
    const t = L.totals(list);
    const rows = Object.entries(L.CATS).filter(([k]) => t.cats[k].out || t.cats[k].in).map(([k, name]) => {
      const c = t.cats[k], net = c.in - c.out;
      return `<tr${k === 'fees' ? '' : ` class="rowlink" data-gcat="${k}"`}><td>${esc(name)}</td><td>${c.out ? fmt(c.out) : '—'}</td><td>${c.in ? fmt(c.in) : '—'}</td><td class="${cls(net)}">${fmtS(net)}</td></tr>`;
    }).join('');
    return `<div class="scroll"><table class="chain"><thead><tr><th>Category</th><th>Paid</th><th>Got</th><th>Net</th></tr></thead><tbody>${rows}
      ${t.focus ? `<tr class="rowlink" data-gcat="focus"><td>Focus</td><td colspan="3">${fmt(t.focus)} focus${ok(t.perFocus) ? `, ${fmt1(t.perFocus)} silver per focus` : ''}</td></tr>` : ''}
      <tr class="cur"><td><b>Total</b></td><td>${fmt(t.spent + t.fees)}</td><td>${fmt(t.got)}</td><td class="${cls(t.net)}">${fmtS(t.net)}</td></tr></tbody></table></div>
      <p class="note">Paid includes the market tax and order fees, listed on their own. Click a category to list only its entries.</p>`;
  }
  const groups = L.group(list, ui.by);
  const label = g => {
    if (ui.by === 'day') return esc(dayText(g.key));
    if (ui.by === 'run') { const r = runById(g.key); return r ? `<span data-no-tr>${esc(r.name)}</span>` : 'No run'; }
    const e = g.list[0];
    if (!labelOf(e)) return esc(L.KINDS[e.kind].name); // no note typed: the kind of entry
    return `<span class="gitem">${e.item ? icon(e.item, 'sm') : ''}<span data-no-tr>${esc(labelOf(e))}</span>${tierOf(e.item)}</span>`;
  };
  const attr = g => (ui.by === 'run' ? ` class="rowlink" data-grun="${esc(g.key)}"` : ui.by === 'item' && labelOf(g.list[0]) ? ` class="rowlink" data-gq="${esc(labelOf(g.list[0]))}"` : '');
  const head = { day: 'Day', item: 'Item', run: 'Run' }[ui.by];
  const rows = groups.slice(0, MAX_GROUPS).map(g => `<tr${attr(g)}><td>${label(g)}</td><td>${fmt(g.t.n)}</td><td>${g.t.spent ? fmt(g.t.spent) : '—'}</td><td>${g.t.got ? fmt(g.t.got) : '—'}</td><td>${g.t.fees ? fmt(g.t.fees) : '—'}</td><td class="${cls(g.t.net)}">${fmtS(g.t.net)}</td><td>${g.t.focus ? fmt(g.t.focus) : '—'}</td></tr>`).join('');
  return `<div class="scroll"><table class="chain"><thead><tr><th>${head}</th><th>Entries</th><th>Spent</th><th>Sales</th><th>Tax and fees</th><th>Profit</th><th>Focus</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${groups.length > MAX_GROUPS ? `<p class="note">Showing the first ${MAX_GROUPS} of ${fmt(groups.length)}. Pick a shorter period to see the rest.</p>` : ''}
    ${ui.by !== 'day' ? `<p class="note">Click a${ui.by === 'item' ? 'n item' : ' run'} to list only its entries.</p>` : ''}`;
}

// soft: entries changed, so keep the add form and the filters as they are
function renderLedger(soft) {
  const seg = (id, opts, cur, key) => { $(id).innerHTML = opts.map(([v, t]) => `<button type="button" data-${key}="${v}" aria-pressed="${v === cur}">${esc(t)}</button>`).join(''); };
  seg('ledPeriod', PERIODS, ui.period, 'period');
  seg('ledBy', GROUPS, ui.by, 'by');
  if (!soft) {
    $('ledCat').innerHTML = opt('', 'Everything', ui.cat) + FILTER_CATS.map(([v, t]) => opt(v, t, ui.cat)).join('');
    if (ui.run !== 'all' && ui.run !== '' && !runById(ui.run)) ui.run = 'all';
    $('ledRun').innerHTML = runOptions(ui.run, true);
    if (document.activeElement !== $('ledQ')) $('ledQ').value = ui.q;
    $('ledAddBox').innerHTML = addForm('ledAdd', true);
    prefill($('ledAdd'), 'otherOut');
  }
  const list = filtered(), t = L.totals(list);
  $('ledSum').innerHTML = tiles(t, [['Entries', fmt(t.n), '']]);
  $('ledGroups').innerHTML = groupsTable(list);
  $('ledCount').textContent = list.length ? `${plural(list.length, 'entry', 'entries')}, newest first` : '';
  $('ledList').innerHTML = list.length ? ENT_HEAD(true) + list.slice(0, shown).map(e => entryRow(e, true)).join('')
    : `<p class="empty">${db.entries.length ? 'No entries match.' : 'Nothing recorded yet. Start a run, or add an entry above.'}</p>`;
  $('ledMore').hidden = list.length <= shown;
}

/* ---------- backup ---------- */
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exportBackup() {
  download(`albion-tracker-${L.dayKey(Date.now())}.json`, L.toFile(db), 'application/json');
  db.backup = Date.now();
  commit();
  toast('Backup downloaded. Keep the file somewhere safe; Restore from a file reads it back.');
}
async function importFile(file) {
  if (!file) return;
  const box = $('importBox');
  box.hidden = false;
  if (file.size > L.MAX_FILE) { box.innerHTML = '<p>That file is too big to be a tracker backup.</p><div class="ctl"><button type="button" class="btn quiet" data-imp="cancel">Close</button></div>'; return; }
  let text = '';
  try { text = await file.text(); } catch { /* unreadable */ }
  const res = L.fromFile(text);
  if (res.error) { box.innerHTML = '<p>That isn’t a tracker backup. Pick a file made with Download backup.</p><div class="ctl"><button type="button" class="btn quiet" data-imp="cancel">Close</button></div>'; return; }
  pendingImport = res.db;
  box.innerHTML = `<p>This backup has ${plural(res.db.runs.length, 'run', 'runs')} and ${plural(res.db.entries.length, 'entry', 'entries')}${res.exported ? `, saved ${esc(dateText(res.exported))}` : ''}.</p>
    <div class="ctl" style="flex-wrap:wrap"><button type="button" class="btn fill" data-imp="add">Add them to the ones here</button>
    <button type="button" class="btn" data-imp="replace">Replace everything here</button><button type="button" class="btn quiet" data-imp="cancel">Cancel</button></div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function onImport(how) {
  const box = $('importBox'), inc = pendingImport;
  if (how === 'cancel' || !inc) { box.hidden = true; pendingImport = null; return; }
  if (how === 'replace') {
    if ((db.runs.length || db.entries.length) && !confirm(`Replace your ${plural(db.runs.length, 'run', 'runs')} and ${plural(db.entries.length, 'entry', 'entries')} here with the backup?`)) return;
    db = { runs: inc.runs, entries: inc.entries, backup: db.backup };
    toast(`Restored ${plural(inc.runs.length, 'run', 'runs')} and ${plural(inc.entries.length, 'entry', 'entries')}.`);
  } else {
    const m = L.merge(db, inc);
    db = m.db;
    toast(`Added ${plural(m.runs, 'run', 'runs')} and ${plural(m.entries, 'entry', 'entries')}${m.runs + m.entries === 0 ? ': you already had everything in it' : ''}.`);
  }
  pendingImport = null; box.hidden = true;
  commit(true); sel = null; fromHash(); setHash(); render();
}

/* ---------- from the game: Albion Crafter Link ---------- */
// The Link is a small program on this computer that reads your market buys and sales while you play and serves
// them on 127.0.0.1 (js/ledger.js fromGame decides where each one goes). The page only reads it once you press
// Connect, and remembers the last trade it took so each one is added once, across tabs too.
const LINK = 'http://127.0.0.1:47811', LINK_KEY = 'aoc.link.v1', SEEN_MAX = 3000, RECENT_MAX = 5;
const RUNID = /^[a-z0-9]{6,24}$/;
// In the desktop app the Link is built in and started by the app, so the Tracker reads it unless told not to
const DESKTOP = document.documentElement.classList.contains('desktop-app');
function linkSaved() {
  const v = readJSON(LINK_KEY);
  const recent = (Array.isArray(v.recent) ? v.recent : []).map(r => {
    const ev = L.cleanGameEvent(r);
    return ev && { ...ev, run: r && typeof r.run === 'string' && RUNID.test(r.run) ? r.run : null, kind: r && Object.hasOwn(L.KINDS, r.kind) ? r.kind : '' };
  }).filter(Boolean).slice(0, RECENT_MAX);
  return {
    on: v.on === true || (v.on === undefined && DESKTOP), store: typeof v.store === 'string' && /^[0-9a-f]{16}$/.test(v.store) ? v.store : '',
    after: Number.isSafeInteger(v.after) && v.after >= 0 ? v.after : 0,
    seen: (Array.isArray(v.seen) ? v.seen : []).filter(u => typeof u === 'string' && u.length <= 80).slice(-SEEN_MAX), recent
  };
}
let link = linkSaved(), linkUp = null, linkTimer = 0, linkBusy = false;
const saveLink = () => writeJSON(LINK_KEY, { on: link.on, store: link.store, after: link.after, seen: link.seen.slice(-SEEN_MAX), recent: link.recent.slice(0, RECENT_MAX) });

async function linkGet(path) {
  const r = await fetch(LINK + path, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined });
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json();
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not the Link');
  return j;
}
const withLock = f => (navigator.locks && navigator.locks.request ? navigator.locks.request('aoc-link', f) : f());

async function linkPoll() {
  clearTimeout(linkTimer);
  if (!link.on || linkBusy || document.hidden) return; // coming back to the page starts it again
  linkBusy = true;
  let next = 4000;
  try {
    const st = await linkGet('/status');
    if (st.app !== 'albion-crafter-link' || typeof st.store !== 'string' || !Number.isSafeInteger(st.last)) throw new Error('not the Link');
    linkUp = st;
    await withLock(() => linkTake(st));
  } catch { linkUp = false; next = 15000; }
  linkBusy = false;
  renderLink();
  if (link.on) linkTimer = setTimeout(linkPoll, next);
}

// Take the trades the Link has that this browser hasn't
async function linkTake(st) {
  const saved = linkSaved(); // another tab may have taken some already
  Object.assign(link, { store: saved.store, after: saved.after, seen: saved.seen, recent: saved.recent });
  if (st.store !== link.store) { link.store = st.store; link.after = 0; } // a new or emptied Link folder
  if (st.last < link.after) link.after = 0;
  if (st.last <= link.after) { saveLink(); return; }
  db = L.load();
  const before = { runs: db.runs, entries: db.entries }, seen = new Set(link.seen);
  let added = 0, full = false;
  for (let page = 0; page < 25 && !full; page++) {
    const r = await linkGet(`/events?after=${link.after}&limit=200`);
    if (r.store !== link.store || !Array.isArray(r.events)) break;
    for (const raw of r.events) {
      const n = raw && Number.isSafeInteger(raw.n) ? raw.n : 0;
      const ev = L.cleanGameEvent(raw);
      if (ev && !seen.has(ev.uid)) {
        const res = L.fromGame(db, ev, { premium });
        if (!res) { full = true; break; }
        db = res.db; added++;
        seen.add(ev.uid); link.seen.push(ev.uid);
        link.recent.unshift({ ...ev, run: res.run ? res.run.id : null, kind: res.entry.kind });
      }
      if (n > link.after) link.after = n;
    }
    if (r.events.length < 200) break;
  }
  link.recent = link.recent.slice(0, RECENT_MAX);
  link.seen = link.seen.slice(-SEEN_MAX);
  saveLink();
  if (full) toast(`The tracker holds up to ${fmt(L.MAX_ENTRIES)} entries. Download a backup and delete old runs, and the rest from the game comes in.`);
  if (!added) return;
  commit(true);
  if (!runById(sel)) fromHash();
  if (typing()) renderRunList(); else render();
  if (!full) toast(`Added ${plural(added, 'trade', 'trades')} from the game`, () => { db = { ...db, runs: before.runs, entries: before.entries }; commit(); fromHash(); render(); });
}

const VERB = { 'buy now': 'Bought', 'buy order': 'Buy order filled:', 'sell now': 'Sold', 'sell order': 'Sell order sold:', 'sell listed': 'Put on a sell order:' };
const clock = at => new Date(at).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function recentRow(r) {
  const run = runById(r.run);
  const where = run ? `<button type="button" class="linkbtn" data-open="${run.id}">${esc(run.name)}</button>` : r.run ? 'a run since deleted' : 'the ledger (no run uses it)';
  return `<li><span class="gl-when">${esc(clock(r.at))}</span><span>${esc(VERB[r.type + ' ' + r.how] || '')} ${amount(r.qty)} × ${esc(nameOf(r.item) || r.item)} ${tierOf(r.item)}
    at ${amount(r.price)}${r.city ? ` in ${esc(r.city)}` : ''}${r.demo ? ' <span class="tag est">demo</span>' : ''}</span><span class="gl-to">→ ${where}</span></li>`;
}

function renderLink() {
  const box = $('gameLink');
  if (!box) return;
  const recent = link.recent.length ? `<h3>Last from the game</h3><ul class="gl-recent">${link.recent.map(recentRow).join('')}</ul>` : '';
  if (!link.on) {
    box.innerHTML = `<div class="card-head"><h2>From the game</h2><span class="note">No typing in your buys and sales</span></div>
      <p class="gl-text">${DESKTOP ? 'Albion Crafter Link is built into this app.' : 'Albion Crafter Link is a small program for your computer.'} While you play it reads the materials you buy (buy now, and buy orders that fill) what you put on sell orders (as still listed), and what your crafts sell for (sell orders that fill, and sell now), and puts each one in the run it belongs to.</p>
      <div class="ctl" style="flex-wrap:wrap"><button type="button" class="btn fill" data-link="on">Connect to the Link</button>${DESKTOP ? '' : '<a class="btn quiet" href="app.html#link">Get the Link</a>'}</div>${recent}`;
    return;
  }
  let dot = 'off', head, tips = [];
  if (linkUp === null) head = 'Looking for the Link…';
  else if (!linkUp) {
    head = 'Can’t reach the Link.';
    tips.push(DESKTOP
      ? (/Windows/.test(navigator.userAgent) ? 'The app starts the Link by itself. If this stays, install Npcap (npcap.com, default options) and restart the app.' : 'On a Mac or Linux, reading the game needs your password: App menu → Read trades from the game.')
      : 'Start Albion Crafter Link on this computer: it shows a window while it runs. If your browser asks whether this site may reach apps on your device, allow it.');
  } else {
    const s = linkUp, seenGame = Number.isFinite(s.lastGame) && s.lastGame > 0 && Number.isFinite(s.now) && s.now - s.lastGame < 120000;
    const who = [typeof s.city === 'string' && s.city ? ` in ${s.city}` : '', typeof s.char === 'string' && s.char ? ` as ${s.char}` : ''].join('');
    dot = s.demo || seenGame ? 'on' : 'wait';
    head = s.demo ? 'Connected to the Link in demo mode: its made-up trades go to a run called “Link demo”.'
      : seenGame ? `Connected, reading the game${who}. Buys and sales show up here as you make them.`
      : 'Connected. Waiting for the game: start Albion Online, or change zone if it’s already running.';
    if (typeof s.captureError === 'string' && s.captureError) { dot = 'off'; tips.push(s.captureError.slice(0, 300)); }
    if (s.encrypted === true) tips.push('The game sends this account’s market lists encrypted, so buying and selling on the spot can’t be read. Orders that fill still are.');
    if (!s.demo) tips.push('Orders that fill are read from their market mails: open the mails in the game.');
  }
  box.innerHTML = `<div class="card-head"><h2><span class="gl-dot ${dot}" aria-hidden="true"></span>From the game</h2><button type="button" class="btn quiet" data-link="off">Stop</button></div>
    <p class="gl-text" role="status">${esc(head)}</p>${tips.map(t => `<p class="note">${esc(t)}</p>`).join('')}
    ${linkUp === false ? '<div class="ctl" style="flex-wrap:wrap"><button type="button" class="btn" data-link="retry">Try again</button>' + (DESKTOP ? '' : '<a class="btn quiet" href="app.html#link">Get the Link</a>') + '</div>' : ''}${recent}`;
}
function onLinkButton(what) {
  if (what === 'on') { link = { ...linkSaved(), on: true }; saveLink(); linkUp = null; renderLink(); linkPoll(); }
  else if (what === 'off') { link.on = false; saveLink(); clearTimeout(linkTimer); linkUp = null; renderLink(); }
  else if (what === 'retry') { linkUp = null; renderLink(); linkPoll(); }
}

/* ---------- names for the item boxes ---------- */
async function loadNames() {
  try {
    const r = await fetch('data/items.json');
    if (!r.ok) return;
    const D = await r.json();
    names = D.names || {}; // English names: the Tracker is English only
    for (const [id, n] of Object.entries(names)) { const k = String(n).toLowerCase(); if (!byName.has(k)) byName.set(k, id); }
    $('itemNames').innerHTML = [...new Set(Object.values(names))].sort((a, b) => a.localeCompare(b, 'en')).map(n => `<option value="${esc(n)}"></option>`).join('');
    if (!typing()) render();
    renderLink();
  } catch { /* names stay as typed */ }
}

/* ---------- wiring ---------- */
function wire() {
  document.addEventListener('click', ev => {
    const t = ev.target;
    const v = t.closest('[data-view]');
    if (v) { view = v.dataset.view; shown = PAGE; setHash(); render(); return; }
    const run = t.closest('[data-run]');
    if (run) { selectRun(run.dataset.run); return; }
    const open = t.closest('[data-open]');
    if (open) { selectRun(open.dataset.open); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const del = t.closest('[data-del]');
    if (del) { removeEntry(del.dataset.del); return; }
    const lk = t.closest('[data-link]');
    if (lk) { onLinkButton(lk.dataset.link); return; }
    const imp = t.closest('[data-imp]');
    if (imp) { onImport(imp.dataset.imp); return; }
    const lst = t.closest('[data-list]');
    if (lst) { ui.list = lst.dataset.list; saveUi(); renderRunList(); return; }
    const sd = t.closest('[data-sold]');
    if (sd) { markSold(sd.dataset.sold, 0); return; }
    const ss = t.closest('[data-somesold]');
    if (ss) { askSome(ss.dataset.somesold); return; }
    const sk = t.closest('[data-soldok]');
    if (sk) { const box = sk.closest('[data-soldbox]'), n = L.parseAmount(box.querySelector('input').value); if (n > 0) markSold(box.dataset.soldbox, n); else box.querySelector('input').focus(); return; }
    const q = t.closest('[data-quick]');
    if (q) { const f = $('runAdd'); prefill(f, q.dataset.quick); const el = f.elements; if (q.dataset.qhow) el.how.value = q.dataset.qhow; (L.KINDS[q.dataset.quick].item && !el.label.value ? el.label : !el.qty.value ? el.qty : el.price).focus(); return; }
    const dn = t.closest('[data-done]');
    if (dn) { const r = runById(sel); if (r) { r.done = dn.dataset.done === '1'; commit(); renderRun(); renderRunList(); } return; }
    if (t.closest('[data-delrun]')) { deleteRun(); return; }
    if (t.closest('[data-tolist]')) { document.querySelector('.list-card').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const per = t.closest('[data-period]');
    if (per) { ui.period = per.dataset.period; shown = PAGE; saveUi(); renderLedger(true); return; }
    const by = t.closest('[data-by]');
    if (by) { ui.by = by.dataset.by; saveUi(); renderLedger(true); return; }
    const gr = t.closest('[data-grun]');
    if (gr) { ui.run = gr.dataset.grun; ui.by = 'item'; shown = PAGE; saveUi(); renderLedger(); return; }
    const gq = t.closest('[data-gq]');
    if (gq) { ui.q = gq.dataset.gq; ui.by = 'day'; shown = PAGE; saveUi(); renderLedger(); return; }
    const gc = t.closest('[data-gcat]');
    if (gc) { ui.cat = gc.dataset.gcat; ui.by = 'item'; shown = PAGE; saveUi(); renderLedger(); }
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.f && el.closest('[data-e]')) { onEntryChange(el); return; }
    if (el.name === 'kind' && el.form) { prefill(el.form, el.value); return; }
    if (el.name === 'run' && el.form && el.form.id === 'ledAdd') { prefill(el.form, el.form.elements.kind.value, true); return; }
    const r = runById(sel);
    if (el.id === 'runName' && r) { r.name = L.cleanRun({ ...r, name: el.value }).name; el.value = r.name; commit(); renderRunList(); return; }
    if (el.id === 'runItem' && r) {
      const id = itemFor(el.value);
      if (el.value.trim() && !id && names) { toast('No item with that name. Pick one from the list.'); el.value = nameOf(r.item) || ''; return; }
      r.item = id; commit(); renderRun(); renderRunList(); return;
    }
    if (el.id === 'runNote' && r) { r.note = L.cleanRun({ ...r, note: el.value }).note; commit(); return; }
    if (el.id === 'ledCat') { ui.cat = el.value; shown = PAGE; saveUi(); renderLedger(true); return; }
    if (el.id === 'ledRun') { ui.run = el.value; shown = PAGE; saveUi(); renderLedger(true); return; }
    if (el.id === 'importFile') { importFile(el.files && el.files[0]); el.value = ''; }
  });
  document.addEventListener('submit', ev => { ev.preventDefault(); if (ev.target.matches('.addform')) submitAdd(ev.target); });
  $('ledQ').addEventListener('input', debounce(e => { ui.q = e.target.value.slice(0, 80); shown = PAGE; saveUi(); renderLedger(true); }, 250));
  $('ledMore').addEventListener('click', () => { shown += PAGE; renderLedger(true); });
  $('csvBtn').addEventListener('click', () => {
    const list = filtered();
    download(`albion-ledger-${L.dayKey(Date.now())}.csv`, L.toCsv(list, id => (runById(id) || { name: '' }).name, e => labelOf(e)), 'text/csv;charset=utf-8');
  });
  $('newRun').addEventListener('click', newRun);
  $('exportBtn').addEventListener('click', exportBackup);
  $('importBtn').addEventListener('click', () => $('importFile').click());
  $('toastUndo').addEventListener('click', () => { const f = undo; undo = null; $('toast').hidden = true; if (f) f(); });
  addEventListener('hashchange', () => { fromHash(); render(); });
  // Another tab changed the records: show them, unless you're typing here
  addEventListener('storage', e => {
    if (e.key === L.KEY) { db = L.load(); if (!runById(sel)) fromHash(); if (!typing()) render(); }
    if (e.key === LINK_KEY) { const on = link.on; link = linkSaved(); renderLink(); if (link.on && !on) linkPoll(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && link.on) linkPoll(); });
}

fromHash();
wire();
render();
renderLink();
if (link.on) linkPoll();
loadNames();
