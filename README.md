# StudyQuest

Gamified study and habit tracker for a group of friends. Next.js 14 (App Router), TypeScript, Tailwind, Recharts, Supabase.

## Setup

1. Create a Supabase project. In the SQL editor, run `supabase/schema.sql`.
2. In Supabase, go to Authentication > Providers > Email. For a friends-only group, turn off "Confirm email" so sign-up logs people in immediately.
3. Copy `.env.example` to `.env.local` and fill in the four values (project URL, anon key, service role key, and a long random `CRON_SECRET`).
4. `npm install` then `npm run dev`.

## Deploy to Vercel

1. Push the repo and import it in Vercel.
2. Add the same four environment variables.
3. `vercel.json` registers the cron job `/api/cron/daily-reset` at `00:05 UTC` (05:35 AM IST). Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.

Note: on Vercel's Hobby plan a daily cron can fire any time within its scheduled hour. This is safe, because every missed day is settled exactly once, whether the cron job or the next log settles it first.

## How days work

A game day is an IST calendar date and closes at 05:30 IST (00:00 UTC). Players can log today, or yesterday until 05:30 IST. Logs must be submitted in order, so once a later day is logged, earlier days are locked.

## Where the rules live

`supabase/schema.sql` holds the authoritative formulas (`apply_daily_log`, `settle_missed_days`, `run_daily_reset`). They run in a single transaction with a row lock, so double submits cannot corrupt EXP. `src/lib/game.ts` mirrors them for the live preview. If you change a number, change both.
