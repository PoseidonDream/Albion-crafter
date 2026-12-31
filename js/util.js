// Small helpers every page shares: escaping, number formats, saved settings.

// Text into HTML: every page builds its markup from strings, so anything that isn't the site's own
// fixed text goes through this.
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ok = n => n != null && Number.isFinite(n);
export const fmt = n => (ok(n) ? Math.round(n).toLocaleString('en-US') : '—');
export const fmtS = n => { if (!ok(n)) return '—'; const r = Math.round(n); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toLocaleString('en-US'); };
export const fmt1 = n => (ok(n) ? (Math.abs(n) >= 100 ? fmt(n) : n.toFixed(1)) : '—');
export const pct = x => (ok(x) ? (x * 100).toFixed(1) + '%' : '—');
export const cls = n => (!ok(n) ? 'muted' : n > 0 ? 'pos' : n < 0 ? 'neg' : '');
export const dd = n => `${fmt(n)} day${+n === 1 ? '' : 's'}`;
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// Market history goes up to the last time a player with the data client looked; say so when that's 2+ days back.
export const dataAge = at => { const d = at ? Math.floor((Date.now() - at) / 864e5) : 0; return d >= 2 ? ` (data ${d} days old)` : ''; };

// Settings saved in this browser: always an object, whatever is (or isn't) stored under the key.
export function readJSON(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
export function writeJSON(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; }
}
