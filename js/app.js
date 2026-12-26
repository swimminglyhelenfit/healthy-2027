import { addDays, diff, dow, fmt, today, weekStart } from './dates.js';
import { EXERCISES, PLACEHOLDER_RACE, PLAN_START, SPORTS, SUPERSETS, WEEKLY_GOAL, WORKOUTS, cardioTarget, workoutMinutes } from './plan.js';
import * as L from './logic.js';
import * as store from './store.js';
import * as cloud from './cloud.js';
import { art, sheet as iconSheet } from './art.js';

const { db, put, putSettings } = store;
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view'), sheet = $('#sheet'), toastEl = $('#toast');
const PREVIEW = !!window.claude || /claude/.test(location.hostname);

const COLOUR = { strength: 'orange', swim: 'mid', run: 'salmon', bike: 'violet', stairs: 'rose' };
const FIELD = { weight: 'kg', reps: 'reps', time: 'secs', distance: 'metres' };
const kindOf = s => (s.type === 'strength' ? 'strength' : s.what);
const label = s => (s.type === 'strength' ? `Strength ${s.what}` : SPORTS[s.what].name);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const race = () => db.settings.race || PLACEHOLDER_RACE;
const ui = { cal: 'week', at: today(), habitMonth: today().slice(0, 7), habitDay: today(), week: null, more: new Set() };

let toastTimer;
function toast(text, undo) {
  toastEl.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Undo</button>' : ''}`;
  toastEl.classList.add('on');
  if (undo) $('button', toastEl).onclick = () => { undo(); toastEl.classList.remove('on'); render(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 6000);
}
function saveSession(s) { put('sessions', s.id, s); if (store.saveFailed) toast('This phone could not save that. Its storage may be full.'); }
function change(s, patch, message) {
  const old = structuredClone(s);
  saveSession({ ...s, ...patch });
  if (message) toast(message, () => saveSession(old));
}
const move = (s, date) => { if (date && date !== s.date) { change(s, { date }, `${label(s)} moved to ${fmt(date, { weekday: 'long', day: 'numeric', month: 'short' })}`); render(); } };

// ---- shared pieces ----
const back = to => `<a class="back" href="#${to}">&larr; Back</a>`;
const strip = (a, b) => `<div class="strip"><b>H27</b><span>${a}<br>${b}</span></div>`;
const facts = (a, b) => `<div class="facts"><b>${a}</b><span>${b}</span></div>`;
const panel = (k, text) => `<div class="panel" style="--g:var(--g-${k})">${text || '<span></span>'}${art(k, 'big')}</div>`;
// title, then a quiet colour panel on the main screens
const hero = (title, { top = '', sub = '', pic = '', after = '' } = {}) => `<header class="hero">${top}<h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}${pic}${after}</header>`;
const checkin = date => Object.entries(L.HABITS).map(([h, name]) => {
  const v = L.dayStatus(db, h, date), q = h === 'alcohol' ? 'No alcohol?' : 'No junk food?';
  return `<div class="check" style="--k:var(--${h === 'alcohol' ? 'violet' : 'salmon'})">${art(h)}<div><b>${q}</b><div class="small">${date === today() ? plural(L.streak(db, h, date), 'day') + ' in a row' : name}</div></div><div class="yn" role="group" aria-label="${q}">
    <button data-act="habit" data-h="${h}" data-d="${date}" data-v="1" aria-pressed="${v === true}">Yes</button><button class="no" data-act="habit" data-h="${h}" data-d="${date}" data-v="0" aria-pressed="${v === false}">No</button></div></div>`;
}).join('');
const chip = (s, mini) => {
  const done = L.isDone(s), k = kindOf(s), pic = art(k);
  const sub = s.type === 'strength' ? `${WORKOUTS[s.what].focus}, ${workoutMinutes(s.what)} min` : cardioTarget(s.what, s.date, race()).text;
  // once done, show what was recorded instead of the target
  const result = s.type === 'strength' ? { free: 'Free weights', cable: 'Cables' }[WORKOUTS[s.what].kit] : s.distance ? `${esc(s.distance)} ${SPORTS[s.what].unit}` : s.duration ? `${esc(s.duration)} min` : '';
  const at = `data-act="open" data-id="${s.id}" style="--k:var(--${COLOUR[k]})"`;
  if (mini) return `<button class="chip ${done ? 'done' : ''}" ${at} aria-label="${label(s)}${done ? ', done' : ''}">${pic}</button>`;
  return `<button class="chip ${done ? 'done' : ''}" ${at}>${pic}<span><b>${label(s)}</b><span class="small">${done ? result : sub}</span></span>${done ? '<span class="tag">Done</span>' : ''}<span class="grip" aria-hidden="true"><svg width="14" height="22" fill="currentColor"><circle cx="3" cy="4" r="2"/><circle cx="11" cy="4" r="2"/><circle cx="3" cy="11" r="2"/><circle cx="11" cy="11" r="2"/><circle cx="3" cy="18" r="2"/><circle cx="11" cy="18" r="2"/></svg></span></button>`;
};

// ---- today ----
function todayPage() {
  const t = today(), list = L.sessionsBetween(db, t, t), s = list.find(x => !L.isDone(x)) || list[0];
  const next = L.sessionsBetween(db, addDays(t, 1), addDays(t, 21)).find(x => !L.isDone(x));
  const gear = `<a class="gear" href="#options" aria-label="Settings" style="color:inherit">${art('options', 'tiny')}</a>`;
  const top = `<div class="row">${strip(fmt(t, { weekday: 'long' }), fmt(t, { day: 'numeric', month: 'long', year: 'numeric' }))}${gear}</div>`;
  const days = diff(t, race());
  const goal = s && s.type === 'cardio' && cardioTarget(s.what, t, race());
  const head = s ? hero(label(s), { top, sub: s.type === 'strength' ? WORKOUTS[s.what].focus : goal.tip, pic: panel(kindOf(s), s.type === 'strength' ? facts(`${workoutMinutes(s.what)} min`, `${WORKOUTS[s.what].items.length} exercises`) : facts(goal.text, "today's target")), after: `<button class="btn wide" data-act="open" data-id="${s.id}">${L.isDone(s) ? 'View workout' : 'Start workout'}</button>` })
    : hero(t < PLAN_START && !next ? 'almost time' : 'rest day', { top, sub: next ? `Next up: ${label(next)} on ${fmt(next.date)}` : 'Nothing planned for the next three weeks', pic: panel(next ? kindOf(next) : 'swim', next ? facts(fmt(next.date, { weekday: 'short', day: 'numeric', month: 'short' }), 'next workout') : ''), after: '<a class="btn wide" href="#calendar">Open calendar</a>' });
  return head + `<section class="pad"><h2>today's check-in</h2><div>${checkin(t)}</div></section>
    ${cloudNote()}${list.length > 1 ? `<section class="pad"><h2>also today</h2>${list.filter(x => x !== s).map(x => chip(x)).join('')}</section>` : ''}
    ${days >= 0 ? `<section class="pad"><div class="note row"><div><b>Sprint triathlon</b><div class="small">${db.settings.race ? fmt(race()) : 'Date not set, planning for mid May'}</div></div><div style="text-align:right"><span class="big">${days}</span><div class="small">days to go</div></div></div></section>` : ''}`;
}

// ---- calendar ----
function calendarPage() {
  const t = today(), week = ui.cal === 'week';
  let title, body;
  if (week) {
    const ws = weekStart(ui.at), all = L.sessionsBetween(db, ws, addDays(ws, 6));
    title = `${fmt(ws, { day: 'numeric', month: 'short' })} to ${fmt(addDays(ws, 6), { day: 'numeric', month: 'short' })}`;
    body = `<div>${Array.from({ length: 7 }, (_, i) => addDays(ws, i)).map(d => { const l = all.filter(s => s.date === d); return `<div class="day ${d === t ? 'is-today' : ''}" data-date="${d}"><div class="date"><span class="small">${fmt(d, { weekday: 'short' })}</span><b>${+d.slice(8)}</b></div><div class="stack">${l.map(s => chip(s)).join('') || '<span class="hand">rest</span>'}</div><button class="add" data-act="add" data-d="${d}" aria-label="Add a workout on ${fmt(d)}">+</button></div>`; }).join('')}</div>
    ${addDays(ws, 6) < PLAN_START ? `<p class="tip">Your plan starts on ${fmt(addDays(PLAN_START, 1))}. Tap + to add something sooner.</p>` : ''}<p class="small">Drag a workout by its dots to change the day, or tap it to open it.</p>`;
  } else {
    const first = ui.at.slice(0, 7) + '-01', from = weekStart(first), last = addDays(addDays(first, 32).slice(0, 7) + '-01', -1), to = addDays(weekStart(last), 6), all = L.sessionsBetween(db, from, to);
    title = fmt(first, { month: 'long', year: 'numeric' });
    body = `<div class="month">${[...'SMTWTFS'].map(x => `<b class="small">${x}</b>`).join('')}${Array.from({ length: diff(from, to) + 1 }, (_, i) => addDays(from, i)).map(d => `<div class="cell ${d.slice(0, 7) !== first.slice(0, 7) ? 'out' : ''} ${d === t ? 'is-today' : ''}" data-date="${d}"><button class="n" data-act="week" data-d="${d}" aria-label="Open the week of ${fmt(d)}">${+d.slice(8)}</button>${all.filter(s => s.date === d).map(s => chip(s, true)).join('')}</div>`).join('')}</div><p class="small">Drag a picture to another day, or tap a date to see that week. Solid colour means done.</p>`;
  }
  return hero('calendar') + `<section class="pad"><div class="seg"><button data-act="cal" data-v="week" aria-pressed="${week}">Week</button><button data-act="cal" data-v="month" aria-pressed="${!week}">Month</button></div>
    <div class="row"><h2>${title}</h2><div class="arrows" style="white-space:nowrap"><button data-act="step" data-v="-1" aria-label="Earlier">&larr;</button><button data-act="step" data-v="1" aria-label="Later">&rarr;</button></div></div>${body}</section>`;
}

// ---- workout ----
function setRow(ex, i, set, last, fields) {
  return `<div class="set" style="--n:${fields.length}"><span>${i + 1}</span>${fields.map(f => `<input id="in-${ex}-${i}-${f}" inputmode="decimal" autocomplete="off" data-ex="${ex}" data-i="${i}" data-f="${f}" value="${esc(set?.[f])}" placeholder="${esc(last?.[f] || '')}" aria-label="Set ${i + 1} ${FIELD[f]}">`).join('')}<button class="x" data-act="delset" data-ex="${ex}" data-i="${i}" aria-label="Remove set ${i + 1}">&times;</button></div>`;
}
const noteBox = (id, hint) => `<div class="note"><label for="note-${id}">My notes</label><textarea id="note-${id}" data-note="${id}" placeholder="${hint}">${esc(db.notes[id]?.text)}</textarea></div>`;
function exerciseBlock(s, [ex, n, target, each]) {
  const e = EXERCISES[ex], sets = s.sets?.[ex] || [], last = L.history(db, ex, s.date, s.id).at(-1);
  const extra = Object.keys(FIELD).filter(f => !e.fields.includes(f)), open = ui.more.has(ex) || sets.some(x => x && extra.some(f => x[f]));
  const fields = open ? Object.keys(FIELD) : e.fields, count = Math.max(n, sets.length);
  const say = x => Object.keys(FIELD).filter(f => x[f]).map(f => `${x[f]} ${FIELD[f]}`).join(' x ');
  const brief = a => (a.length > 1 && a.every(x => x === a[0]) ? `${a.length} sets of ${a[0]}` : a.join(', '));
  return `<section class="ex" id="ex-${ex}"><div><h3>${e.name}</h3><p>${n} x ${target}${typeof target === 'number' ? ' reps' : ''}${each ? ' ' + each : ''}</p></div>
    ${last ? `<p class="small">Last time, ${fmt(last.date, { day: 'numeric', month: 'short' })}: ${esc(brief(last.sets.map(say)))}</p>` : ''}${L.readyForMore(last, n, target) ? `<p class="tip">You hit every rep at ${last.top} kg last time. Try a little more today.</p>` : ''}
    ${noteBox(ex, 'Machine set up, form, seat height...')}
    <div class="sets"><div class="set head" style="--n:${fields.length}"><span>Set</span>${fields.map(f => `<span>${FIELD[f]}</span>`).join('')}</div>${Array.from({ length: count }, (_, i) => setRow(ex, i, sets[i], last?.sets[i], fields)).join('')}</div>
    <div class="row"><button class="link" data-act="addset" data-ex="${ex}" data-n="${count}">Add a set</button>${last ? `<button class="link" data-act="same" data-ex="${ex}">Same as last time</button>` : ''}${open ? '' : `<button class="link" data-act="more" data-ex="${ex}">More boxes</button>`}</div></section>`;
}
function blocks(s) {
  const items = WORKOUTS[s.what].items, out = [];
  for (let i = 0; i < items.length; i++) {
    if (SUPERSETS.some(([a, b]) => a === items[i][0] && b === items[i + 1]?.[0])) { out.push(`<div class="super"><div class="super-top"><span class="tag">Superset</span><p>Do one set of each back to back, then rest 2 min. Stay on the same machine.</p></div>${exerciseBlock(s, items[i])}${exerciseBlock(s, items[++i])}</div>`); } else out.push(exerciseBlock(s, items[i]));
  }
  return out.join('');
}
function sessionPage(id) {
  const s = L.getSession(db, id);
  if (!s || s.deleted) return hero('not found') + '<section class="pad"><p>This workout is no longer on your calendar.</p><a class="btn" href="#calendar">Open calendar</a></section>';
  const k = kindOf(s), strong = s.type === 'strength', goal = !strong && cardioTarget(s.what, s.date, race());
  const head = hero(label(s), { top: back(ui.from || 'today'), sub: strong ? WORKOUTS[s.what].focus : '', pic: panel(k, strong ? facts(`${workoutMinutes(s.what)} min`, `${WORKOUTS[s.what].items.length} exercises`) : facts(goal.text, 'target')) });
  const date = `<label for="s-date">Day<input type="date" id="s-date" data-date-for="${s.id}" value="${s.date}" required></label>`;
  let body;
  if (strong) body = `${date}<p class="small">About ${workoutMinutes(s.what)} min, with a 5 min warm-up and 2 min rest between sets. Everything saves as you type.</p>${blocks(s)}`;
  else {
    const past = Object.values(db.sessions).filter(x => !x.deleted && x.type === 'cardio' && x.what === s.what && x.id !== s.id && x.date <= s.date && L.isDone(x)).sort((a, b) => b.date.localeCompare(a.date))[0];
    body = `<div class="pick" role="group" aria-label="Type of cardio">${Object.entries(SPORTS).map(([x, { name }]) => `<button data-act="sport" data-v="${x}" aria-pressed="${x === s.what}" style="--k:var(--${COLOUR[x]})">${art(x)}${name}</button>`).join('')}</div>${date}<p class="tip"><b>${goal.text}.</b> ${goal.tip}</p>
    ${past ? `<p class="small">Last time, ${fmt(past.date, { day: 'numeric', month: 'short' })}: ${esc([past.duration && past.duration + ' min', past.distance && past.distance + ' ' + SPORTS[s.what].unit, L.speedText(s.what, +past.duration, +past.distance)].filter(Boolean).join(', ') || 'marked as done')}</p>` : ''}
    <div class="count"><label for="s-duration">Time (minutes)<input id="s-duration" inputmode="decimal" autocomplete="off" data-c="duration" value="${esc(s.duration)}"></label><label for="s-distance">${s.what === 'stairs' ? 'Floors' : `Distance (${SPORTS[s.what].unit})`}<input id="s-distance" inputmode="decimal" autocomplete="off" data-c="distance" value="${esc(s.distance)}"></label></div><p id="pace" class="hand">${esc(L.speedText(s.what, +s.duration, +s.distance))}</p>
    ${noteBox(s.what, 'Pool, treadmill or bike settings, form...')}
    <label for="s-shot">Watch screenshot<input id="s-shot" type="file" accept="image/*"></label><div id="shot"></div>`;
  }
  return head + `<section class="pad" data-session="${s.id}">${body}<button class="btn wide" data-act="finish">${s.done ? 'Finished. Tap to reopen' : 'Finish workout'}</button><button class="link" data-act="remove">Remove from calendar</button></section>`;
}
let shotUrl;
async function showShot(id) {
  const s = L.getSession(db, id), box = $('#shot');
  if (!s?.shot || !box) return;
  const blob = await cloud.getShot(s);
  if (!box.isConnected) return;
  if (!blob) { box.innerHTML = '<p class="small">The screenshot could not be loaded. Check your internet and open this workout again.</p>'; return; }
  URL.revokeObjectURL(shotUrl); shotUrl = URL.createObjectURL(blob);
  box.innerHTML = `<img class="shot" src="${shotUrl}" alt="Watch screenshot"><button class="link" data-act="delshot">Remove screenshot</button>`;
}
async function shrink(file) { // keeps screenshots readable but small
  const img = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('unreadable'))), 'image/jpeg', 0.85));
}

// ---- streaks ----
function streaksPage() {
  const t = today(), first = ui.habitMonth + '-01', end = addDays(addDays(first, 32).slice(0, 7) + '-01', -1);
  const K = { alcohol: 'orange', junk: 'violet' };
  const badges = Object.entries(L.HABITS).map(([h, name]) => { const n = L.streak(db, h, t); return `<div class="badge"><div style="--g:var(--g-${h === 'alcohol' ? 'strength' : 'bike'})">${art(h)}<strong>${n}</strong><span>${n === 1 ? 'day' : 'days'}</span><span>${name.toLowerCase()}</span></div></div>`; }).join('');
  const bars = Object.entries(L.HABITS).map(([h, name]) => { const y = L.yearShare(db, h, t); return `<div style="--k:var(--${K[h]})"><div class="row"><b>${name}</b><span class="big">${y.pct === null ? '-' : y.pct + '%'}</span></div><div class="bar"><i style="width:${y.pct || 0}%;--full:${y.pct ? 10000 / y.pct : 100}%"></i></div><p class="small">${y.pct === null ? 'Counting starts on 1 January 2027' : `${y.good} of ${plural(y.elapsed, 'day')}${y.blank ? `, ${y.blank} not filled in` : ''}`}. Longest streak: ${plural(L.bestStreak(db, h, t), 'day')}.</p></div>`; }).join('');
  const w = L.weekStreak(db, weekStart(t), true);
  const training = `<div class="weeks"><div>${art('strength', 'big')}</div><div><strong>${w.streak}</strong><span>${w.streak === 1 ? 'week' : 'weeks'} of full training</span></div><p><b>This week: ${w.now.done} of ${w.now.goal}</b><span class="ticks" aria-hidden="true">${Array.from({ length: w.now.goal }, (_, i) => `<i class="${i < w.now.done ? 'on' : ''}"></i>`).join('')}</span><span class="small">${t < PLAN_START ? `Counting starts on ${fmt(PLAN_START)}` : w.now.full ? 'All done. This week counts!' : `${[[WEEKLY_GOAL.strength - w.now.strength, 'strength'], [WEEKLY_GOAL.cardio - w.now.cardio, 'cardio']].filter(x => x[0]).map(x => x.join(' ')).join(' and ')} to go`}</span></p></div>`;
  const weekBar = `<div><div class="row"><b>Full training weeks</b><span class="big">${w.pct === null ? '-' : w.pct + '%'}</span></div><div class="bar"><i style="width:${w.pct || 0}%;--full:${w.pct ? 10000 / w.pct : 100}%"></i></div><p class="small">${w.pct === null ? `Your first week finishes on ${fmt(addDays(PLAN_START, 6))}` : `${w.good} of ${plural(w.total, 'week')}`}. Longest streak: ${plural(w.best, 'week')}.</p></div>`;
  const cells = Array(dow(first)).fill('<span></span>').concat(Array.from({ length: diff(first, end) + 1 }, (_, i) => addDays(first, i)).map(d => `<button class="cell habit ${d === t ? 'is-today' : ''}" data-act="habitday" data-d="${d}" ${d > t ? 'disabled style="opacity:.45"' : ''} aria-pressed="${d === ui.habitDay}" aria-label="${fmt(d)}"><span class="n">${+d.slice(8)}</span><span class="marks">${Object.keys(K).map(h => { const v = L.dayStatus(db, h, d); return `<i class="${v === true ? 'y' : v === false ? 'f' : ''}" style="--k:var(--${K[h]})"></i>`; }).join('')}</span></button>`)).join('');
  return hero('streaks') + `<div class="badges">${badges}${training}</div><section class="pad"><h2>2027 so far</h2>${bars}${weekBar}<p class="small">A full training week is 3 strength and 2 cardio sessions between Sunday and Saturday.</p></section>
    <section class="pad"><div class="row"><h2>${fmt(first, { month: 'long', year: 'numeric' })}</h2><div class="arrows" style="white-space:nowrap"><button data-act="hmonth" data-v="-1" aria-label="Earlier month">&larr;</button><button data-act="hmonth" data-v="1" aria-label="Later month">&rarr;</button></div></div>
    <div class="month">${[...'SMTWTFS'].map(x => `<b class="small">${x}</b>`).join('')}${cells}</div><p class="key small"><span class="marks" style="--k:var(--orange)"><i class="y"></i>No alcohol</span><span class="marks" style="--k:var(--violet)"><i class="y"></i>No junk</span><span class="marks"><i class="f"></i>Slipped</span></p>
    <div><h3>${fmt(ui.habitDay)}</h3>${checkin(ui.habitDay)}</div></section>`;
}

// ---- weekly update ----
function weeklyPage() {
  const t = today(), ws = ui.week || weekStart(t), r = L.weeklyReport(db, ws, t);
  const ups = r.ups.map(u => `<li><span>${u.name}</span><b>${u.from} to ${u.to} kg</b></li>`).join('');
  const stalled = r.stalled.map(u => `<li><span>${u.name}</span><b>${u.weight} kg for ${u.weeks} weeks</b></li>`).join('');
  const cardio = r.cardioRows.map(c => { const how = c.change === null ? 'Your next one will show a comparison' : c.change > 0 ? `${c.change}% faster than recent weeks` : c.change < 0 ? `${-c.change}% slower than recent weeks` : 'Same speed as recent weeks'; return `<li><span><b>${c.name}</b><br><span class="small">${c.longest ? 'Your longest yet. ' : ''}${how}</span></span><span>${c.dist ? `${c.dist} ${c.unit}` : `${c.min} min`}<br><span class="small">${c.pace}</span></span></li>`; }).join('');
  const range = `${fmt(ws, { day: 'numeric', month: 'short' })} to ${fmt(r.end, { day: 'numeric', month: 'short' })}`;
  const top = `<div class="row">${strip('Weekly report', range + (r.inProgress ? ', so far' : ''))}<div class="arrows" style="white-space:nowrap"><button data-act="wk" data-v="-1" aria-label="Earlier week">&larr;</button><button data-act="wk" data-v="1" aria-label="Later week" ${ws >= weekStart(t) ? 'disabled style="visibility:hidden"' : ''}>&rarr;</button></div></div>`;
  return hero(r.headline, { top, sub: r.message })
    + `<section class="pad"><div class="scores">${[['strength', r.strength], ['cardio', r.cardio], [`of ${r.planned} planned`, r.done]].map(([a, n]) => `<div><span class="score">${n}</span>${a}</div>`).join('')}</div></section>
    <section class="pad"><h2>streaks</h2><ul class="list">${r.habits.map(h => `<li><span><b>${h.name}</b><br><span class="small">${h.pct === null ? '2027 count starts on 1 January' : h.pct + '% of 2027 so far'}</span></span><span class="big">${plural(h.streak, 'day')}</span></li>`).join('')}<li><span><b>Full training</b><br><span class="small">${r.weeks.pct === null ? 'Starts with your first full week' : r.weeks.pct + '% of weeks so far'}</span></span><span class="big">${plural(r.weeks.streak, 'week')}</span></li></ul></section>
    <section class="pad"><h2>weights that went up</h2>${ups ? `<ul class="list">${ups}</ul>` : '<p>None this week. New best weights will show here.</p>'}</section>
    <section class="pad"><h2>time to push</h2>${stalled ? `<p>These have not gone up for three weeks or more. Try a small increase next time.</p><ul class="list">${stalled}</ul>` : '<p>Nothing is stuck. Exercises show here after three weeks at the same weight.</p>'}</section>
    <section class="pad"><h2>cardio</h2>${cardio ? `<ul class="list">${cardio}</ul>` : '<p>No cardio recorded this week.</p>'}</section>`;
}

// ---- cloud saving ----
const syncText = () => { const { status, last } = cloud.state, at = last ? new Intl.DateTimeFormat('en-AU', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(last)) : ''; return { waiting: 'Connecting...', saving: 'Saving...', saved: `Everything is saved. Last checked ${at}.`, offline: `No internet. Your entries are safe on this phone and will be saved to the cloud later.`, problem: `Cloud saving had a problem and will try again. Your entries are safe on this phone.${at ? ` Last saved ${at}.` : ''}` }[status] || ''; };
const signedOut = () => ['out', 'expired'].includes(cloud.state.status);
const cloudNote = () => (PREVIEW || !signedOut() ? '' : `<section class="pad"><a class="tip" href="#options">${cloud.state.status === 'expired' ? 'You have been signed out. <b>Sign in again</b> to keep saving to the cloud.' : 'Your entries are only on this phone. <b>Turn on cloud saving</b>'}</a></section>`);
const cloudSection = () => (PREVIEW ? '' : `<section class="pad"><h2>cloud saving</h2>${signedOut() ? `<p class="small">Sign in to keep a private copy of everything you record. What is already on this phone is copied across.</p><form id="login" class="form"><label for="o-email">Email<input id="o-email" type="email" autocomplete="username" required></label><label for="o-password">Password<input id="o-password" type="password" autocomplete="current-password" required></label><p id="login-error" role="alert"></p><button class="btn wide">Sign in</button></form>` : `<p>Signed in as <b>${esc(cloud.state.email)}</b></p><p id="sync" class="small" role="status">${syncText()}</p><div class="row"><button class="link" data-act="syncnow">Save now</button><button class="link" data-act="signout">Sign out</button></div>`}</section>`);

// ---- settings ----
function optionsPage() {
  const s = db.settings.streakStart || {};
  return hero('settings', { top: back('today') }) + cloudSection() + `<section class="pad"><h2>triathlon</h2><label for="o-race">Race date<input id="o-race" type="date" data-set="race" value="${esc(db.settings.race)}"></label><p class="small">Your cardio targets build towards this date, then ease off for the last two weeks. Until you set it, the app plans for ${fmt(PLACEHOLDER_RACE)}.</p></section>
    <section class="pad"><h2>streaks already going</h2><p class="small">If you were on a streak before you started using this app, enter its first day.</p><label for="o-alcohol">First alcohol-free day<input id="o-alcohol" type="date" data-start="alcohol" max="${today()}" value="${esc(s.alcohol?.from)}"></label><label for="o-junk">First junk-free day<input id="o-junk" type="date" data-start="junk" max="${today()}" value="${esc(s.junk?.from)}"></label></section>
    ${PREVIEW ? '' : `<section class="pad"><h2>backup</h2><p class="small">Saves a copy of your workouts, notes and streaks. Screenshots are not included.</p><button class="btn" data-act="export">Save a backup</button><label for="o-import">Restore from a backup (replaces what is here)<input id="o-import" type="file" accept="application/json,.json"></label></section>`}`;
}

// ---- drawing and moving between screens ----
const PAGES = { today: todayPage, calendar: calendarPage, streaks: streaksPage, weekly: weeklyPage, options: optionsPage };
const TABS = ['today', 'calendar', 'streaks', 'weekly'];
const route = () => location.hash.slice(1) || 'today';
function render() {
  const r = route(), isSession = /^[sx]-/.test(r), page = isSession ? 'session' : PAGES[r] ? r : 'today';
  view.innerHTML = (PREVIEW ? '<p class="preview">Preview. Entries here are for practice and will not move to the finished app.</p>' : '') + (isSession ? sessionPage(r) : PAGES[page]());
  if (isSession) showShot(r); else if (page !== 'options') ui.from = page;
  const tab = isSession ? ui.from || 'today' : page === 'options' ? 'today' : page;
  $('#tabs').innerHTML = TABS.map(k => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${art(k, 'tiny')}${k[0].toUpperCase() + k.slice(1)}</a>`).join('');
}
addEventListener('hashchange', () => { sheet.close(); render(); scrollTo(0, 0); });
let drawn = today();
document.addEventListener('visibilitychange', () => { const t = today(); if (!document.hidden && t !== drawn) { drawn = ui.at = ui.habitDay = t; ui.habitMonth = t.slice(0, 7); render(); } });

const monthStep = (ym, n) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
const current = () => { const s = structuredClone(L.getSession(db, route())); s.sets ||= {}; return s; };
function redrawExercise(ex) { const s = current(); $('#ex-' + ex).outerHTML = exerciseBlock(s, WORKOUTS[s.what].items.find(i => i[0] === ex)); }

const ACT = {
  open: e => { location.hash = e.id; },
  habit: e => { const old = db.days[e.d] || {}, v = e.v === '1'; put('days', e.d, { ...old, [e.h]: old[e.h] === v ? null : v }); render(); },
  cal: e => { ui.cal = e.v; render(); },
  step: e => { ui.at = ui.cal === 'week' ? addDays(ui.at, 7 * e.v) : monthStep(ui.at.slice(0, 7), +e.v) + '-01'; render(); },
  week: e => { ui.at = e.d; ui.cal = 'week'; render(); },
  hmonth: e => { ui.habitMonth = monthStep(ui.habitMonth, +e.v); render(); },
  habitday: e => { ui.habitDay = e.d; render(); },
  wk: e => { ui.week = addDays(ui.week || weekStart(today()), 7 * e.v); render(); },
  add: e => {
    const item = (type, what, pic, c, name, sub) => `<button class="chip" style="--k:var(--${c})" data-act="create" data-d="${e.d}" data-type="${type}" data-what="${what}">${pic}<span><b>${name}</b><span class="small">${sub}</span></span></button>`;
    sheet.innerHTML = `<div class="row"><h2>add to ${fmt(e.d, { weekday: 'long' })}</h2><button class="link" data-act="close">Close</button></div><div class="stack">${Object.entries(SPORTS).map(([k, x]) => item('cardio', k, art(k), COLOUR[k], x.name, 'Cardio')).join('')}${Object.entries(WORKOUTS).map(([k, w]) => item('strength', k, art('strength'), 'orange', 'Strength ' + k, w.focus)).join('')}</div>`;
    sheet.showModal();
  },
  close: () => sheet.close(),
  create: e => { const id = 'x-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); saveSession({ id, date: e.d, type: e.type, what: e.type === 'strength' ? +e.what : e.what }); sheet.close(); render(); toast('Added to ' + fmt(e.d, { weekday: 'long' })); },
  addset: e => { const s = current(), a = (s.sets[e.ex] ||= []); while (a.length <= +e.n) a.push({}); saveSession(s); redrawExercise(e.ex); },
  delset: e => { const s = current(), n = WORKOUTS[s.what].items.find(i => i[0] === e.ex)[1], a = (s.sets[e.ex] ||= []); if (+e.i < a.length) a.splice(+e.i, 1); saveSession(s); redrawExercise(e.ex); if (a.length < n) toast(`Set cleared. The plan is ${plural(n, 'set')}, so leave a row blank to skip it.`); },
  same: e => { const s = current(), last = L.history(db, e.ex, s.date, s.id).at(-1); s.sets[e.ex] = last.sets.map((x, i) => (L.hasSetData(s.sets[e.ex]?.[i]) ? s.sets[e.ex][i] : { ...x })); saveSession(s); redrawExercise(e.ex); },
  more: e => { ui.more.add(e.ex); redrawExercise(e.ex); },
  sport: e => { saveSession({ ...current(), what: e.v }); render(); },
  finish: () => { const s = current(); saveSession({ ...s, done: !s.done }); if (s.done) render(); else { location.hash = ui.from || 'today'; toast(`${label(s)} finished. Well done!`); } },
  remove: () => { const s = current(); change(s, { deleted: true }, `${label(s)} removed`); location.hash = 'calendar'; },
  delshot: async () => { const s = current(); await store.deleteShot(s.id); saveSession({ ...s, shot: false }); render(); },
  syncnow: () => cloud.sync(),
  signout: () => { cloud.signOut(); render(); toast('Signed out. Your entries stay on this phone.'); },
  export: () => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' })), download: `healthy-2027-${today()}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); },
};
let dragged = 0;
document.addEventListener('click', ev => {
  if (Date.now() - dragged < 400) { ev.preventDefault(); return; }
  const b = ev.target.closest('[data-act]');
  if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset);
});

const clean = v => { const t = v.replace(',', '.').trim(); return t === '' || (isFinite(t) && +t >= 0) ? t : null; };
view.addEventListener('input', ev => {
  const el = ev.target, d = el.dataset;
  if (d.note) { put('notes', d.note, { text: el.value }); return; }
  if (!d.f && !d.c) return;
  const v = clean(el.value), s = current();
  el.setAttribute('aria-invalid', v === null); el.style.borderColor = v === null ? 'var(--salmon)' : '';
  if (d.f) { const a = (s.sets[d.ex] ||= []); while (a.length <= +d.i) a.push({}); a[d.i][d.f] = v ?? ''; } else s[d.c] = v ?? '';
  saveSession(s);
  if (d.c) $('#pace').textContent = L.speedText(s.what, +s.duration, +s.distance);
});
view.addEventListener('change', async ev => {
  const el = ev.target, d = el.dataset;
  if (d.f || d.c) { if (el.getAttribute('aria-invalid') === 'true') toast('Please use a number, for example 12.5'); }
  else if (d.dateFor) { if (el.value) move(L.getSession(db, d.dateFor), el.value); else el.value = L.getSession(db, d.dateFor).date; }
  else if (d.set) putSettings({ [d.set]: el.value });
  else if (d.start) putSettings({ streakStart: { ...db.settings.streakStart, [d.start]: el.value && el.value <= today() ? { from: el.value, setOn: today() } : null } });
  else if (el.id === 's-shot' && el.files[0]) {
    const id = route();
    try {
      const version = Date.now(), kept = await store.saveShot(id, await shrink(el.files[0]), version);
      saveSession({ ...L.getSession(db, id), shot: version });
      if (route() === id) showShot(id);
      toast(kept ? 'Screenshot saved' : 'Screenshot added, but this browser will not keep it after you close the app');
    } catch { toast('That image could not be read. Please try another.'); }
  } else if (el.id === 'o-import' && el.files[0]) {
    try { const next = JSON.parse(await el.files[0].text()); if (!next?.days || !next.sessions) throw 0; const old = structuredClone(db); store.replaceAll(next); render(); toast('Backup restored', () => store.replaceAll(old)); } catch { toast('That file is not a Healthy 2027 backup.'); }
  }
});

view.addEventListener('submit', async ev => {
  ev.preventDefault();
  const button = $('.btn', ev.target); button.disabled = true; button.textContent = 'Signing in...';
  const error = await cloud.signIn($('#o-email').value.trim(), $('#o-password').value);
  if (!error) { if (route() === 'options') render(); toast('Signed in. Cloud saving is on.'); return; }
  if (!button.isConnected) return;
  button.disabled = false; button.textContent = 'Sign in'; $('#login-error').textContent = error;
});

// ---- drag and drop: grab the dots, or press and hold anywhere on a workout ----
let drag = null;
const target = (x, y) => document.elementFromPoint(x, y)?.closest('[data-date]');
function lift() {
  const { el } = drag, box = el.getBoundingClientRect(), g = el.cloneNode(true);
  Object.assign(g.style, { width: box.width + 'px', left: box.left + 'px', top: box.top + 'px' });
  g.classList.add('ghost'); g.removeAttribute('data-act'); document.body.append(g); el.classList.add('lifted');
  Object.assign(drag, { ghost: g, dx: drag.x - box.left, dy: drag.y - box.top }); navigator.vibrate?.(15);
  requestAnimationFrame(edge);
}
function edge() { // scroll when held near the top or bottom
  if (!drag?.ghost) return;
  const y = drag.y; if (y < 90) scrollBy(0, -8); else if (y > innerHeight - 130) scrollBy(0, 8);
  hover(); requestAnimationFrame(edge);
}
function hover() { const c = target(drag.x, drag.y); if (c !== drag.over) { drag.over?.classList.remove('over'); c?.classList.add('over'); drag.over = c; } }
function endDrag(drop) {
  if (!drag) return;
  clearTimeout(drag.timer);
  const { ghost, over, el } = drag; drag = null;
  if (!ghost) return;
  ghost.remove(); over?.classList.remove('over'); el.classList.remove('lifted'); dragged = Date.now();
  if (drop && over) move(L.getSession(db, el.dataset.id), over.dataset.date);
}
view.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-date] .chip');
  if (!el || e.button || drag) return;
  drag = { el, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, quick: e.pointerType === 'mouse' || !!e.target.closest('.grip') };
  if (!drag.quick) drag.timer = setTimeout(() => drag && lift(), 300);
});
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.x = e.clientX; drag.y = e.clientY;
  const far = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6;
  if (!drag.ghost) { if (!far) return; if (drag.quick) lift(); else { endDrag(); return; } }
  drag.ghost.style.left = e.clientX - drag.dx + 'px'; drag.ghost.style.top = e.clientY - drag.dy + 'px'; hover();
});
addEventListener('pointerup', e => { if (drag?.id === e.pointerId) endDrag(true); });
addEventListener('pointercancel', () => endDrag(false));
addEventListener('touchmove', e => { if (drag?.ghost) e.preventDefault(); }, { passive: false });
view.addEventListener('contextmenu', e => { if (e.target.closest('.chip')) e.preventDefault(); });

document.body.insertAdjacentHTML('afterbegin', iconSheet());
render();
if (!PREVIEW && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (!PREVIEW) {
  navigator.storage?.persist?.();
  let was = signedOut();
  cloud.listen(
    () => { const box = $('#sync'); if (box) box.textContent = syncText(); if (signedOut() !== was) { was = signedOut(); if (route() === 'today') render(); } },
    // new entries from another device: redraw, unless something is being typed or dragged
    () => { if (!drag && !sheet.open && !document.activeElement?.matches('input,textarea,select')) { const y = scrollY; render(); scrollTo(0, y); } });
  cloud.start();
}
