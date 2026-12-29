# UI redesign: handoff

For whoever redesigns the interface. The data, filters, accounts and collection jobs work and are tested. Only the look, layout and flow of the site should change.

Live site: https://churnledger.vercel.app. Current screens: [docs/screenshots](screenshots).

## How to work

1. Branch from `claude/hopeful-albattani-dov185` (the default branch). Name the branch `ui-overhaul` and commit only there. Do not merge it.
2. Read `AGENTS.md` first. This is Next.js 16, and some of its conventions differ from older versions.
3. Start with the home page, offer list and offer page. Get the owner's approval on those before restyling the rest.
4. Leave `/admin` alone. It shares `components/ui.tsx`, `components/offer-card.tsx` and the classes in `app/globals.css`, so check that it still looks right.
5. Merging does not deploy anything. Deployment happens separately, after review.

## What to change

The design was made for 27 offers and now holds about 500. These are recommendations; the owner has the final say.

| Problem now | Aim |
|---|---|
| "Highest bonus" is the default sort, so offers that need very large balances come first | Lead with offers most people can get |
| Cards are tall, with up to four "Unknown" rows | Show the bonus, what to do, the deadline and the net value. Leave unknown details to the offer page |
| Few offers fit on a screen | Compact rows on desktop, short cards on phones |
| The filter sidebar is very long | State, account type and money available on top, the rest behind "More filters" |
| The home page does not help people find their offer | Ask two or three questions, then show matches |
| Offer page is a list of facts | A step-by-step checklist with dates that leads into tracking. `checklist()` in `lib/facts.ts` already builds the steps |

## Files

| Change freely | What it is |
|---|---|
| `app/globals.css` | Colors (light and dark), and shared classes such as `.btn`, `.card`, `.tag`, `.line` |
| `app/layout.tsx` | Fonts, footer, page frame |
| `components/chrome.tsx` | Header, phone navigation, install prompt |
| `components/offer-card.tsx`, `components/explorer.tsx` | Cards, table, search, filters, sorting |
| `app/page.tsx`, `app/offers/[slug]/page.tsx`, other public pages | Page layouts |
| `app/dashboard/*`, `components/calculator.tsx`, `components/compare.tsx`, `components/charts.tsx` | Member and tool screens, in a later step |

| Do not change | Why |
|---|---|
| `supabase/` | Database, access rules, jobs. `_shared/offers.ts` holds the filters, sorting and net value, and the email alerts use it too |
| `app/**/actions.ts`, `app/**/route.ts`, `proxy.ts`, `lib/supabase/*` | Accounts, saving and security |
| `lib/data.ts`, `lib/shape.ts`, `lib/database.types.ts` | Data loading |
| `content/`, `scripts/` | Offer data |
| `next.config.ts` | Security headers |

If a design needs a new sort, filter or field, write it down under "Requests" at the end of this file instead of building it. The default sort is one of these.

## Rules the design must keep

- **Real data only.** No invented offers, numbers, reviews, ratings or user counts. Counts come from the data.
- **Trust labels stay visible** on cards and offer pages: "Verified", "Reported" or "Partly verified" with the date, "Terms may have changed", "Needs a referral", "Selected customers only" and "Sponsored".
- **"Up to" stays next to the amount.** A maximum must never look guaranteed.
- **Unknown is never shown as "no" or "none".** It can be left out of a card, but the offer page must say it is unknown.
- **Offers that might match stay in their own section**, such as "Might be open in Ohio".
- **Net values keep their label** ("Est. net" or "Before fees"). When there is no estimate, show none.
- **Filters stay in the web address**, so links and saved alerts keep working. Existing addresses (`/offers/…`, `/category/…`, `/bonuses/…`) must not change.
- **Open account** links keep going through `/go/[slug]`, and the disclosure stays beside paid links.
- **Light and dark mode** both work, at 320 px wide and up, with no sideways scrolling.
- **Accessibility:** WCAG 2.2 AA. One `h1` per page, labels on every field, visible focus, touch targets as large as now, reduced motion respected.
- **Speed:** the offer list loads about 500 offers at once and shows 24 at a time. Keep that, and avoid heavy animation or UI libraries.
- **No outside scripts, fonts or trackers.** The security policy blocks them. Load fonts with `next/font`. Icons come from `lucide-react`.
- **Logos** come from `logo_url`. Some institutions have none, so keep the initials fallback (`Monogram` in `components/ui.tsx`).

## Running it

Full setup is in [SETUP.md](SETUP.md). It uses a local database with five fictional offers. Do not point tests at the live database, and do not load `supabase/offers.sql` locally: the browser tests count offers.

Before handing back:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e   # needs the local database
```

If the local database cannot run where you work, say so in the handback. GitHub also runs all of these on every push.

The browser tests find things by role and name: each offer is an `article`, and there are names such as "Filters", "Show 12 offers", "Clear all", "Save …", "Compare …", "Start tracking" and "Alert me". Keep these names where you can. If a new flow makes a test wrong, update that test so it still checks the same behavior. Do not delete or skip tests.

## Handing back

Push `ui-overhaul`, then fill this in:

- **Done:** Pushed the first review to `ui-overhaul`. The home finder carries state, account type and available funds into the existing URL filters. Results use compact rows on desktop and cards on phones. More filters opens the full panel. Offer details pair the qualification checklist with tracking, estimated value and the application link. Bonus Index styling is scoped to the three review routes.
- **Not finished:** Awaiting owner review before styling any other pages. The rest of the site and shared title metadata still use ChurnLedger. No merge or deployment.
- **Tests changed, and why:** Updated the public category test to open the filter panel on desktop too. It still checks the category count and secondary membership. Added a finder test for the three URL parameters and expected result.
- **Checks not run:** The full browser suite stopped during setup at `supabase status`. Container pulls hit registry limits and exhausted available disk during extraction. Authenticated admin screens remain visually unverified. Lint, type checking, 73 unit tests and the production build passed. The build and separate Chromium checks used a temporary local read-only server backed by the fictional seed rows. No live database was used. Checked the finder, category panel, comparison, light and dark layouts, and widths from 320 to 1440 px.
- **Requests** (new sorts, filters or data the design needs): Consider using the existing “Easiest to qualify” order by default after reviewing saved links and alerts. The default remains “Highest bonus”. No new fields or filters needed.

### Homepage referral placement

The homepage now reserves the section directly below the bonus finder for up to four owner-confirmed referral offers. Set `FEATURED_REFERRAL_SLUGS` to comma-separated slugs in display order and ensure each has an active referral link in Admin → Links. Confirm the referrer payout terms before adding a slug and remove it if the terms change. This is separate from the visitor's advertised bonus and from standard rankings.

The section omits expired offers, offers under review and offers without an active referral link. It stays hidden when no selected offers qualify. The requested order is Kraken, eToro, Krak, then Cash App. Activation is pending offer matching. Unit tests cover placement order, limits and exclusions.


The supplied Kraken invite did not confirm the fixed $20 reward. The eToro referral needs confirmation that the first-deposit promotion applies. Krak needs a referral invite and its own offer record. The Cash App invitation advertises $5 each, while the existing listing advertises $10. Keep the existing listings and redirects intact until matching terms are available.
