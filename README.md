# LiftLog

Workout log for lifters and their gym partners, with shareable trainer programs.
A plain static web app (no build step) backed by Supabase for sign-in, storage and live updates.
Installable on a phone's home screen.

**Live:** https://liftlog-snowy-pi.vercel.app

## Files
| File | What it is |
|---|---|
| `index.html` | The app |
| `shim.js` | Connects the app to Supabase (sign-in screen, data storage, live updates) |
| `config.js` | Supabase project URL + publishable key (public by design) |
| `supabase/schema.sql` | Database tables and access rules — run once in Supabase |
| `supabase/moderation.sql` | Publishing limits (free 2 / verified 25), new-account wait, content minimum, copy blocking, reports |
| `supabase/profiles.sql` | Trainer profiles: bio, location, links, verified badge (only admins can set it) |
| `supabase/feedback.sql` | In-app "Send feedback" inbox (owner reads it in Stats) |
| `supabase/leaderboard.sql` | Consistency leaderboard: daily check-ins, unlock after 2 full weeks, opt-in board |
| `supabase/referrals.sql` | Invite links: one code per person, friends count after their first full week |
| `supabase/avatars.sql` | Profile pictures: initials, warrior helm, or own photo inside the rank border |
| `supabase/friends.sql` | Friends: requests, friends-only board, programs shared with friends (paid programs never shared) |
| `supabase/exercises.sql` | Custom exercises (you + friends), suggestions queue, owner-approved shared library |
| `supabase/invites.sql` | Public invite card so /i/CODE links show a preview picture and "X invited you" |
| `api/` | Vercel functions for invite link previews (`/i/CODE` page + `/api/og` picture). `tools/build_emblem.py` copies the rank emblems into them |
| `supabase/stats.sql` | Owner dashboard + creator stats functions (counts only) |
| `manifest.webmanifest`, `sw.js`, `icons/` | Home-screen install |
| `privacy.html`, `terms.html` | Privacy Policy and Terms of Use |
| `.github/workflows/backup.yml` | Nightly database backup (needs repo secrets, see below) |
| `vendor/supabase.js` | Supabase client library (supabase-js 2.117.2, bundled) |

## Setup
1. **Database:** Supabase → SQL Editor → paste `supabase/schema.sql` → Run.
2. **Sign-in settings:** Supabase → Authentication → URL Configuration → set **Site URL** to the app's address
   (e.g. `https://liftlog.vercel.app`) and add the same under **Redirect URLs**.
3. **Hosting:** Vercel → Add New → Project → import this repo → Framework preset **Other**, no build command → Deploy.
   Every push to `main` redeploys automatically.
4. **Admin (optional):** to moderate the community, after creating your account run in SQL Editor:
   `insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';`

## Data model
One table, `public.docs`: `path` (e.g. `data/users/<uid>/_plan`), `col` (the collection part), `owner`, `data` (jsonb).
- `data/users/<uid>/*` — private to that person (plan, logs)
- `programs/<uid>` — programs that person published; readable by every signed-in user
- `social/<uid>` — that person's likes / "using" marks; readable by every signed-in user

Row-level security in `schema.sql` enforces who can read and write what.

## Plans a new person can start from
- **Starter** — generic Push / Pull / Legs built from the exercise library (in `index.html`, `STARTER_SPEC`)
- **Build my own** — no days; add them with + Add day
- **Private** — a program stored in that person's own data as `data/users/<uid>/_template`
  (used for a program a trainer wrote for one client; never shipped in the app code)

## Backups
`.github/workflows/backup.yml` runs nightly and saves `docs` and `profiles` as a downloadable
Actions artifact (kept 30 days). Add repo secrets `SUPABASE_URL` and `SUPABASE_SECRET_KEY`
(Settings → Secrets and variables → Actions). The secret key is never used by the app itself.

## Email
Sign-up confirmation is off while testing. Before a public launch: set up a custom SMTP sender
(Supabase → Authentication → Emails → SMTP) with your own domain, then turn **Confirm email** back on.

## Reminders (phone notifications)

Settings → Notifications → Reminders lets people get a phone notification to weigh in, work out, measure, or anything they name.
The schedule is saved in the plan; each phone that taps **Allow notifications** registers itself with the reminder server.
"Add to my calendar" needs no server: it downloads a calendar file with the same reminders.

One-time setup on Supabase (about 5 minutes, nothing secret to copy):

1. **SQL Editor** → paste all of `supabase/reminders.sql` → **Run**. This makes the tables, turns on `pg_cron` and `pg_net`, and schedules the server to run every 5 minutes.
2. **Edge Functions** → **Deploy a new function** → **Via Editor**. Name it `reminder`.
   - Replace the sample code with `supabase/functions/reminder/index.ts`.
   - Add a second file named `due.js` and paste `supabase/functions/reminder/due.js`.
   - Click **Deploy**.
3. Open the function's **Details**, turn **off** "Verify JWT" (the schedule calls it without a sign-in) and save.
4. In the app: Settings → Notifications → **Allow notifications**, then **Send a test**.

The notification keys are made by the function itself the first time it runs and kept in `push_config`, which no one can read from the app.
On iPhone, notifications only work when LiftLog is added to the Home Screen (iOS 16.4 or later).

## Exercise photos
`ex/` holds start/finish photos and thumbnails (WebP) for about 270 library exercises, matched by name in `EXPH` inside index.html.
They come from the free-exercise-db project (github.com/yuhonas/free-exercise-db). Its commercial rights are unclear, so replace them
with your own or a licensed library before selling. To swap one, overwrite `ex/<key>-0.webp`, `-1.webp` and `-t.webp`.
