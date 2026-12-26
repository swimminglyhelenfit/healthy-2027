// Runs in Supabase. The schedule in email.sql calls it on Sunday mornings.
import { addDays, today, weekStart } from '../../js/dates.js';
import { weeklyEmail } from './email.js';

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
