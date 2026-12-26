import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defaultWeek } from '../js/plan.js';

const file = new URL('../supabase/google/weekly-email.gs', import.meta.url), before = readFileSync(file, 'utf8');
execFileSync('node', [new URL('../supabase/build-email.mjs', import.meta.url).pathname]);
const built = readFileSync(file, 'utf8'), code = '12345678-1234-1234-1234-123456789abc'.repeat(2);
const week = [...defaultWeek('2026-12-27').map(s => ({ kind: 'sessions', id: s.id, data: { ...s, done: true, ...(s.type === 'strength' ? { sets: { squat: [{ weight: 40, reps: 5 }] } } : { duration: '20', distance: s.what === 'swim' ? '400' : '3' }) } })), { kind: 'days', id: '2027-01-01', data: { alcohol: true, junk: false } }, { kind: 'settings', id: 'me', data: { race: '2027-05-16' } }];

// A stand-in for Google's services. Intl is taken away because Google's version of it is not worth relying on.
function google(now, { entries = week, paste = code, fails = 0 } = {}) {
  const g = { mails: [], triggers: [], props: {}, sleeps: 0, now, fails };
  const FakeDate = class extends Date { constructor(...a) { super(...(a.length ? a : [g.now])); } static now() { return Date.parse(g.now); } };
  const chain = t => new Proxy({}, { get: (_, k) => (...a) => { if (k === 'create') { g.triggers.push(t); return t; } t[k] = a[0]; return chain(t); } });
  const ctx = vm.createContext({
    console: { log() {} }, Intl: undefined,
    Utilities: { sleep: () => g.sleeps++, formatDate: (d, timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(+d)) },
    UrlFetchApp: { fetch: (url, o) => { assert.match(url, /rpc\/weekly_entries$/); if (g.fails-- > 0) return { getResponseCode: () => 500, getContentText: () => 'down' }; assert.equal(JSON.parse(o.payload).code, code); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(entries) }; } },
    MailApp: { sendEmail: m => g.mails.push(m) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'me@example.com' }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => g.props[k] ?? null, setProperty: (k, v) => { g.props[k] = v; } }) },
    ScriptApp: { WeekDay: { SUNDAY: 'SUN' }, getProjectTriggers: () => g.triggers.map(t => ({ getHandlerFunction: () => t.name, t })), deleteTrigger: x => { g.triggers = g.triggers.filter(t => t !== x.t); }, newTrigger: name => chain({ name }) },
  });
  ctx.Date = FakeDate;
  vm.runInContext(built.replace('PASTE YOUR PRIVATE CODE HERE', paste), ctx);
  g.run = f => vm.runInContext(f + '()', ctx);
  return g;
}
const clean = m => assert.ok(!/undefined|NaN|null/.test(m.htmlBody + m.subject + m.body));

test('the file to paste is up to date and holds no code', () => { assert.equal(before, built); assert.match(built, /^const PRIVATE_CODE = 'PASTE YOUR/); });
test('Sunday: sends last week, once', () => {
  const g = google('2027-01-02T21:20:00Z'); g.run('sendWeekly'); g.run('sendWeekly');
  assert.equal(g.mails.length, 1); const m = g.mails[0]; clean(m);
  assert.equal(m.to, 'me@example.com'); assert.match(m.body, /27 Dec to 2 Jan/); assert.match(m.body, /every session done/); assert.match(m.body, /Strength 4/); assert.match(m.body, /1 week/);
});
test('a failed send is tried again, then reported', () => {
  const g = google('2027-01-02T21:20:00Z', { fails: 2 }); g.run('sendWeekly'); assert.equal(g.mails.length, 1); assert.equal(g.sleeps, 2);
  const h = google('2027-01-02T21:20:00Z', { fails: 9 }); assert.throws(() => h.run('sendWeekly'), /Could not read/); assert.equal(h.props.sent, undefined);
});
test('set up sends a test with nothing recorded and leaves one schedule', () => {
  const g = google('2026-12-27T03:00:00Z', { entries: [] }); g.run('setUp'); g.run('setUp');
  assert.equal(g.mails.length, 2); clean(g.mails[0]); assert.match(g.mails[0].subject, /^Test\./); assert.equal(g.props.sent, undefined);
  assert.deepEqual(g.triggers.map(t => ({ ...t })), [{ name: 'sendWeekly', timeBased: undefined, onWeekDay: 'SUN', atHour: 8, inTimezone: 'Australia/Melbourne' }]);
});
test('a missing code gives a plain message', () => { const g = google('2026-12-27T03:00:00Z', { paste: 'PASTE YOUR PRIVATE CODE HERE' }); assert.throws(() => g.run('setUp'), /Paste your private code/); assert.equal(g.triggers.length, 0); });
