# Healthy 2027
A phone web app for workouts, streaks and weekly updates. No build step: open `index.html` through a web server.

- `js/plan.js` exercises, the six workouts, weekly layout, cardio targets
- `js/logic.js` streaks, percentages and weekly update sums
- `js/app.js` screens and drag and drop
- `js/store.js` saving on the device
- `js/cloud.js` login and cloud saving (Supabase), with the database rules in `supabase/setup.sql`
- `supabase/src` the Sunday email, sent by the owner's Google account. After changing it, or the sums in `js/`, run `npm run build:email` and paste `supabase/google/weekly-email.gs` into Apps Script again, with the private code
- `js/art.js` drawings

Start with `npm start`, then open http://localhost:8027. Run the checks with `npm test`.
Fonts: Gloock, Figtree and Reenie Beanie (SIL Open Font License).
