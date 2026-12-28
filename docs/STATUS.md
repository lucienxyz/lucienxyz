# Project status

Last updated: 2026-12-28. Update this file whenever something below changes.

**Live site:** https://churnledger.vercel.app

## Where it runs

| Part | Service | Plan |
|---|---|---|
| Web app | Vercel project `churnledger` | Hobby, $0 |
| Database, accounts, scheduled jobs | Supabase project `churnledger` (`jhpuxflqbofmtfylifhf`, us-east-1) | Free, $0 |

## Before opening sign-ups

These need the owner's accounts, so they are not done yet.

- [ ] **Supabase > Authentication > URL configuration:** set the site URL to `https://churnledger.vercel.app` and add `https://churnledger.vercel.app/**` to the redirect list. Until then, confirmation links point to the wrong address.
- [ ] **Supabase > Authentication > Emails:** add an SMTP server. The built-in sender only delivers to the project's own team, so other people cannot confirm an account.
- [ ] **Supabase > Authentication > Providers > Email:** minimum password length 10, with letters and digits. The form enforces this already; this makes the server enforce it too.
- [ ] **First admin:** sign up, then run the SQL under "Make yourself an admin" in [SETUP.md](SETUP.md).
- [ ] **Alert emails:** set the function secrets `RESEND_API_KEY`, `EMAIL_FROM` and `SITE_URL`. Alerts already appear in the app without them.
- [ ] **Automatic deploys:** connect GitHub under Vercel > Account settings > Login connections, then link the repository to the project. Until then, deploy with `npx vercel --prod`.

## Feature status

"Tested" means an automated test exercises the behavior, not just the screen.

| Area | State |
|---|---|
| Offer directory, search, combined filters, sort, grid and list, compare | Tested |
| Offer pages with confirmed, reported and unknown labels, sources and change history | Tested |
| Calculator (annualized return kept separate from APY) | Tested |
| Accounts: sign-up, confirmation, reset, export, deletion | Tested locally; in production, sign-in and deletion were checked by hand |
| Ledger: 7 statuses, requirements, deadlines, entries, totals, charts, CSV and JSON export | Tested |
| Admin: queue, offers, community, institutions, categories, guides, links, traffic, jobs, users, audit log | Tested |
| Verification and discovery pipeline | Tested, and run in production |
| Alerts in the app | Tested |
| Alert emails | Tested against a local mailbox; needs a mail key in production |
| Push notifications | Prepared only: a table for devices and the device-side handler. **There is no way to subscribe and nothing sends them yet** |
| Community: experiences, votes, submissions, reports, moderation | Tested |
| Affiliate and sponsored links with disclosures | Tested; none are configured |
| Premium plan | A plan field exists. **No billing is built** |
| Guides | 7 published, with dated sources. Not reviewed by a tax or legal professional |
| Installable web app with offline page | Tested. No native iOS or Android app |

## Offer data

506 offers from 263 institutions, loaded 2026-12-28. An offer can sit in several categories.

| Category | Before | Now |
|---|---|---|
| Checking | 18 | 260 |
| Business checking | 2 | 55 |
| Savings | 1 | 49 |
| High-yield savings | 0 | 17 |
| Credit unions | 1 | 197 |
| Brokerage | 0 | 26 |
| Personal cards | 5 | 83 |
| Business cards | 0 | 28 |
| Crypto | 0 | 10 |
| Payment apps | 0 | 13 |
| Referrals | 0 | 132 |
| Other | 0 | 36 |

- **How they were checked:** each amount, date and code was compared with the saved text of the institution's own page, and a short quote is stored with the offer. About three dozen offers are not fully confirmed that way. Those marked "Reported" come from sites that refuse automated reading; their terms come from search excerpts of the official page or from other sites.
- **Check by hand:** American Express, Bank of America, Barclays, BMO, Chase, CIT, Citi, E*TRADE, Huntington, Schwab and a few others. No automatic checks run on "Reported" offers.
- **States:** every state and DC has at least one local offer. Most pages do not list states, so states usually come from where the institution operates, and the offer says so.
- **End dates:** 140 or so offers end on or before 2026-12-31. The daily job expires them, so the count will drop in January until new offers are approved.
- **Review queue:** 137 items waited on 2026-12-28 after the first feed run. Most are leads that wait for a person. They were reported elsewhere and not confirmed on an official page.
- **Not used:** Reddit, Slickdeals and DepositAccounts refuse automated reading. Doctor of Credit asks for ten minutes between requests, so only its feed is read, once a day.

Correction, 2026-12-27: American Express Rewards Checking was first listed without saying it is only open to existing American Express card, savings or CD customers. Fixed the same day.

## Checks

| Check | Result on 2026-12-28 |
|---|---|
| Unit tests | 73 passed |
| Database rules and pipeline tests | 36 passed |
| Browser tests, desktop and phone | 72 passed, 4 skipped (desktop-only checks on the phone project) |
| Accessibility (axe, WCAG 2 A and AA, light and dark) | No violations on the pages tested |
| Lighthouse, mobile profile, local production build (2026-12-27) | Performance 94 to 100, accessibility 99 to 100, SEO 100 |
| Production (2026-12-27): browsing, filters, 7 phone pages, sign-in, ledger, 12 admin pages, a manual job, account deletion | Passed, with a temporary account that was then deleted |

Supabase's security advisor lists warnings for functions that run with elevated rights. They are intended: each one checks the caller's role or limits its input, and the database tests cover them.

## Costs

| Item | Now | Later |
|---|---|---|
| Vercel Hobby | $0 | Non-commercial use only. A paid plan is needed before affiliate links or ads |
| Supabase Free | $0 | Pauses idle projects and has no automatic backups; the paid plan removes both limits |
| Email sender | $0 on a small free tier | Grows with volume |
| Domain | none | Yearly registration if you want your own |

## Decisions

- Changes found by the crawler, and reports from users, never edit a published offer. They wait for an administrator.
- An empty field means "unknown". Filters list possible matches separately instead of hiding them.
- The crawler identifies itself, follows robots.txt, waits between requests and does not work around blocks.
- Nothing was copied from other bonus sites.
