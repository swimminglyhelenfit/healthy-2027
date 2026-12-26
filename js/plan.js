// The training plan: exercises, the six workouts, and the default weekly layout.
import { addDays, diff, weekStart } from './dates.js';

export const PLAN_START = '2027-01-03'; // the first Sunday of 2027
export const WEEKLY_GOAL = { strength: 3, cardio: 2 }; // what makes a full training week
export const PLACEHOLDER_RACE = '2027-05-16'; // used until a real race date is set

// fields: which boxes show by default when recording. The rest are one tap away.
export const EXERCISES = {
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
export const WORKOUTS = {
  1: { focus: 'Free weights: squat', kit: 'free', items: [['squat', 4, 5], ['dbbench', 3, 8], ['calf', 3, 12], ['plank', 2, '45 sec']] },
  2: { focus: 'Cables and machines', kit: 'cable', items: [['latpull', 3, 10], ['row', 3, 10, 'each side'], ['fly', 2, 12], ['pallof', 2, 10, 'each side'], ['abduction', 3, 15], ['adduction', 3, 15]] },
  3: { focus: 'Free weights: deadlift', kit: 'free', items: [['deadlift', 4, 5], ['hkpress', 3, 8, 'each side'], ['lunge', 3, 10, 'each side'], ['oblique', 2, 12, 'each side']] },
  4: { focus: 'Free weights: press', kit: 'free', items: [['pushpress', 4, 5], ['squat', 3, 8], ['triceps', 3, 12], ['carry', 3, '40 m']] },
  5: { focus: 'Cables and machines', kit: 'cable', items: [['latpull', 3, 8], ['row', 3, 8, 'each side'], ['facepull', 2, 15], ['kneeraise', 2, 12], ['abduction', 3, 15], ['adduction', 3, 15]] },
  6: { focus: 'Free weights: hips', kit: 'free', items: [['deadlift', 3, 6], ['dbbench', 3, 6], ['hipthrust', 3, 10], ['plank', 2, '60 sec']] },
};

// Pairs done back to back on one machine, with the rest after the second. Always list them next to each other.
export const SUPERSETS = [['abduction', 'adduction']];

// Estimated minutes: 5 to warm up, 2 of rest between sets, plus the lifting itself.
export function workoutMinutes(n) {
  let sets = 0, secs = 0;
  for (const [ex, count, target, each] of WORKOUTS[n].items) { if (!SUPERSETS.some(p => p[1] === ex)) sets += count; secs += count * (/sec/.test(target) ? parseInt(target) : each ? 75 : 45); }
  return Math.round(5 + (sets - 1) * 2 + secs / 60);
}

export const SPORTS = {
  run: { name: 'Run', unit: 'km' },
  swim: { name: 'Swim', unit: 'm' },
  bike: { name: 'Indoor cycle', unit: 'km' },
  stairs: { name: 'Stair climber', unit: 'floors' },
};

// Two cardio sessions a week, so the three triathlon sports rotate over three weeks.
const CARDIO_PAIRS = [['swim', 'run'], ['bike', 'swim'], ['run', 'bike']];

export function defaultWeek(ws) {
  const n = diff(PLAN_START, ws) / 7;
  if (n < 0) return [];
  const first = n % 2 ? 4 : 1;
  const [c1, c2] = CARDIO_PAIRS[n % 3];
  const layout = [[1, 'strength', first], [2, 'cardio', c1], [3, 'strength', first + 1], [5, 'strength', first + 2], [6, 'cardio', c2]];
  return layout.map(([day, type, what], i) => ({ id: `s-${ws}-${i}`, date: addDays(ws, day), type, what }));
}

const RANGE = { run: [3, 6, 0.5], swim: [400, 1000, 50], bike: [15, 25, 1] };

export function cardioTarget(sport, date, race) {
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
