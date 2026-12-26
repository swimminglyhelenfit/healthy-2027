// The look and words of the Sunday email. Email apps only understand simple tables and inline styles.
import { addDays, diff, fmt } from '../../js/dates.js';
import { SPORTS, WORKOUTS, cardioTarget } from '../../js/plan.js';
import { dayStatus, sessionsBetween, weeklyReport } from '../../js/logic.js';

export function weeklyEmail(db, ws, today) {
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
