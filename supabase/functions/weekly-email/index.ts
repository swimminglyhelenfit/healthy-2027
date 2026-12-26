// @ts-nocheck
// Made by supabase/build-email.mjs. Change the files it joins, not this one.

// Dates are plain 'YYYY-MM-DD' strings in Melbourne time, so daylight saving never shifts a day.
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const diff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dow = d => new Date(d + 'T00:00:00Z').getUTCDay(); // 0 = Sunday
const weekStart = d => addDays(d, -dow(d));
const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const fmt = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', ...o }).format(new Date(d + 'T00:00:00Z'));

// The training plan: exercises, the six workouts, and the default weekly layout.


const PLAN_START = '2026-12-27'; // always a Sunday
const WEEKLY_GOAL = { strength: 3, cardio: 2 }; // what makes a full training week
const PLACEHOLDER_RACE = '2027-05-16'; // used until a real race date is set

// fields: which boxes show by default when recording. The rest are one tap away.
const EXERCISES = {
  squat: { name: 'Barbell squat', fields: ['weight', 'reps'] },
  deadlift: { name: 'Deadlift', fields: ['weight', 'reps'] },
  hipthrust: { name: 'Hip thrust', fields: ['weight', 'reps'] },
  lunge: { name: 'Walking lunge', fields: ['weight', 'reps'] },
  abduction: { name: 'Hip abduction', fields: ['weight', 'reps'] },
  adduction: { name: 'Hip adduction', fields: ['weight', 'reps'] },
  calf: { name: 'Calf raise', fields: ['weight', 'reps'] },
  carry: { name: "Farmer's carry", fields: ['weight', 'distance'] },
  dbbench: { name: 'Dumbbell bench press', fields: ['weight', 'reps'] },
  hkpress: { name: 'Half kneeling shoulder press', fields: ['weight', 'reps'] },
  pushpress: { name: 'Barbell push press', fields: ['weight', 'reps'] },
  fly: { name: 'Cable fly', fields: ['weight', 'reps'] },
  triceps: { name: 'Lying tricep extension', fields: ['weight', 'reps'] },
  row: { name: 'Single arm cable row', fields: ['weight', 'reps'] },
  latpull: { name: 'Lat pulldown', fields: ['weight', 'reps'] },
  facepull: { name: 'Cable face pull', fields: ['weight', 'reps'] },
  pallof: { name: 'Kneeling Pallof press', fields: ['weight', 'reps'] },
  kneeraise: { name: 'Ab knee raise', fields: ['reps'] },
  plank: { name: 'Plank', fields: ['time'] },
  oblique: { name: 'Weighted oblique crunch', fields: ['weight', 'reps'] },
};

// Grouped by equipment so there is little walking around. Workouts 2 and 5 are cables and machines, the rest free weights.
// [exercise, sets, target, note]. A plain number target means reps.
const WORKOUTS = {
  1: { focus: 'Free weights: squat', kit: 'free', items: [['squat', 4, 5], ['dbbench', 3, 8], ['calf', 3, 12], ['plank', 2, '45 sec']] },
  2: { focus: 'Cables and machines', kit: 'cable', items: [['latpull', 3, 10], ['row', 3, 10, 'each side'], ['fly', 2, 12], ['pallof', 2, 10, 'each side'], ['abduction', 3, 15], ['adduction', 3, 15]] },
  3: { focus: 'Free weights: deadlift', kit: 'free', items: [['deadlift', 4, 5], ['hkpress', 3, 8, 'each side'], ['lunge', 3, 10, 'each side'], ['oblique', 2, 12, 'each side']] },
  4: { focus: 'Free weights: press', kit: 'free', items: [['pushpress', 4, 5], ['squat', 3, 8], ['triceps', 3, 12], ['carry', 3, '40 m']] },
  5: { focus: 'Cables and machines', kit: 'cable', items: [['latpull', 3, 8], ['row', 3, 8, 'each side'], ['facepull', 2, 15], ['kneeraise', 2, 12], ['abduction', 3, 15], ['adduction', 3, 15]] },
  6: { focus: 'Free weights: hips', kit: 'free', items: [['deadlift', 3, 6], ['dbbench', 3, 6], ['hipthrust', 3, 10], ['plank', 2, '60 sec']] },
};

// Pairs done back to back on one machine, with the rest after the second. Always list them next to each other.
const SUPERSETS = [['abduction', 'adduction']];

// Estimated minutes: 5 to warm up, 2 of rest between sets, plus the lifting itself.
function workoutMinutes(n) {
  let sets = 0, secs = 0;
  for (const [ex, count, target, each] of WORKOUTS[n].items) { if (!SUPERSETS.some(p => p[1] === ex)) sets += count; secs += count * (/sec/.test(target) ? parseInt(target) : each ? 75 : 45); }
  return Math.round(5 + (sets - 1) * 2 + secs / 60);
}

const SPORTS = {
  run: { name: 'Run', unit: 'km' },
  swim: { name: 'Swim', unit: 'm' },
  bike: { name: 'Indoor cycle', unit: 'km' },
  stairs: { name: 'Stair climber', unit: 'floors' },
};

// Two cardio sessions a week, so the three triathlon sports rotate over three weeks.
const CARDIO_PAIRS = [['swim', 'run'], ['bike', 'swim'], ['run', 'bike']];

function defaultWeek(ws) {
  const n = diff(PLAN_START, ws) / 7;
  if (n < 0) return [];
  const first = n % 2 ? 4 : 1;
  const [c1, c2] = CARDIO_PAIRS[n % 3];
  const layout = [[1, 'strength', first], [2, 'cardio', c1], [3, 'strength', first + 1], [5, 'strength', first + 2], [6, 'cardio', c2]];
  return layout.map(([day, type, what], i) => ({ id: `s-${ws}-${i}`, date: addDays(ws, day), type, what }));
}

const RANGE = { run: [3, 6, 0.5], swim: [400, 1000, 50], bike: [15, 25, 1] };

function cardioTarget(sport, date, race) {
  race ||= PLACEHOLDER_RACE;
  const toRace = diff(date, race);
  if (sport === 'stairs') return { text: '20 to 30 min', tip: 'Climb at a steady pace. Good leg endurance on a day you skip the run or bike.' };
  if (toRace === 0) return { text: '750 m swim, 20 km bike, 5 km run', tip: 'Race day. Start easier than you think you should.' };
  const [lo, hi, step] = RANGE[sport];
  let p = Math.min(1, Math.max(0, diff(PLAN_START, date) / Math.max(1, diff(PLAN_START, race) - 14)));
  let amount = lo + (hi - lo) * p;
  const taper = toRace > 0 && toRace <= 14;
  if (taper) amount = hi * 0.6;
  amount = Math.round(amount / step) * step;
  const hard = (diff(PLAN_START, weekStart(date)) / 7) % 2 === 1;
  let tip;
  if (taper) tip = 'Race is close. Keep it short and easy so you arrive fresh.';
  else if (sport === 'bike' && toRace > 14 && toRace <= 70) tip = 'Finish with a 10 minute easy run straight off the bike. It trains the change of legs you need on race day.';
  else if (hard) tip = { run: 'Include 5 x 2 min faster, with 2 min easy between.', swim: 'Break it into 50 m or 100 m repeats with 20 sec rest.', bike: 'Include 4 x 4 min hard, with 3 min easy between.' }[sport];
  else tip = 'Steady effort. You should be able to speak in short sentences.';
  return { text: `${amount} ${SPORTS[sport].unit}`, tip };
}

// All the sums. No screen code here, so the weekly email can use exactly the same rules.




const HABITS = { alcohol: 'Alcohol-free', junk: 'Junk-free' };
const num = v => (v === '' || v == null || !isFinite(v) ? null : Number(v));

// ---- streaks ----
function dayStatus(db, habit, date) {
  const v = db.days[date]?.[habit];
  if (v === true || v === false) return v;
  const s = db.settings.streakStart?.[habit]; // { from, setOn }: a streak already running when the app was first used
  return s && date >= s.from && date < s.setOn ? true : null;
}

function streak(db, habit, today) {
  let d = dayStatus(db, habit, today) === null ? addDays(today, -1) : today;
  let n = 0;
  while (dayStatus(db, habit, d) === true) { n++; d = addDays(d, -1); }
  return n;
}

function bestStreak(db, habit, today) {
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
function yearShare(db, habit, today) {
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
const hasSetData = set => !!set && ['weight', 'reps', 'time', 'distance'].some(k => num(set[k]) !== null);
const isDone = s => !!(s.done || num(s.duration) || num(s.distance) || s.shot || Object.values(s.sets || {}).some(a => a.some(hasSetData)));

// Default plan for the period, with anything moved, logged, added or removed laid over it.
function sessionsBetween(db, from, to) {
  const out = new Map();
  for (let ws = weekStart(from); ws <= to; ws = addDays(ws, 7)) for (const s of defaultWeek(ws)) out.set(s.id, s);
  for (const s of Object.values(db.sessions)) out.set(s.id, s);
  return [...out.values()].filter(s => !s.deleted && s.date >= from && s.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

function getSession(db, id) {
  if (db.sessions[id]) return db.sessions[id];
  const m = /^s-(\d{4}-\d\d-\d\d)-\d$/.exec(id);
  return m ? defaultWeek(m[1]).find(s => s.id === id) : undefined;
}

const doneSessions = db => Object.values(db.sessions).filter(s => !s.deleted && isDone(s)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

// Every time an exercise was recorded, oldest first.
function history(db, ex, before = '9999', skipId) {
  return doneSessions(db).filter(s => s.id !== skipId && s.date <= before && s.sets?.[ex]?.some(hasSetData)).map(s => {
    const sets = s.sets[ex].filter(hasSetData);
    const w = sets.map(x => num(x.weight)).filter(x => x !== null);
    return { date: s.date, sets, top: w.length ? Math.max(...w) : null };
  });
}

// True when every set last time reached the target reps at the same weight.
function readyForMore(last, sets, target) {
  return !!last && typeof target === 'number' && last.top > 0 && last.sets.length >= sets && last.sets.every(s => num(s.weight) === last.top && num(s.reps) >= target);
}

function weightChanges(db, from, to) {
  const ups = [], stalled = [];
  for (const [ex, { name }] of Object.entries(EXERCISES)) {
    const h = history(db, ex, to).filter(x => x.top > 0);
    if (!h.length) continue;
    const before = h.filter(x => x.date < from), now = h.filter(x => x.date >= from);
    const prev = Math.max(0, ...before.map(x => x.top)), top = Math.max(0, ...now.map(x => x.top));
    if (before.length && top > prev) { ups.push({ ex, name, from: prev, to: top }); continue; }
    const best = Math.max(prev, top), since = h.find(x => x.top === best).date;
    const weeks = Math.floor(diff(since, to) / 7);
    if (diff(since, to) >= 21 && h.at(-1).date > since) stalled.push({ ex, name, weight: best, weeks });
  }
  stalled.sort((a, b) => b.weeks - a.weeks);
  return { ups, stalled };
}

// ---- cardio ----
const mmss = m => { const s = Math.round(m * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function speedText(sport, min, dist) {
  if (!min || !dist) return '';
  if (sport === 'run') return `${mmss(min / dist)} per km`;
  if (sport === 'swim') return `${mmss(min / (dist / 100))} per 100 m`;
  if (sport === 'bike') return `${(dist / (min / 60)).toFixed(1)} km/h`;
  return `${(dist / min).toFixed(1)} floors a minute`;
}

function cardioProgress(db, from, to) {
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
function weekProgress(db, ws) {
  const done = sessionsBetween(db, ws, addDays(ws, 6)).filter(isDone), count = t => Math.min(WEEKLY_GOAL[t], done.filter(s => s.type === t).length);
  const strength = count('strength'), cardio = count('cardio'), goal = WEEKLY_GOAL.strength + WEEKLY_GOAL.cardio;
  return { strength, cardio, done: strength + cardio, goal, full: strength + cardio === goal };
}
// ws is the latest week to look at. While it is still in progress it can add to the streak but not break it.
function weekStreak(db, ws, inProgress) {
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
function weeklyReport(db, ws, today) {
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

// The look and words of the Sunday email. Email apps only understand simple tables and inline styles.




function weeklyEmail(db, ws, today) {
  const r = weeklyReport(db, ws, today), n = (x, w) => `${x} ${w}${x === 1 ? '' : 's'}`, short = d => fmt(d, { day: 'numeric', month: 'short' });
  const ink = '#4a5399', serif = "Georgia,'Times New Roman',serif", sans = 'Arial,Helvetica,sans-serif';
  const row = (a, small, b) => `<tr><td style="padding:12px 0;border-bottom:1px solid #d9d6ea;font:16px/1.4 ${sans};color:${ink}"><b>${a}</b>${small ? `<br><span style="font-size:14px">${small}</span>` : ''}</td><td align="right" style="padding:12px 0 12px 12px;border-bottom:1px solid #d9d6ea;font:20px/1.2 ${serif};color:${ink}">${b}</td></tr>`;
  const part = (title, inner) => `<h2 style="margin:34px 0 6px;font:26px/1.1 ${serif};color:${ink}">${title}</h2>${inner}`;
  const table = rows => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join('')}</table>`;
  const text = t => `<p style="margin:8px 0;font:16px/1.5 ${sans};color:${ink}">${t}</p>`;
  const change = c => (c.change === null ? 'Your next one will show a comparison' : c.change > 0 ? `${c.change}% faster than recent weeks` : c.change < 0 ? `${-c.change}% slower than recent weeks` : 'Same speed as recent weeks');
  const streaks = [...r.habits.map(h => row(h.name, h.pct === null ? '' : `${h.pct}% of 2027 so far`, n(h.streak, 'day'))), row('Full training', r.weeks.pct === null ? '' : `${r.weeks.pct}% of weeks so far`, n(r.weeks.streak, 'week'))];
  const missing = Array.from({ length: 7 }, (_, i) => addDays(ws, i)).filter(d => d < today && ['alcohol', 'junk'].some(h => dayStatus(db, h, d) === null));
  const from = today > r.end ? addDays(r.end, 1) : addDays(today, 1), next = sessionsBetween(db, from, addDays(from, 6));
  const race = db.settings.race, toRace = race ? diff(today, race) : -1;
  const body = [
    part('streaks', table(streaks) + (missing.length ? text(`${missing.length === 1 ? fmt(missing[0], { weekday: 'long' }) + ' is' : n(missing.length, 'day') + ' are'} not fully filled in. Open Streaks in the app to catch up.`) : '')),
    part('weights that went up', r.ups.length ? table(r.ups.map(u => row(u.name, `from ${u.from} kg`, `${u.to} kg`))) : text('No new best weights this week.')),
    part('time to push', r.stalled.length ? text('These have not gone up for three weeks or more. Pick one and try a small increase.') + table(r.stalled.map(u => row(u.name, `for ${n(u.weeks, 'week')}`, `${u.weight} kg`))) : text('Nothing is stuck. Exercises show here after three weeks at the same weight.')),
    part('cardio', r.cardioRows.length ? table(r.cardioRows.map(c => row(c.name, (c.longest ? 'Your longest yet. ' : '') + change(c) + (c.pace ? `<br>${c.pace}` : ''), c.dist ? `${c.dist} ${c.unit}` : `${c.min} min`))) : text('No cardio recorded this week.')),
    part('the week ahead', next.length ? table(next.map(s => row(s.type === 'strength' ? `Strength ${s.what}` : SPORTS[s.what].name, s.type === 'strength' ? WORKOUTS[s.what].focus : cardioTarget(s.what, s.date, race).text, fmt(s.date, { weekday: 'short' })))) : text('Nothing planned yet.')),
    toRace >= 0 ? part('triathlon', text(`${n(toRace, 'day')} to go.`)) : '',
  ].join('');
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#faf4f3"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#faf4f3"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td bgcolor="#e8cad2" style="padding:34px 24px 30px;background:linear-gradient(180deg,#d1cfe5 0%,#dacddc 28%,#e8cad2 52%,#f0cab1 76%,#f5c9a2 100%)"><p style="margin:0 0 14px;font:14px/1.3 ${sans};color:${ink}">Healthy 2027, ${short(ws)} to ${short(r.end)}${r.inProgress ? ', so far' : ''}</p><h1 style="margin:0 0 10px;font:44px/1.05 ${serif};color:${ink}">${r.headline}</h1><p style="margin:0;font:17px/1.45 ${sans};color:${ink}">${r.message}</p><p style="margin:20px 0 0;font:17px/1.45 ${sans};color:${ink}"><b>${r.strength}</b> strength and <b>${r.cardio}</b> cardio done, of ${r.planned} planned</p></td></tr>
<tr><td style="padding:0 24px 30px">${body}<p style="margin:34px 0 0"><a href="https://swimminglyhelenfit.github.io/healthy-2027/" style="display:block;padding:16px;background:#5b64a4;color:#ffffff;text-align:center;text-decoration:none;font:bold 16px ${sans};border-radius:4px">Open the app</a></p></td></tr></table></td></tr></table></body></html>`;
  const plain = html.replace(/<head>.*?<\/head>/s, '').replace(/<\/(p|h1|h2|tr)>|<br>/g, '\n').replace(/<\/td>/g, '  ').replace(/<[^>]+>/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return { subject: `Your week: ${r.headline}`, html, text: plain };
}

// Runs in Supabase. The schedule in email.sql calls it on Sunday mornings.



const env = k => Deno.env.get(k);
const adminKey = () => { try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older projects */ } return env('SUPABASE_SERVICE_ROLE_KEY'); };
async function admin(path, options = {}) {
  const key = adminKey();
  return fetch(env('SUPABASE_URL') + path, { ...options, headers: { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', ...options.headers } });
}
async function must(r, what) { if (!r.ok) throw new Error(`${what}: ${r.status} ${(await r.text()).slice(0, 300)}`); return r; }

async function recordsFor(user) {
  const db = { days: {}, sessions: {}, notes: {}, settings: {} };
  for (let offset = 0; ; offset += 500) {
    const list = await (await must(await admin(`/rest/v1/records?select=kind,id,data&user_id=eq.${user}&kind=neq.notes&order=kind,id&limit=500&offset=${offset}`), 'Reading records')).json();
    for (const r of list) { if (r.kind === 'settings') db.settings = r.data; else db[r.kind][r.id] = r.data; }
    if (list.length < 500) return db;
  }
}

async function handle(req) {
  const reply = (status, message) => { console.log(message); return new Response(JSON.stringify({ message }), { status, headers: { 'Content-Type': 'application/json' } }); };
  try {
    const given = req.headers.get('x-weekly-secret');
    if (!given || (await (await must(await admin('/rest/v1/rpc/weekly_secret_ok', { method: 'POST', body: JSON.stringify({ given }) }), 'Checking the caller')).json()) !== true) return reply(401, 'Not allowed');
    if (!env('RESEND_API_KEY')) return reply(500, 'The RESEND_API_KEY secret is missing');
    const { test = false } = await req.json().catch(() => ({})), day = today();
    const hour = +new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Melbourne', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
    if (!test && (weekStart(day) !== day || hour < 8)) return reply(200, 'Not Sunday morning in Melbourne yet');
    const ws = test ? weekStart(day) : addDays(day, -7), { users } = await (await must(await admin('/auth/v1/admin/users'), 'Finding the login')).json();
    let sent = 0;
    for (const user of users) {
      const { subject, html, text } = weeklyEmail(await recordsFor(user.id), ws, day), mark = `/rest/v1/email_log`;
      if (!test) { // written down first, so the later retries on the same morning never send a second copy
        const r = await admin(mark, { method: 'POST', body: JSON.stringify({ user_id: user.id, week: ws }) });
        if (r.status === 409) continue;
        await must(r, 'Writing the log');
      }
      try {
        await must(await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'Healthy 2027 <onboarding@resend.dev>', to: [user.email], subject: test ? `Test. ${subject}` : subject, html, text }) }), 'Sending the email');
        sent++;
      } catch (e) { if (!test) await admin(`${mark}?user_id=eq.${user.id}&week=eq.${ws}`, { method: 'DELETE' }); throw e; }
    }
    return reply(200, `Emails sent: ${sent}`);
  } catch (e) { return reply(500, e.message); }
}
Deno.serve(handle);
