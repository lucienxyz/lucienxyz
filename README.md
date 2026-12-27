# ChurnLedger

**Find bonuses. Track requirements. Maximize rewards.**

ChurnLedger lists bank, brokerage and card bonuses with their sources, works out what each is worth after fees, and gives members a private ledger for tracking requirements, deadlines and payouts.

**Live:** https://churnledger.vercel.app

![Offer directory](docs/screenshots/offers-desktop.png)

| | |
|---|---|
| Web app | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Data, sign-in, jobs | Supabase: Postgres with row level security, Auth, `pg_cron`, one edge function |
| Tests | Vitest (unit, database, pipeline), Playwright with axe |

## Run it locally

Needs Node 22+, Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
npm install
cp supabase/functions/local.env.example supabase/functions/.env
npm run db:start            # Postgres, Auth, a test mailbox; loads fictional sample offers
cp .env.example .env.local  # then fill it in from `supabase status`
npm run dev                 # http://localhost:3000
```

More in [docs/SETUP.md](docs/SETUP.md) (setup, deployment, maintenance), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (how it works) and [docs/STATUS.md](docs/STATUS.md) (what is done, tested and still open).

## Ground rules

- Nothing is published without a source. Unverified finds wait in the review queue.
- Unknown terms are shown as unknown, never guessed.
- Member reports never change an offer by themselves.
- No bank logins, Social Security numbers or full account numbers, anywhere.
