# Architecture

```
Browser ── Next.js ── Supabase API ── Postgres (row level security)
                                        │ pg_cron
                                        ▼
                      edge function `jobs` ── official offer pages
                                        └── email provider
```

## Web app

- `app/` routes, `components/` interface, `lib/` data access and formatting, `proxy.ts` keeps sessions fresh.
- Public pages are rendered on the server and cached for five minutes. Admin changes clear the affected cache at once.
- `supabase/functions/_shared/offers.ts` holds the offer maths, filters and sorts. The site and the jobs both use it, so an email alert and the directory always agree on what matches.

## Unknown is a value

A missing term is stored as null and shown as "Not confirmed". Filters return two groups: offers that match, and offers that might match but have an unconfirmed detail. Nothing unknown is treated as "no".

**Estimated net** = cash bonus − monthly fees over the time you must keep the account − other fees − interest missed on the money tied up (4% APY). It assumes fees are not waived. The calculator exposes every input.

## Access

| Role | Can |
|---|---|
| Visitor | Read published offers, guides and approved experiences; send reports and suggestions |
| Member | The above, plus their own ledger, saved offers, alerts, export and account deletion |
| Moderator | Review community posts |
| Admin | Everything in the admin portal |

Postgres enforces this through row level security and column grants, whatever the interface shows. Staff cannot read members' ledgers. Admin changes are written to an audit log by triggers. The database refuses to publish an offer that has no verification date.

## Jobs (UTC)

| Job | When | Does |
|---|---|---|
| maintenance | daily 08:07 | Expires ended offers, queues checks overdue by 21 days and likely duplicates, clears old analytics and logs. Plain SQL. |
| verify | every 10 minutes, up to 20 pages | Reads each official page about once a day. Compares amounts, dates, codes and availability |
| discover | every 15 minutes, up to 16 sources | Reads the sources that are due: news feeds daily, institutions' site maps weekly, promotion pages daily |
| notify | daily 13:12 | Creates alerts, each at most once |
| email | every 20 minutes | Sends alerts to members who opted in |

### Collectors

Each row in `offer_sources` names the collector that reads it. They live in `supabase/functions/_shared/collectors.ts`; to support a new kind of source, add a function there and its name to the database check.

| Collector | Reads |
|---|---|
| links | A promotions page that links to offers |
| page | One page that lists several offers |
| feed | A public RSS feed. Only the headline, amount and link are used |
| sitemap | An institution's site map, then up to three promotion pages from it |

Each lead is compared with the listed offers. A known offer is skipped. A different amount for a listed product is queued as raised or lowered. Anything else is queued as new, with a suggested category. A person decides on all of them.

### Taking offers down

An offer ends without a person only when its end date passes, its page is missing three times in a row, or two readings in a row say it has ended. Any other difference marks it "Terms may have changed" and queues it.

`pg_cron` calls the edge function with a secret kept in Supabase Vault.

The crawler identifies itself, follows robots.txt and any pause it asks for, retries once after a network error, waits between requests to a host, backs off after errors and uses conditional requests. It does not work around blocks: a page that refuses automated checks is flagged for a person. **It never publishes or edits terms.** Differences go to the review queue, and a matching page only refreshes the check date of an offer a person already verified.

## Privacy

Analytics store the page, event, search words, referring site, device type and time, with no cookies, IP addresses or visitor identifiers. The site never asks for bank logins, Social Security numbers or account numbers.

## Revenue

Affiliate, referral and sponsored links are records managed in the admin portal, with disclosure shown wherever one is active. They cannot affect ranking. `profiles.plan` is ready for a paid tier, but there is no checkout.

## Push notifications

Prepared, not sending. The service worker shows notifications and `push_subscriptions` stores devices. To finish it: create a VAPID key pair, add a subscribe control in settings, and add a push step beside the email job.

## Mobile apps

The site installs as an app. A native iOS or Android client can use the same Supabase API: the access rules live in the database and the offer maths has no web dependencies.
