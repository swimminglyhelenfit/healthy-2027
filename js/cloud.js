// Login and cloud saving. The phone always saves first; this copies changes both ways when there is internet.
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';
import * as store from './store.js';

const LOGIN = 'healthy2027-login', META = 'healthy2027-sync', KINDS = ['days', 'sessions', 'notes', 'settings'];
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* the app still works, it just syncs again later */ } };
const fresh = () => ({ pushed: {}, shots: {}, since: null, last: null });
let login = load(LOGIN), meta = { ...fresh(), ...load(META) };
export const state = { status: login ? 'waiting' : 'out', get email() { return login?.email; }, get last() { return meta.last; } };
let onStatus = () => {}, onData = () => {};
export const listen = (status, data) => { onStatus = status; onData = data; };
const setStatus = s => { state.status = s; onStatus(); };

async function call(path, options = {}, token) {
  return fetch(SUPABASE_URL + path, { ...options, headers: { apikey: SUPABASE_KEY, ...(token && { Authorization: `Bearer ${token}` }), ...options.headers } });
}
const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const keep = s => { login = { email: s.user.email, id: s.user.id, token: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000 }; save(LOGIN, login); };

export async function signIn(email, password) {
  let r;
  try { r = await call('/auth/v1/token?grant_type=password', json({ email, password })); } catch { return 'Could not reach the cloud. Check your internet and try again.'; }
  if (!r.ok) return r.status === 400 ? 'That email and password do not match.' : r.status === 429 ? 'Too many tries. Wait a few minutes and try again.' : `Sign in is not working right now (error ${r.status}).`;
  const s = await r.json();
  if (login?.id !== s.user.id) { meta = fresh(); save(META, meta); }
  keep(s); setStatus('waiting'); await sync(); return '';
}
export function signOut() {
  if (login) call('/auth/v1/logout?scope=local', { method: 'POST' }, login.token).catch(() => {});
  login = null; meta = fresh(); save(LOGIN, null); save(META, null); setStatus('out');
}
class SignedOut extends Error {}
async function token() {
  if (login.until - Date.now() > 60000) return login.token;
  const refresh = async () => {
    login = load(LOGIN) || login; // another window may have just done this
    if (login.until - Date.now() > 60000) return login.token;
    const r = await call('/auth/v1/token?grant_type=refresh_token', json({ refresh_token: login.refresh }));
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new SignedOut();
    if (!r.ok) throw new Error('refresh ' + r.status);
    keep(await r.json()); return login.token;
  };
  return navigator.locks ? navigator.locks.request('healthy2027-refresh', refresh) : refresh();
}
async function api(path, options) {
  const r = await call(path, options, await token());
  if (r.status === 401) { login.until = 0; save(LOGIN, login); }
  if (!r.ok) throw Object.assign(new Error(`${path.split('?')[0]} ${r.status}`), { code: r.status });
  return r;
}

const rows = () => KINDS.flatMap(kind => (kind === 'settings' ? [['me', store.db.settings]] : Object.entries(store.db[kind])).filter(([, v]) => v?.updatedAt).map(([id, data]) => ({ kind, id, data, updated_at: data.updatedAt })));
const key = r => `${r.kind}/${r.id}`;
const waiting = () => rows().filter(r => meta.pushed[key(r)] !== r.updated_at);

async function push() {
  const list = waiting();
  for (let i = 0; i < list.length; i += 200) {
    const part = list.slice(i, i + 200), user_id = login.id;
    await api('/rest/v1/records?on_conflict=user_id,kind,id', { ...json(part.map(r => ({ ...r, user_id }))), headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' } });
    for (const r of part) meta.pushed[key(r)] = r.updated_at;
    save(META, meta);
  }
}
async function pull() {
  // look back two minutes so nothing saved at the same moment is missed
  const from = meta.since ? new Date(Date.parse(meta.since) - 120000).toISOString() : '1970-01-01T00:00:00Z';
  let changed = false;
  for (let offset = 0; ; offset += 500) {
    const list = await (await api(`/rest/v1/records?select=kind,id,data,synced_at&synced_at=gt.${encodeURIComponent(from)}&order=synced_at,kind,id&limit=500&offset=${offset}`)).json();
    for (const r of list) {
      if (store.merge(r.kind, r.id, r.data)) { changed = true; meta.pushed[key(r)] = r.data.updatedAt; }
      if (!meta.since || r.synced_at > meta.since) meta.since = r.synced_at;
    }
    if (list.length < 500) break;
  }
  save(META, meta);
  return changed;
}
// meta.shots[id] = the version of the screenshot known to be in the cloud
const shotPath = id => `/storage/v1/object/shots/${login.id}/${encodeURIComponent(id)}.jpg`;
async function pushShots() {
  for (const s of Object.values(store.db.sessions)) {
    if (s.shot && !s.deleted && meta.shots[s.id] !== s.shot) {
      const blob = await store.loadShot(s.id, s.shot);
      if (!blob) continue; // it was added on another device
      await api(shotPath(s.id), { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: blob });
      meta.shots[s.id] = s.shot; save(META, meta);
    } else if (!s.shot && meta.shots[s.id]) {
      try { await api(shotPath(s.id), { method: 'DELETE' }); } catch (e) { if (e.code !== 400 && e.code !== 404) throw e; }
      delete meta.shots[s.id]; save(META, meta);
    }
  }
}
export async function getShot(s) {
  const mine = await store.loadShot(s.id, s.shot);
  if (mine || !login) return mine;
  try { const blob = await (await api(shotPath(s.id))).blob(); await store.saveShot(s.id, blob, s.shot); meta.shots[s.id] = s.shot; save(META, meta); return blob; } catch { return undefined; }
}

let running, again;
export function sync() {
  if (!login) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    do {
      again = false; setStatus('saving');
      try {
        await push();
        if (await pull()) onData();
        await pushShots();
        if (!login) return;
        meta.last = new Date().toISOString(); save(META, meta); setStatus('saved');
      } catch (e) {
        if (!login) return;
        if (e instanceof SignedOut) { login = null; save(LOGIN, null); setStatus('expired'); } else { console.warn('Cloud saving:', e.message); setStatus(e instanceof TypeError ? 'offline' : 'problem'); }
        return;
      }
    } while (again);
  })().finally(() => { running = null; });
  return running;
}
let timer;
export const soon = () => { if (!login) return; clearTimeout(timer); timer = setTimeout(sync, 2500); };
export function start() {
  store.onChange(soon);
  addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => { clearTimeout(timer); sync(); });
  return sync();
}
