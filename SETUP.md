# Bounce Reborn: analytics backend + admin portal (setup guide)

What you get
- The game quietly reports anonymous play data to your own database (Supabase).
- A private admin website at `https://YOUR-SITE.vercel.app/admin` that shows players,
  daily activity, play time, retention, level difficulty, rewards, economy, devices and errors.

How it fits together
`Game (browser)  ->  /api/track (Vercel)  ->  Supabase database  <-  /api/admin/* (Vercel)  <-  /admin page`

Your Supabase secret key lives ONLY in Vercel. It is never inside the game files.

Time needed: about 20 minutes. No coding.

---------------------------------------------------------------------

## PART 1: Create the database (Supabase)

1. Go to https://supabase.com and sign up (free). Click **New project**.
2. Fill in:
   - **Name:** bounce-reborn
   - **Database password:** click "Generate", then save it in a password manager (you will rarely need it)
   - **Region:** pick the one closest to most of your players (for Nigeria: *South Africa (Cape Town)* if listed, otherwise a Europe region)
   - Click **Create new project** and wait about 2 minutes.
3. In the left menu open **SQL Editor** -> **New query**.
4. Open the file `supabase/schema.sql` from this project, copy ALL of it, paste it into the editor and click **Run**.
   You should see "Success. No rows returned". (Safe to run again later; it never deletes data.)
5. Check: left menu **Table Editor** -> you should see three tables: `players`, `sessions`, `events`.
6. Get your two secrets. Open **Project Settings** (gear icon) -> **API Keys** (or **API**):
   - **Project URL**: looks like `https://abcdefgh.supabase.co`. Copy it.
   - **Secret key**: use the key labelled **service_role** (legacy tab) or the new **Secret key** (starts with `sb_secret_`). Click reveal and copy it.
   - NEVER use the "anon"/"publishable" key for this, and never paste the secret key into the game files or GitHub.

## PART 2: Put the new files on GitHub

You are adding folders/files to the same GitHub repo that Vercel already deploys.

New files and folders:
- `api/` (folder)  `admin/` (folder)  `track.js`  `vercel.json`  `robots.txt`  `.vercelignore`
- `supabase/` (folder) and `SETUP.md` are only for you (Vercel ignores them; see `.vercelignore`)

Changed files (replace the old ones): `app.js`, `index.html`, `styles.css`, `sw.js`

How:
1. Open your repo on github.com -> **Add file** -> **Upload files**.
2. Drag in everything above (drag whole folders; GitHub keeps the folder structure).
3. Scroll down, click **Commit changes**.
   Vercel will start a new deployment automatically. It will work for the game right away,
   but tracking will not save anything until Part 3 is done.

## PART 3: Tell Vercel your secrets

1. Open your project on https://vercel.com -> **Settings** -> **Environment Variables**.
2. Add these four variables (Environment: tick **Production**, **Preview** and **Development**, or at least Production):

| Name | Value |
|---|---|
| `SUPABASE_URL` | the Project URL from step 1.6 (e.g. `https://abcdefgh.supabase.co`) |
| `SUPABASE_SERVICE_KEY` | the secret key from step 1.6 |
| `ADMIN_PASSWORD` | a strong password YOU choose, at least 10 characters. This is how you sign in to /admin |
| `ADMIN_SECRET` | a long random string, at least 24 characters (used to sign the login cookie). Use your password manager's generator, or mash 40 random letters and digits |

   Tip: turn on **Sensitive** for the secret ones so they can not be read back later.
3. Environment variables only apply to NEW deployments. Go to **Deployments**, click the
   three dots on the latest one -> **Redeploy**.

## PART 4: Test it (5 minutes)

1. Open your game's address on your phone or computer and play a level or two.
   (Wait about 30 seconds; the game reports every 30 s and when you leave.)
2. In Supabase -> **Table Editor** -> `players`: you should see a new row with your name.
   `events` should list things like `level_start` and `level_death`.
3. Go to `https://YOUR-SITE.vercel.app/admin`, enter your `ADMIN_PASSWORD`.
   You should see 1 player, and the Levels tab shows your attempts.

If something is wrong:

| Symptom | Fix |
|---|---|
| /admin says "ADMIN_PASSWORD is missing or shorter than 10 characters" | Add/fix the variable, then **Redeploy** |
| /admin says "Database error (401)" or "(403)" | Wrong key. Use the secret/service_role key, not anon/publishable |
| "Database error (404)" | `SUPABASE_URL` is wrong, or you skipped the SQL in Part 1 step 4 |
| Players tab says "Database error (403)" | Re-run the latest `supabase/schema.sql` in the SQL Editor (it adds the missing permissions for the server key) |
| Nothing appears in `players` | Vercel -> your project -> **Logs**: look for `/api/track` errors. Make sure you redeployed after adding variables |
| Game works but /admin shows the game | Old files cached: make sure `vercel.json` and the `admin` folder were uploaded, then redeploy |
| Changed the SQL later | Run the new `schema.sql` again in the SQL Editor |

## PART 5: Using the admin portal

- **Overview:** total players, new today, online now, daily/weekly/monthly players, average session length,
  play time per player per day, Day-1/7/30 retention, drop-off funnel, cohort table, daily charts.
- **Levels:** win rate, falls per try, average time and stars for every world.
  Click a world to see a bar chart of WHERE players fall (it will show hotspots like the first spike).
  The "Stuck" column is players who tried a world but never cleared it.
- **Players:** search by name or ID, sort by play time or progress, click a player to see everything they did.
- **Rewards & economy:** login-trail claims by day (where streaks break), top trophies, best-selling shop items,
  BC in wallets, ranks.
- **Devices & health:** phones vs computers, Android/iOS, browsers, countries, installed-app share, and crashes
  reported by players' devices.
- **Download CSV** (top right): players, sessions or events, to open in Excel or Google Sheets.

Words you will see
- **DAU / WAU / MAU:** players who played today / in the last 7 days / in the last 30 days.
- **Stickiness:** DAU divided by MAU. Higher = people play regularly.
- **Day-N retention:** of the players who joined, the share who played again exactly N days later.
- Dates are UTC. Play time only counts while the game is open and being touched.

## Good to know

- **Privacy:** the game stores a random ID in the player's browser, their chosen player name, progress numbers,
  device type and country. No emails, no exact location, no IP addresses saved. Players can switch it off in
  Settings ("Share anonymous play stats"); there is also a short note on the welcome screen.
  Consider adding a short privacy policy page to your site.
- **Deleting a player's data:** Supabase -> SQL Editor -> run
  `delete from players where id = 'PLAYER-ID-HERE';` (their sessions and events go with it).
- **Changing the admin password:** change `ADMIN_PASSWORD` in Vercel and redeploy.
  To sign everyone out immediately, also change `ADMIN_SECRET`.
- **Free plans:** Supabase free projects pause after about a week with no activity (active players keep it awake;
  if it ever pauses, press "Restore" in Supabase). The free database holds roughly 1-2 million events; when you get
  close, run this once in the SQL Editor to remove old events (player totals are kept):
  `delete from events where created_at < now() - interval '180 days';`
  Vercel's free (Hobby) plan is meant for non-commercial use; if the game starts earning money, switch to Pro.
- **Speed:** put your Vercel Function Region near your Supabase region
  (Vercel -> Settings -> Functions -> Function Region).
- **Fake data:** like any public game, someone technical could send fake stats to /api/track. The server limits
  and cleans everything it receives, so they can not harm the database, but treat numbers as very good estimates.
