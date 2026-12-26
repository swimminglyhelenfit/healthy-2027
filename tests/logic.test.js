import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';
import { addDays, today, weekStart, fmt } from '../js/dates.js';
import { WORKOUTS, EXERCISES, defaultWeek, cardioTarget, SPORTS, workoutMinutes, SUPERSETS, PLAN_START } from '../js/plan.js';

const mk = (o = {}) => ({ days: {}, sessions: {}, notes: {}, settings: {}, ...o });
const days = (from, n, v) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(from, i), v]));
const lift = (date, ex, w, reps = 5) => ({ id: 'x-' + date + ex, date, type: 'strength', what: 1, sets: { [ex]: [{ weight: w, reps }] } });
const cardio = (date, what, duration, distance) => ({ id: 'c-' + date, date, type: 'cardio', what, duration, distance });
const S = (...a) => Object.fromEntries(a.map(s => [s.id, s]));

test('Melbourne date, including daylight saving', () => {
  assert.equal(today(new Date('2027-01-01T12:59:00Z')), '2027-01-01');
  assert.equal(today(new Date('2027-01-01T13:01:00Z')), '2027-01-02');
  assert.equal(today(new Date('2027-07-01T13:59:00Z')), '2027-07-01');
  assert.equal(weekStart('2027-01-09'), '2027-01-03');
  assert.equal(fmt('2027-05-16', { weekday: 'long' }), 'Sunday');
});
test('six different workouts use every exercise', () => {
  const all = Object.values(WORKOUTS).map(w => w.items.map(i => i[0]));
  assert.equal(all.length, 6);
  assert.equal(new Set(all.map(a => [...a].sort().join())).size, 6);
  assert.deepEqual([...new Set(all.flat())].sort(), Object.keys(EXERCISES).sort());
  assert.equal(Object.keys(EXERCISES).length, 20);
});
test('every workout fits 30 to 45 minutes and keeps to one kind of equipment', () => {
  const cable = ['latpull', 'row', 'facepull', 'fly', 'pallof', 'abduction', 'adduction', 'kneeraise'];
  for (const n in WORKOUTS) {
    const m = workoutMinutes(n); assert.ok(m >= 30 && m <= 45, `${n}: ${m}`);
    for (const [ex] of WORKOUTS[n].items) assert.equal(cable.includes(ex), WORKOUTS[n].kit === 'cable', ex);
  }
});
test('hip abduction and adduction are always a back to back pair', () => {
  let seen = 0;
  for (const { items } of Object.values(WORKOUTS)) for (const [a, b] of SUPERSETS) {
    const i = items.findIndex(x => x[0] === a), j = items.findIndex(x => x[0] === b);
    if (i < 0 && j < 0) continue;
    assert.equal(j, i + 1); assert.equal(items[i][1], items[j][1]); seen++;
  }
  assert.equal(seen, 2);
});
test('each week is 3 strength + 2 cardio and repeats fortnightly', () => {
  const w = n => defaultWeek(addDays(PLAN_START, 7 * n));
  const st = n => w(n).filter(s => s.type === 'strength').map(s => s.what);
  assert.deepEqual(st(0), [1, 2, 3]); assert.deepEqual(st(1), [4, 5, 6]); assert.deepEqual(st(2), [1, 2, 3]);
  for (let n = 0; n < 12; n++) assert.equal(w(n).filter(s => s.type === 'cardio').length, 2);
  assert.deepEqual(defaultWeek('2026-12-20'), []);
  assert.equal(weekStart(PLAN_START), PLAN_START);
  assert.deepEqual([w(0)[0].date, w(0)[0].what], ['2026-12-28', 1]);
});
test('streak: unlogged today does not break it, a slip or gap does', () => {
  const db = mk({ days: days('2027-01-01', 5, { alcohol: true }) });
  assert.equal(L.streak(db, 'alcohol', '2027-01-06'), 5);
  assert.equal(L.streak(db, 'alcohol', '2027-01-05'), 5);
  assert.equal(L.streak(db, 'alcohol', '2027-01-07'), 0);
  db.days['2027-01-06'] = { alcohol: false };
  assert.equal(L.streak(db, 'alcohol', '2027-01-06'), 0);
  assert.equal(L.bestStreak(db, 'alcohol', '2027-01-06'), 5);
  assert.equal(L.streak(db, 'junk', '2027-01-06'), 0);
});
test('a streak that began before the app counts', () => {
  const db = mk({ settings: { streakStart: { alcohol: { from: '2026-12-20', setOn: '2026-12-26' } } } });
  db.days['2026-12-26'] = { alcohol: true };
  assert.equal(L.streak(db, 'alcohol', '2026-12-26'), 7);
});
test('share of 2027 so far', () => {
  const db = mk({ days: { ...days('2027-01-01', 24, { junk: true }), ...days('2027-01-25', 6, { junk: false }) } });
  assert.deepEqual(L.yearShare(db, 'junk', '2027-01-30'), { good: 24, elapsed: 30, blank: 0, pct: 80 });
  assert.equal(L.yearShare(db, 'junk', '2027-01-31').elapsed, 30);
  assert.equal(L.yearShare(db, 'junk', '2026-12-28').pct, null);
});
test('moved, removed and cross-week sessions', () => {
  const db = mk({ sessions: S({ id: 's-2027-01-03-0', date: '2027-01-12', type: 'strength', what: 1 }, { id: 's-2027-01-03-1', date: '2027-01-05', deleted: true, type: 'cardio', what: 'swim' }) });
  assert.equal(L.sessionsBetween(db, '2027-01-03', '2027-01-09').length, 3);
  assert.equal(L.sessionsBetween(db, '2027-01-10', '2027-01-16').length, 6);
});
test('weight up, first time and stalled', () => {
  const db = mk({ sessions: S(lift('2027-01-04', 'squat', 40), lift('2027-01-14', 'squat', 45), lift('2027-01-04', 'deadlift', 60), lift('2027-01-14', 'deadlift', 60), lift('2027-01-26', 'deadlift', 60), lift('2027-01-14', 'row', 20)) });
  let r = L.weightChanges(db, '2027-01-10', '2027-01-16');
  assert.deepEqual(r.ups.map(u => [u.ex, u.from, u.to]), [['squat', 40, 45]]);
  assert.equal(r.stalled.length, 0);
  r = L.weightChanges(db, '2027-01-24', '2027-01-30');
  assert.deepEqual(r.stalled.map(s => [s.ex, s.weeks]), [['deadlift', 3]]);
});
test('cardio pace and improvement', () => {
  const db = mk({ sessions: S(cardio('2027-01-09', 'run', 21, 3), cardio('2027-01-19', 'run', 24, 4), cardio('2027-01-20', 'stairs', 20, 60)) });
  const [run, stairs] = L.cardioProgress(db, '2027-01-17', '2027-01-23');
  assert.equal(run.pace, '6:00 per km'); assert.equal(run.change, 17); assert.equal(run.longest, 4);
  assert.equal(stairs.pace, '3.0 floors a minute');
  assert.equal(L.speedText('swim', 10, 400), '2:30 per 100 m');
});
test('ready for more weight only after hitting every rep', () => {
  const last = { top: 40, sets: [{ weight: '40', reps: '5' }, { weight: '40', reps: '5' }] };
  assert.equal(L.readyForMore(last, 2, 5), true);
  assert.equal(L.readyForMore(last, 3, 5), false);
  assert.equal(L.readyForMore(last, 2, 6), false);
});
test('weekly report', () => {
  const db = mk({ days: days('2027-01-01', 9, { alcohol: true, junk: true }), sessions: S(...defaultWeek('2027-01-03').map(s => ({ ...s, done: true }))) });
  const r = L.weeklyReport(db, '2027-01-03', '2027-01-10');
  assert.equal(r.headline, 'every session done'); assert.equal(r.strength, 3); assert.equal(r.cardio, 2); assert.equal(r.habits[0].streak, 9); assert.equal(r.habits[0].pct, 100); assert.equal(r.inProgress, false);
  assert.equal(L.weeklyReport(mk(), '2027-02-07', '2027-02-14').done, 0);
});
test('full training weeks: streak, extras, gaps and the week in progress', () => {
  const week = (n, skip = -1) => defaultWeek(addDays('2026-12-27', 7 * n)).filter((_, i) => i !== skip).map(s => ({ ...s, done: true }));
  const db = mk({ sessions: S(...week(0), ...week(1, 1), ...week(2), ...week(3), ...week(4, 0)) });
  let r = L.weekStreak(db, '2027-01-24', true);
  assert.deepEqual([r.streak, r.best, r.good, r.total, r.pct, r.now.done], [2, 2, 3, 4, 75, 4]);
  assert.equal(L.weekStreak(db, '2027-01-24', false).streak, 0);
  // an extra cardio does not stand in for a missed strength session, an extra strength does count
  db.sessions.a = { id: 'a', date: '2027-01-25', type: 'cardio', what: 'stairs', done: true };
  assert.equal(L.weekStreak(db, '2027-01-24', true).streak, 2);
  db.sessions.b = { id: 'b', date: '2027-01-30', type: 'strength', what: 2, done: true };
  assert.equal(L.weekStreak(db, '2027-01-24', true).streak, 3);
  assert.equal(L.weekStreak(mk(), '2026-12-20', true).pct, null);
  assert.equal(L.weeklyReport(db, '2027-01-03', '2027-01-30').weeks.streak, 0);
  assert.equal(L.weeklyReport(db, '2027-01-10', '2027-01-30').weeks.streak, 1);
});
test('cardio targets build then taper', () => {
  assert.equal(cardioTarget('run', '2027-01-02').text, '3 km');
  assert.equal(cardioTarget('swim', '2027-05-01').text, '1000 m');
  assert.equal(cardioTarget('bike', '2027-05-10').text, '15 km');
  for (const s in SPORTS) for (let d = '2027-01-03'; d < '2027-12-31'; d = addDays(d, 9)) assert.ok(!/NaN|undefined|\.\d{3}/.test(JSON.stringify(cardioTarget(s, d))));
});
