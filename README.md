# Alongside

A private social calendar for friends. Put a plan on your calendar, tag the circle who should see it, and they can say they're in. It is the "come join me" layer on a normal life: games, concerts, church, a kid's soccer game, plus trip windows and a view of when everyone is actually free.

Website first. A native app can come later.

## What you can do

- Sign up and sign in with email and password
- Friend requests that both people have to accept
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
- [Better Auth](https://better-auth.com) for email and password, with sessions stored in Postgres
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

`db:setup` pushes the schema and reseeds. `npm run db:seed` alone wipes the database and loads the demo again. Don't run it against a database that has real accounts you want to keep.

### Demo accounts

Password for every demo person: `comejoinme`

| Name | Email | What you'll see |
| --- | --- | --- |
| Victor | victor@demo.alongside.test | The Nets game, the Japan window, a request from Chris |
| Ziyue | ziyue@demo.alongside.test | Church and lunch, an upstate weekend, a request from Maya |
| Kieran | kieran@demo.alongside.test | Saturday soccer, a wedding weekend in summer 2027 |
| Braden | braden@demo.alongside.test | Japanese Breakfast at Brooklyn Steel |
| Maya | maya@demo.alongside.test | A work-only gallery opening. She cannot see the Nets game |

The sign-in page can enter any of those with one click.

Try this path: sign in as Victor, open **Japan, sometime next summer**, and look at summer 2027. June 5–6 is a weekend everyone marked free. June 12–13 is booked because of Kieran. Then sign in as Maya and confirm the Nets plan is gone while the Saturday coffee (shared with all friends) is still there.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string. On Vercel, use the Neon **pooled** URL. |
| `BETTER_AUTH_SECRET` | Yes | Long random string. `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Local and Production | Public origin, such as `http://127.0.0.1:43123` or `https://your-domain`. Leave **unset** on Vercel Preview so each preview URL can sign in. |

Next.js reads `.env.local`. Scripts load it with dotenv. Do not commit `.env.local`.

## Deploy on Vercel

1. Push this repo to GitHub and import it as a Vercel project. Framework preset: Next.js. No custom build command.
2. Add Neon from the [Vercel Marketplace](https://vercel.com/marketplace):

   ```bash
   vercel link
   vercel integration add neon
   vercel env pull .env.local --yes
   ```

   That injects `DATABASE_URL`. Use the pooled connection string (the host contains `-pooler`) so serverless instances don't exhaust connections.
3. In the Vercel project settings, add:
   - `BETTER_AUTH_SECRET` for Production, Preview, and Development
   - `BETTER_AUTH_URL` for **Production only**, set to `https://your-domain`
   - Leave `BETTER_AUTH_URL` empty for Preview
4. Create the tables against that database from your machine:

   ```bash
   DATABASE_URL="postgresql://…-pooler…" npm run db:push
   ```

   Optional, for a first look with the demo people: `DATABASE_URL="…" npm run db:seed`. Skip that once real people sign up. Seed deletes every user.
5. Deploy. Production builds need `DATABASE_URL` available at build time because the auth client is created when the server starts.

The calendar feed is `https://your-domain/api/cal/<token>`. Each person finds their token under Settings. Regenerating it breaks the old subscription, which is what you want if the link leaked.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 43123 |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:push` | Apply the Drizzle schema |
| `npm run db:seed` | Reset and load demo data |
| `npm run db:setup` | Push, then seed |
| `npm test` | Overlap rules and ICS formatting |
| `npm run lint` | ESLint |

## Left for a later version

- Two-way sync with Apple or Google, instead of a one-way ICS subscription
- Realtime group chat, rather than a thread on the plan
- Hiding one friend's plans without a full block
- Inviting someone who doesn't have an account yet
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
