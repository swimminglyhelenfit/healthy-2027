// Runs in the owner's own Google account (script.google.com). It reads the entries, then sends the email to that same account.
const today = () => Utilities.formatDate(new Date(), 'Australia/Melbourne', 'yyyy-MM-dd');
const fmt = (d, o) => {
  const t = new Date(d + 'T00:00:00Z'), day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][t.getUTCDay()], month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][t.getUTCMonth()];
  return o.weekday === 'short' ? day.slice(0, 3) : o.weekday ? day : `${t.getUTCDate()} ${month}`;
};

function readEntries() {
  if (!/^[0-9a-f-]{72}$/.test(PRIVATE_CODE.trim())) throw new Error('Paste your private code between the quotes on the PRIVATE_CODE line, save, and run again.');
  const r = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/weekly_entries', { method: 'post', contentType: 'application/json', headers: { apikey: SUPABASE_KEY }, payload: JSON.stringify({ code: PRIVATE_CODE.trim() }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Could not read your entries: ' + r.getContentText().slice(0, 300));
  const db = { days: {}, sessions: {}, notes: {}, settings: {} };
  for (const e of JSON.parse(r.getContentText())) { if (e.kind === 'settings') db.settings = e.data; else db[e.kind][e.id] = e.data; }
  return db;
}
function send(ws, test) {
  const m = weeklyEmail(readEntries(), ws, today());
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: (test ? 'Test. ' : '') + m.subject, body: m.text, htmlBody: m.html, name: 'Healthy 2027' });
}
// The schedule runs this every Sunday between 8 and 9 am.
function sendWeekly() {
  const day = today(), ws = addDays(weekStart(day), -7), sent = PropertiesService.getScriptProperties();
  if (sent.getProperty('sent') === ws) return;
  for (let tries = 1; ; tries++) {
    try { send(ws, false); break; } catch (e) { if (tries === 3) throw e; Utilities.sleep(60000); }
  }
  sent.setProperty('sent', ws);
}
// Run this once. It sends a test email, then sets the Sunday schedule. Running it again is safe.
function setUp() {
  send(weekStart(today()), true);
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sendWeekly').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendWeekly').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(8).inTimezone('Australia/Melbourne').create();
  console.log('Done. A test email is on its way, and the Sunday email is scheduled.');
}
