const KEY = 'truelow-watchlist-v1';
function read() { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } }
function write(ids) { try { localStorage.setItem(KEY, JSON.stringify([...ids])); } catch {} }
export const watchlist = {
  all: () => read(), has: id => read().has(id), count: () => read().size,
  toggle(id) { const ids = read(); ids.has(id) ? ids.delete(id) : ids.add(id); write(ids); return ids.has(id); },
  clear() { write(new Set()); }
};
