// All the sums. No screen code here, so the weekly email can use exactly the same rules.
import { addDays, diff } from './dates.js';
import { EXERCISES, PLAN_START, SPORTS, WEEKLY_GOAL, defaultWeek } from './plan.js';
import { weekStart } from './dates.js';

export const HABITS = { alcohol: 'Alcohol-free', junk: 'Junk-free' };
const num = v => (v === '' || v == null || !isFinite(v) ? null : Number(v));

// ---- streaks ----
export function dayStatus(db, habit, date) {
  const v = db.days[date]?.[habit];
  if (v === true || v === false) return v;
  const s = db.settings.streakStart?.[habit]; // { from, setOn }: a streak already running when the app was first used
  return s && date >= s.from && date < s.setOn ? true : null;
}

export function streak(db, habit, today) {
  let d = dayStatus(db, habit, today) === null ? addDays(today, -1) : today;
  let n = 0;
  while (dayStatus(db, habit, d) === true) { n++; d = addDays(d, -1); }
  return n;
}

export function bestStreak(db, habit, today) {
  const dates = Object.keys(db.days);
  const s = db.settings.streakStart?.[habit];
  if (s) dates.push(s.from);
  if (!dates.length) return 0;
  let best = 0, run = 0;
  for (let d = dates.sort()[0]; d <= today; d = addDays(d, 1)) {
    run = dayStatus(db, habit, d) === true ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

// Share of the days of 2027 so far. Today only joins once it has been logged.
export function yearShare(db, habit, today) {
  let end = today > '2027-12-31' ? '2027-12-31' : today;
  if (end === today && dayStatus(db, habit, today) === null) end = addDays(end, -1);
  let good = 0, elapsed = 0, blank = 0;
  for (let d = '2027-01-01'; d <= end; d = addDays(d, 1)) {
    elapsed++;
    const v = dayStatus(db, habit, d);
    if (v === true) good++;
    if (v === null) blank++;
  }
  return { good, elapsed, blank, pct: elapsed ? Math.round((good / elapsed) * 100) : null };
}

// ---- sessions ----
export const hasSetData = set => !!set && ['weight', 'reps', 'time', 'distance'].some(k => num(set[k]) !== null);
export const isDone = s => !!(s.done || num(s.duration) || num(s.distance) || s.shot || Object.values(s.sets || {}).some(a => a.some(hasSetData)));

// Default plan for the period, with anything moved, logged, added or removed laid over it.
export function sessionsBetween(db, from, to) {
  const out = new Map();
  for (let ws = weekStart(from); ws <= to; ws = addDays(ws, 7)) for (const s of defaultWeek(ws)) out.set(s.id, s);
  for (const s of Object.values(db.sessions)) out.set(s.id, s);
  return [...out.values()].filter(s => !s.deleted && s.date >= from && s.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function getSession(db, id) {
  if (db.sessions[id]) return db.sessions[id];
  const m = /^s-(\d{4}-\d\d-\d\d)-\d$/.exec(id);
  return m ? defaultWeek(m[1]).find(s => s.id === id) : undefined;
}

const doneSessions = db => Object.values(db.sessions).filter(s => !s.deleted && isDone(s)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

// Every time an exercise was recorded, oldest first.
export function history(db, ex, before = '9999', skipId) {
  return doneSessions(db).filter(s => s.id !== skipId && s.date <= before && s.sets?.[ex]?.some(hasSetData)).map(s => {
    const sets = s.sets[ex].filter(hasSetData);
    const w = sets.map(x => num(x.weight)).filter(x => x !== null);
    return { date: s.date, sets, top: w.length ? Math.max(...w) : null };
  });
}

// True when every set last time reached the target reps at the same weight.
export function readyForMore(last, sets, target) {
  return !!last && typeof target === 'number' && last.top > 0 && last.sets.length >= sets && last.sets.every(s => num(s.weight) === last.top && num(s.reps) >= target);
}

export function weightChanges(db, from, to) {
  const ups = [], stalled = [];
  for (const [ex, { name }] of Object.entries(EXERCISES)) {
    const h = history(db, ex, to).filter(x => x.top > 0);
    if (!h.length) continue;
    const before = h.filter(x => x.date < from), now = h.filter(x => x.date >= from);
    const prev = Math.max(0, ...before.map(x => x.top)), top = Math.max(0, ...now.map(x => x.top));
    if (before.length && top > prev) { ups.push({ ex, name, from: prev, to: top }); continue; }
    const best = Math.max(prev, top), since = h.find(x => x.top === best).date;
    const weeks = Math.floor(diff(since, to) / 7);
    if (diff(since, to) >= 21 && h.slice(-1)[0].date > since) stalled.push({ ex, name, weight: best, weeks });
  }
  stalled.sort((a, b) => b.weeks - a.weeks);
  return { ups, stalled };
}

// ---- cardio ----
const mmss = m => { const s = Math.round(m * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export function speedText(sport, min, dist) {
  if (!min || !dist) return '';
  if (sport === 'run') return `${mmss(min / dist)} per km`;
  if (sport === 'swim') return `${mmss(min / (dist / 100))} per 100 m`;
  if (sport === 'bike') return `${(dist / (min / 60)).toFixed(1)} km/h`;
  return `${(dist / min).toFixed(1)} floors a minute`;
}

export function cardioProgress(db, from, to) {
  const out = [], all = doneSessions(db).filter(s => s.type === 'cardio');
  for (const [sport, { name, unit }] of Object.entries(SPORTS)) {
    const mine = all.filter(s => s.what === sport).map(s => ({ date: s.date, min: num(s.duration) || 0, dist: num(s.distance) || 0 }));
    const now = mine.filter(s => s.date >= from && s.date <= to);
    if (!now.length) continue;
    const past = mine.filter(s => s.date < from), recent = past.filter(s => s.date >= addDays(from, -42));
    const sum = (a, k) => a.reduce((t, s) => t + s[k], 0);
    const speed = a => { const b = a.filter(s => s.min && s.dist); return b.length ? sum(b, 'dist') / sum(b, 'min') : null; };
    const v = speed(now), old = speed(recent);
    const change = v && old ? Math.round((v / old - 1) * 100) : null;
    const longest = Math.max(...now.map(s => s.dist)), oldLongest = Math.max(0, ...past.map(s => s.dist));
    const timed = now.filter(s => s.min && s.dist);
    out.push({ sport, name, unit, dist: +sum(now, 'dist').toFixed(2), min: sum(now, 'min'), pace: speedText(sport, sum(timed, 'min'), sum(timed, 'dist')), change, longest: oldLongest && longest > oldLongest ? longest : null });
  }
  return out;
}

// ---- full training weeks ----
// Counts what was done from Sunday to Saturday, so moving days, swapping cardio or adding extras never hurts.
export function weekProgress(db, ws) {
  const done = sessionsBetween(db, ws, addDays(ws, 6)).filter(isDone), count = t => Math.min(WEEKLY_GOAL[t], done.filter(s => s.type === t).length);
  const strength = count('strength'), cardio = count('cardio'), goal = WEEKLY_GOAL.strength + WEEKLY_GOAL.cardio;
  return { strength, cardio, done: strength + cardio, goal, full: strength + cardio === goal };
}
// ws is the latest week to look at. While it is still in progress it can add to the streak but not break it.
export function weekStreak(db, ws, inProgress) {
  const now = weekProgress(db, ws), last = inProgress && !now.full ? addDays(ws, -7) : ws;
  let streak = 0, best = 0, good = 0, total = 0;
  for (let w = PLAN_START; w <= last; w = addDays(w, 7)) {
    const full = weekProgress(db, w).full;
    streak = full ? streak + 1 : 0; best = Math.max(best, streak);
    if (w <= '2027-12-31') { total++; if (full) good++; }
  }
  return { streak, best, good, total, pct: total ? Math.round((good / total) * 100) : null, now };
}

// ---- weekly update (Sunday to Saturday) ----
export function weeklyReport(db, ws, today) {
  const end = addDays(ws, 6), asOf = today < end ? today : end;
  const list = sessionsBetween(db, ws, end), done = list.filter(isDone);
  const strength = done.filter(s => s.type === 'strength').length, cardio = done.length - strength;
  const { ups, stalled } = weightChanges(db, ws, asOf);
  const cardioRows = cardioProgress(db, ws, asOf);
  const habits = Object.keys(HABITS).map(h => ({ habit: h, name: HABITS[h], streak: streak(db, h, asOf), best: bestStreak(db, h, asOf), ...yearShare(db, h, asOf) }));
  const left = list.length - done.length;
  let headline, message;
  if (list.length && !left) { headline = 'every session done'; message = 'You finished everything on the calendar. That consistency is what gets you to a start line.'; }
  else if (ups.length) { headline = 'getting stronger'; message = `You lifted more than ever on ${ups.length} exercise${ups.length > 1 ? 's' : ''}.`; }
  else if (done.length) { headline = 'good work banked'; message = `${done.length} session${done.length > 1 ? 's' : ''} done. Every one of them counts.`; }
  else if (habits.some(h => h.streak > 0)) { headline = 'streaks going strong'; message = 'No training recorded this week, but your healthy days are adding up.'; }
  else { headline = 'a clean page'; message = 'Nothing recorded yet. One session or one healthy day gets things moving.'; }
  return { ws, end, inProgress: today <= end, headline, message, strength, cardio, planned: list.length, done: done.length, weeks: weekStreak(db, ws, today <= end), ups, stalled, cardioRows, habits };
}
