// Joins the app's sums and the email into one file that can be pasted into Supabase. Run: npm run build:email
import { readFileSync, writeFileSync } from 'node:fs';
const at = f => new URL(f, import.meta.url);
const parts = ['../js/dates.js', '../js/plan.js', '../js/logic.js', 'src/email.js', 'src/handler.js'].map(f => readFileSync(at(f), 'utf8').replace(/^import .*;$/gm, '').replace(/^export /gm, '').trim());
writeFileSync(at('functions/weekly-email/index.ts'), `// @ts-nocheck\n// Made by supabase/build-email.mjs. Change the files it joins, not this one.\n\n${parts.join('\n\n')}\n`);
