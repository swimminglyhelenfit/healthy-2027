// Joins the app's sums and the email into one file to paste into Google Apps Script. Run: npm run build:email
import { readFileSync, writeFileSync } from 'node:fs';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/^import .*;$/gm, '').replace(/^export /gm, '').trim();
const dates = read('../js/dates.js').split('\n').filter(l => !/^const (today|fmt) /.test(l)).join('\n'); // google.js has its own
const parts = [read('../js/config.js'), dates, read('../js/plan.js'), read('../js/logic.js'), read('src/email.js'), read('src/google.js')];
writeFileSync(new URL('google/weekly-email.gs', import.meta.url), `const PRIVATE_CODE = 'PASTE YOUR PRIVATE CODE HERE';\n\n// Nothing below needs changing. Made by supabase/build-email.mjs from the app's own files.\n// Never put your private code on GitHub.\n\n${parts.join('\n\n')}\n`);
