# Project status

Last updated: 2026-12-27. Update this file whenever something below changes.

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

19 offers from 9 institutions were read on the institutions' own pages on 2026-12-27. 8 Chase offers were added on 2026-12-28 as "Reported". Eight leads that could not be read on an official page wait in the review queue and are not public.

First production check, 2026-12-27: 17 of 19 offer pages still supported the listed terms.

| Needs a person | Why |
|---|---|
| American Express Rewards Checking | The crawler cannot read the site's robots.txt from the server, so it stays away |
| Bank of America checking | The terms are a PDF, which the crawler does not read |
| Chase (8 published offers) | Its pages refuse automated visits. Listed as "Reported" on the owner's request, 2026-12-28. No automatic checks run, so review them by hand; most end 2027-01-21 or 2027-01-27 |
| Huntington (queued lead) | Its page refuses automated visits |
| Capital One CHECKING250 | The page is live but its terms contain an old date; listed as partly verified |
| SoFi | The page gives two end dates; the earlier one is shown |

Three offers end on 2026-12-31: SoFi, PNC Business Checking and Provident. The daily job marks ended offers as expired.

State coverage: 4 offers are nationwide and 2 list states. The other 13 offer pages do not name states, so a state filter shows those in a separate "Might be open in" section. Most pages also do not mention hard credit checks or ChexSystems; those fields show "Unknown".

Correction, 2026-12-27: American Express Rewards Checking was first listed without saying it is only open to existing American Express card, savings or CD customers. Fixed the same day.

## Checks

| Check | Result on 2026-12-27 |
|---|---|
| Unit tests | 43 passed |
| Database rules and pipeline tests | 31 passed |
| Browser tests, desktop and phone | 69 passed, 4 skipped (desktop-only checks on the phone project) |
| Accessibility (axe, WCAG 2 A and AA, light and dark) | No violations on the pages tested |
| Lighthouse, mobile profile, local production build | Performance 94 to 100, accessibility 99 to 100, SEO 100 |
| Production: browsing, filters, 7 phone pages, sign-in, ledger, 12 admin pages, a manual job, account deletion | Passed, with a temporary account that was then deleted |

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
