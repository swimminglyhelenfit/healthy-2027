// Saves everything on this device. Each record carries its own time stamp, which cloud saving uses to keep the newest.
const KEY = 'healthy2027';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const blank = () => ({ days: {}, sessions: {}, notes: {}, settings: {} });
export const db = Object.assign(blank(), read());
export let saveFailed = false;

function write() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch { saveFailed = true; }
}
let changed = () => {};
export const onChange = fn => { changed = fn; };
// always later than the previous stamp, even if this device's clock is slow
const stamp = (o, old) => ({ ...o, updatedAt: new Date(Math.max(Date.now(), (Date.parse(old?.updatedAt) || 0) + 1)).toISOString() });
export const put = (kind, id, value) => { db[kind][id] = stamp(value, db[kind][id]); write(); changed(); };
export const putSettings = value => { db.settings = stamp({ ...db.settings, ...value }, db.settings); write(); changed(); };
// Restoring a backup counts as a new edit, so the cloud follows it. Anything missing from the backup is cleared.
export const replaceAll = next => {
  const gone = { days: () => ({}), notes: () => ({ text: '' }), sessions: s => ({ ...s, deleted: true }) };
  for (const kind of Object.keys(gone)) {
    const out = {};
    for (const [id, v] of Object.entries(db[kind])) if (!next[kind]?.[id]) out[id] = stamp(gone[kind](v), v);
    for (const [id, v] of Object.entries(next[kind] || {})) out[id] = stamp(v, db[kind][id]);
    db[kind] = out;
  }
  db.settings = stamp(next.settings || {}, db.settings); write(); changed();
};
// Takes a record from the cloud if it is newer than the one here.
export const merge = (kind, id, data) => {
  const mine = kind === 'settings' ? db.settings : db[kind]?.[id];
  if (!db[kind] || !data?.updatedAt || (mine?.updatedAt && mine.updatedAt >= data.updatedAt)) return false;
  if (kind === 'settings') db.settings = data; else db[kind][id] = data;
  write(); return true;
};

// Screenshots are too big for the main store, so they live in IndexedDB.
const memory = new Map();
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('healthy2027', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('shots');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = async (mode, fn) => {
  const d = await open();
  return new Promise((ok, no) => { const t = d.transaction('shots', mode), q = fn(t.objectStore('shots')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = t.onabort = () => no(t.error); });
};
// Kept with a version, so a screenshot replaced on another device is fetched again.
export async function saveShot(id, blob, version) { const v = { blob, version }; try { await run('readwrite', s => s.put(v, id)); return true; } catch { memory.set(id, v); return false; } }
export async function loadShot(id, version) {
  let v; try { v = await run('readonly', s => s.get(id)); } catch { /* private mode */ }
  v ||= memory.get(id);
  if (v instanceof Blob) return v; // saved by the first version of the app
  return v && (!version || v.version === version) ? v.blob : undefined;
}
export async function deleteShot(id) { memory.delete(id); try { await run('readwrite', s => s.delete(id)); } catch { /* nothing stored */ } }
