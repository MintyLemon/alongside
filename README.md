# Alongside

A private social calendar for friends. Put a plan on your calendar, tag the circle who should see it, and they can say they're in. It is the "come join me" layer on a normal life: games, concerts, church, a kid's soccer game, plus trip windows and a view of when everyone is actually free.

Website first. A native app can come later.

## What you can do

- Sign up and sign in with email and password, or with Google when it is configured
- Friend requests that both people have to accept
- Invite someone who isn't on Alongside yet. You get a link to text them, and a personal link anyone can use to become your friend. A block still stops the connection.
- Block someone so neither of you sees the other's plans
- Circles (friend groups) you own, and plans tagged to specific circles or to all friends
- Events with a come-join-me note and an optional buy-by date
- I'm in / Interested / Can't, and a short thread on each plan
- Trip proposals with a rough date window and the same interest marks
- Mark days as booked or free, including a whole stretch at once
- A circle view, and an everyone-you're-friends-with view, that highlights weekends and longer stretches with no conflicts
- A private ICS feed per person, so visible plans and trip windows can subscribe into Apple Calendar or Google Calendar

Times are shown in Eastern Time. That matches the New York demo and keeps one clock for the first version.

## Stack

- [Next.js](https://nextjs.org) App Router, React, TypeScript, Tailwind CSS
- [shadcn/ui](https://ui.shadcn.com) on Base UI
- [Better Auth](https://better-auth.com) for email and password, plus Google sign-in when the client keys are set. Sessions are stored in Postgres
- [Drizzle ORM](https://orm.drizzle.team) and Postgres
- On Vercel, use [Neon Postgres](https://neon.tech) from the Marketplace. The app talks to it with `pg` on the Node.js runtime, which works with Neon's pooled connection string.

## Local setup

You need Node 22+ and a Postgres 16 database.

```bash
cp .env.example .env.local
openssl rand -base64 32   # paste into BETTER_AUTH_SECRET
```

Start Postgres. Docker:

```bash
docker compose up -d
```

Or point `DATABASE_URL` at any Postgres instance. The example URL is:

```text
postgres://alongside:alongside@127.0.0.1:5432/alongside
```

Create the tables and load the demo:

```bash
npm install
npm run db:setup
npm run dev
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

`db:setup` creates the tables and loads demo people. It is for a local demo only. `npm run db:seed` wipes every user and reloads that demo. Do not run either against a database you want to keep.

To create or update the schema without deleting anything and without loading demo data, use:

```bash
npm run db:migrate
```

### Demo accounts

Password for every demo person: `comejoinme`

| Name | Email | What you'll see |
| --- | --- | --- |
| Victor | victor@demo.alongside.test | The Nets game, the Japan window, a request from Chris |
| Ziyue | ziyue@demo.alongside.test | Church and lunch, an upstate weekend, a request from Maya |
| Kieran | kieran@demo.alongside.test | Saturday soccer, a wedding weekend in summer 2027 |
| Braden | braden@demo.alongside.test | Japanese Breakfast at Brooklyn Steel |
| Maya | maya@demo.alongside.test | A work-only gallery opening. She cannot see the Nets game |

On a local `npm run dev` server the sign-in page can enter any of those with one click. That block is hidden when `NODE_ENV` is `production` (the live site, and `next start`), unless `NEXT_PUBLIC_DEMO_MODE=true`. Set `NEXT_PUBLIC_DEMO_MODE=false` to hide it in local dev as well. Next.js inlines `NEXT_PUBLIC_` values at build time, so a production deploy only shows the buttons if the flag was `true` when that deployment was built. The demo sign-in action refuses the request when the buttons are hidden. Production has no seeded demo people; leave the flag unset there.

Try this path: sign in as Victor, open **Japan, sometime next summer**, and look at summer 2027. June 5–6 is a weekend everyone marked free. June 12–13 is booked because of Kieran. Then sign in as Maya and confirm the Nets plan is gone while the Saturday coffee (shared with all friends) is still there.

## Environment variables

These three are the variables the app requires. Vercel also sets `VERCEL_URL` on each deployment; when it is present, that host is trusted for sign-in. You do not need to add it yourself. Google sign-in and the demo buttons read the optional variables below. When the Google keys are missing, the Google button is hidden and email/password still works.

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string. On Vercel, use the Neon **pooled** URL (the host contains `-pooler`). The app accepts `sslmode=require` and `channel_binding=require` on that URL. |
| `BETTER_AUTH_SECRET` | Yes | Long random string. `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Yes in production | Public origin, with scheme, and no trailing path. Local: `http://127.0.0.1:43123`. Production: `https://alongside-kohl.vercel.app`. This origin is what Better Auth sends as the OAuth redirect base. |
| `GOOGLE_CLIENT_ID` | No | Google OAuth web client id. Both this and the secret must be set or the Google button stays hidden. |
| `GOOGLE_CLIENT_SECRET` | No | Google OAuth web client secret. |
| `NEXT_PUBLIC_DEMO_MODE` | No | `true` shows the one-click demo accounts even in production. `false` hides them even in local dev. Unset: shown only when `NODE_ENV` is not `production`. |

Next.js reads `.env.local` when that file exists. Do not commit it. `npm run db:migrate` uses `DATABASE_URL_UNPOOLED` when that variable is set, and `DATABASE_URL` otherwise. An already-exported URL wins over `.env.local`, so a local file does not redirect a production migrate. The production build runs that migrate before `next build`. Neon gives the build both URLs; the unpooled one can take a migration lock. Invite links use the request host when it is this app (including `https://alongside-friends.vercel.app` and preview URLs) and fall back to `BETTER_AUTH_URL`. `NEXT_PUBLIC_DEMO_MODE` is inlined at build time.

### Google sign-in

In Google Cloud Console, create an OAuth client ID of type **Web application** (APIs & Services → Credentials). The app's callback path is `/api/auth/callback/google`. Register these exactly.

Authorized JavaScript origins:

- `https://alongside-kohl.vercel.app`
- `http://127.0.0.1:43123`
- `http://localhost:43123`

Authorized redirect URIs:

- `https://alongside-kohl.vercel.app/api/auth/callback/google`
- `http://127.0.0.1:43123/api/auth/callback/google`

Local dev uses `BETTER_AUTH_URL=http://127.0.0.1:43123`, so the redirect Google must accept is the `127.0.0.1` URI above. `http://localhost:43123` is listed as a JavaScript origin because the dev server also answers on that host. Add `http://localhost:43123/api/auth/callback/google` as a redirect URI only if you change `BETTER_AUTH_URL` to `http://localhost:43123`.

Put the client id and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. A new Google user is a normal account: name, email, and avatar when Google sends one, plus the same calendar token the email sign-up creates. If that Google email is already a password account and Google has verified it, the sign-in joins that account instead of creating a second one. An unverified Google email is not linked.

No new database migration is required for Google sign-in itself. Google accounts use the existing `account` table.

### Connect a calendar

Settings has **Connect Google Calendar**. That uses Better Auth account linking (`linkSocial`) with extra scopes, including for someone who signed up with email. Sign-in itself still only asks for the basic Google profile. The callback path stays `/api/auth/callback/google`.

Scopes, requested only when someone connects a calendar:

- `https://www.googleapis.com/auth/calendar.freebusy` — busy blocks for the next six months. No event titles.
- `https://www.googleapis.com/auth/calendar.events.readonly` — event title, time, and place, shown only to that person so they can share one as a plan.
- `https://www.googleapis.com/auth/calendar.calendarlist.readonly` — the list of calendars, so they can choose which ones count as busy. Primary is selected by default.

`calendar.events.readonly` is a sensitive scope. Until Google verifies the app, people see an unverified-app warning, and the Cloud project can only grant that scope to 100 users. The app does not request the write scopes `calendar` or `calendar.events`.

There is also **Paste a calendar link** for Apple, Outlook, or any ICS/webcal feed. The URL is encrypted with `BETTER_AUTH_SECRET` and fetched on the server. Friends only ever see busy or free.

The calendar tables are migration `0003_calendar`, which runs after `0002_invites`. Production already applies it: the Vercel build runs `npm run db:migrate` against `DATABASE_URL_UNPOOLED`. Do not run `db:setup` or `db:seed` on production.

## Deploy with the Vercel CLI

Hobby projects cannot Git-deploy this Origin repo. From the machine that has the Vercel token:

1. Create a Neon database (Vercel Marketplace or the Neon console) and copy both connection strings. The app runtime wants the **pooled** URL. Schema changes want the **direct** URL (no `-pooler`), because the pooler can reject migration locks.
2. Set the three variables on the Vercel project for Production:

   ```bash
   vercel env add DATABASE_URL production
   vercel env add BETTER_AUTH_SECRET production
   vercel env add BETTER_AUTH_URL production
   ```

   `DATABASE_URL` here is the pooled Neon URL. `BETTER_AUTH_URL` for this deployment is `https://alongside-kohl.vercel.app`. Google is optional. When you have the OAuth client, also set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for Production and redeploy. Until both exist, the site keeps the email and password forms and hides Continue with Google. Leave `NEXT_PUBLIC_DEMO_MODE` unset so the demo people stay off the live site.
3. Apply the schema. This creates tables on an empty database and, on later runs, applies only new migration files. It does not delete rows and it does not load demo data.

   ```bash
   DATABASE_URL="postgresql://…direct-host…/neondb?sslmode=require" npm run db:migrate
   ```

   Running it again is a no-op once those migrations are recorded. On Vercel, `DATABASE_URL_UNPOOLED` is set beside `DATABASE_URL`, and `npm run db:migrate` uses the unpooled URL. Do not use `npm run db:setup` or `npm run db:seed` on this database. Both replace the demo by deleting users.
4. Build and deploy. `next build` needs the same three variables present. Vercel injects the Production values during `vercel deploy --prod`.

The calendar feed is `https://your-domain/api/cal/<token>`. Each person finds their token under Settings. Regenerating it breaks the old subscription, which is what you want if the link leaked.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 43123 |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:migrate` | Apply committed SQL migrations through `DATABASE_URL_UNPOOLED` when it is set. Safe on an empty or already-migrated database. Does not seed or delete rows. |
| `npm run db:push` | Local only. Pushes the schema and can drop columns. |
| `npm run db:seed` | Deletes every user and loads demo data. |
| `npm run db:setup` | Local demo only: `db:push`, then `db:seed`. |
| `npm test` | Overlap rules, ICS formatting, database URL handling, auth flags, calendar dates, city labels, and invite rules |
| `npm run lint` | ESLint |

## Left for a later version

- Writing plans back to Google or Apple. Connected calendars are read for busy time, and sharing a personal event as a plan is manual.
- Realtime group chat, rather than a thread on the plan
- Hiding one friend's plans without a full block
- Recurring plans, ticket links, and maps
- Per-person time zones
- A native app
- Email notifications when a friend posts a plan or accepts a request
- Shared rate-limit storage (Redis) if sign-in traffic gets large. The default limiter is in memory, which is enough for a small circle and resets per server instance.

## Project shape

- `app/` pages and the auth and calendar routes
- `lib/schema.ts` tables
- `lib/actions.ts` mutations
- `lib/overlap.ts` the free-time rules, covered by tests
- `scripts/seed.ts` the demo story
- `proxy.ts` sends signed-out visitors to sign-in. Pages still check the session.
