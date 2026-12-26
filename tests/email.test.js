import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defaultWeek } from '../js/plan.js';

const file = new URL('../supabase/functions/weekly-email/index.ts', import.meta.url);
const before = readFileSync(file, 'utf8');
execFileSync('node', [new URL('../supabase/build-email.mjs', import.meta.url).pathname]);
const built = readFileSync(file, 'utf8');

const RealDate = Date, realFetch = fetch;
let handler, mails, log, resendOk, records;
globalThis.Deno = { env: { get: k => ({ SUPABASE_URL: 'http://db', SUPABASE_SERVICE_ROLE_KEY: 'admin', RESEND_API_KEY: 'mail' })[k] }, serve: h => { handler = h; } };
const copy = join(mkdtempSync(join(tmpdir(), 'mail-')), 'fn.mjs'); writeFileSync(copy, built); await import(copy);
const res = (b, status = 200) => new Response(JSON.stringify(b), { status });
function reset() {
  mails = []; log = new Set(); resendOk = true;
  records = [...defaultWeek('2026-12-27').map(s => ({ kind: 'sessions', id: s.id, data: { ...s, done: true, ...(s.type === 'strength' ? { sets: { squat: [{ weight: 40, reps: 5 }] } } : { duration: '20', distance: s.what === 'swim' ? '400' : '3' }) } })), { kind: 'days', id: '2027-01-01', data: { alcohol: true, junk: false } }, { kind: 'settings', id: 'me', data: { race: '2027-05-16' } }];
  globalThis.fetch = async (url, o = {}) => {
    const u = String(url);
    if (u.includes('api.resend')) { if (!resendOk) return res({ m: 'no' }, 500); assert.equal(o.headers.Authorization, 'Bearer mail'); mails.push(JSON.parse(o.body)); return res({}); }
    assert.equal(o.headers.apikey, 'admin');
    if (u.includes('weekly_secret_ok')) return res(JSON.parse(o.body).given === 'right');
    if (u.includes('admin/users')) return res({ users: [{ id: 'u1', email: 'me@example.com' }] });
    if (u.includes('email_log')) { if (o.method === 'DELETE') { log.clear(); return new Response(null, { status: 204 }); } const w = JSON.parse(o.body).week; if (log.has(w)) return res({}, 409); log.add(w); return new Response(null, { status: 201 }); }
    if (u.includes('/records')) return res(records);
    throw new Error('unexpected ' + u);
  };
}
async function call(now, { secret = 'right', body = {} } = {}) {
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return RealDate.parse(now); } };
  try { const r = await handler(new Request('http://fn', { method: 'POST', headers: { 'x-weekly-secret': secret }, body: JSON.stringify(body) })); return [r.status, (await r.json()).message]; } finally { globalThis.Date = RealDate; }
}
test.after(() => { globalThis.fetch = realFetch; });

test('the file to paste is up to date', () => assert.equal(before, built));
test('strangers cannot trigger it', async () => { reset(); assert.equal((await call('2027-01-02T21:00:00Z', { secret: 'wrong' }))[0], 401); assert.equal(mails.length, 0); });
test('sends last week once at 8 am Sunday, in summer and winter', async () => {
  reset();
  assert.equal((await call('2027-01-02T21:00:05Z'))[1], 'Emails sent: 1');
  assert.equal((await call('2027-01-02T22:00:05Z'))[1], 'Emails sent: 0');
  assert.deepEqual([...log], ['2026-12-27']); assert.deepEqual(mails[0].to, ['me@example.com']);
  assert.match(mails[0].text, /every session done/); assert.match(mails[0].text, /27 Dec to 2 Jan/); assert.match(mails[0].text, /1 week/); assert.match(mails[0].text, /Strength 4/);
  assert.ok(!/undefined|NaN|null/.test(mails[0].html));
  assert.match((await call('2027-07-03T21:00:05Z'))[1], /Not Sunday/); // 7 am in winter
  assert.equal((await call('2027-07-03T22:00:05Z'))[1], 'Emails sent: 1');
});
test('a failed send is tried again an hour later', async () => {
  reset(); resendOk = false; assert.equal((await call('2027-01-02T21:00:05Z'))[0], 500);
  resendOk = true; assert.equal((await call('2027-01-02T22:00:05Z'))[1], 'Emails sent: 1');
});
test('a test email works on any day and with nothing recorded', async () => {
  reset(); records = []; assert.equal((await call('2026-12-28T03:00:00Z', { body: { test: true } }))[1], 'Emails sent: 1');
  assert.match(mails[0].subject, /^Test\./); assert.equal(log.size, 0); assert.ok(!/undefined|NaN|null/.test(mails[0].html));
});
