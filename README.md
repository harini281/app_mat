# RS Matrimony

A matrimonial and matchmaking platform: 3D landing page, eight step registration, reviewed profiles, matching, private chat, memberships and an administrator dashboard.

Built with Next.js, React, TypeScript, Tailwind CSS, React Three Fiber and PostgreSQL.

## Run it on your computer

You need Node.js 20.9 or newer, and Docker Desktop for the database. Without Docker, install PostgreSQL 16 or newer and put its address in `DATABASE_URL`. Sample data never loads into Supabase, so your live site stays clean.

1. `npm install`
2. Copy `.env.example` to `.env`
3. `docker compose up -d`
4. `npm run db:migrate`
5. `npm run db:seed` adds 24 sample members (development only)
6. `npm run admin:create` makes your administrator login
7. `npm run dev`, then open http://localhost:3000

In development, codes appear on the page after you choose "Send a new code", and in the terminal. Payments use a built in test gateway. Sample members log in as `sample1@example.com` to `sample21@example.com` with `SamplePass123`. Administrators log in at `/admin/login`.

## Where things are

| Folder | What it holds |
|---|---|
| `db/migrations` | The database: 22 requested tables plus sessions, codes, plans, weights, content and message logs |
| `src/lib` | Rules with no interface: matching, privacy, payments, messages, permissions |
| `src/actions` | Everything a form can do, each checking who is asking |
| `src/app` | Pages and webhooks |
| `src/components/scene` | The 3D ring, modelled in code |
| `src/lib/site.ts` | Brand name. `public/logo.webp` and `logo-dark.webp` are the logo |

## Decisions worth knowing

- **Matching** compares what a member asked for with what others wrote. Blank preferences are ignored and missing answers are shown as missing. Administrators change the weights at `/admin/matching`. Search shows members of the opposite gender.
- **Photos** are re-encoded on upload, which removes location data, kept in a private bucket, and served only after a permission check.
- **Payments** are marked paid only by PayHere's signed server notice, with the amount checked against the order.
- **ID verified** is separate from phone confirmation. Staff record it with a provider name and reference. No provider is connected.
- **Sample data** refuses to load in production. Stories cannot be published without permission on file, a rule the database enforces.

## Tests

`npm test` runs the unit tests. `npm run build`, then `npm run test:e2e` runs the full journey in a browser. It needs the sample data, an administrator `admin@example.com` with password `LocalAdmin1234`, and `npx playwright install chromium`.

See `DEPLOYMENT.md` to put it online.
