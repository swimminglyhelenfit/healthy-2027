// Saves everything on this device. Each record carries its own time stamp, ready for cloud sync.
const KEY = 'healthy2027';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
export const blank = () => ({ days: {}, sessions: {}, notes: {}, settings: {} });
export const db = Object.assign(blank(), read());
export let saveFailed = false;

function write() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch { saveFailed = true; }
}
const stamp = o => ({ ...o, updatedAt: new Date().toISOString() });
export const put = (kind, id, value) => { db[kind][id] = stamp(value); write(); };
export const putSettings = value => { db.settings = stamp({ ...db.settings, ...value }); write(); };
export const replaceAll = next => { for (const k of Object.keys(blank())) db[k] = next[k] || {}; write(); };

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
export async function saveShot(id, blob) { try { await run('readwrite', s => s.put(blob, id)); return true; } catch { memory.set(id, blob); return false; } }
export async function loadShot(id) { try { return (await run('readonly', s => s.get(id))) || memory.get(id); } catch { return memory.get(id); } }
export async function deleteShot(id) { memory.delete(id); try { await run('readwrite', s => s.delete(id)); } catch { /* nothing stored */ } }
