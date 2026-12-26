// Dates are plain 'YYYY-MM-DD' strings in Melbourne time, so daylight saving never shifts a day.
export const addDays = (d, n) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const diff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const dow = d => new Date(d + 'T00:00:00Z').getUTCDay(); // 0 = Sunday
export const weekStart = d => addDays(d, -dow(d));
export const today = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
export const fmt = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', ...o }).format(new Date(d + 'T00:00:00Z'));
