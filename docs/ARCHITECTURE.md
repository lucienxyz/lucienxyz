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
| maintenance | daily 08:07 | Expires ended offers, clears old analytics and logs. Plain SQL. |
| verify | every 3 hours | Rereads official pages; compares amounts, dates, codes and availability |
| discover | daily 09:41 | Looks for new bonuses on institutions' own promotion pages |
| notify | daily 13:12 | Creates alerts, each at most once |
| email | every 20 minutes | Sends alerts to members who opted in |

`pg_cron` calls the edge function with a secret kept in Supabase Vault.

The crawler identifies itself, follows robots.txt, waits between requests to a host, backs off after errors and uses conditional requests. It does not work around blocks: a page that refuses automated checks is flagged for a person. **It never publishes.** Differences go to the review queue, and a matching page only refreshes the check date of an offer a person already verified.

## Privacy

Analytics store the page, event, search words, referring site, device type and time, with no cookies, IP addresses or visitor identifiers. The site never asks for bank logins, Social Security numbers or account numbers.

## Revenue

Affiliate, referral and sponsored links are records managed in the admin portal, with disclosure shown wherever one is active. They cannot affect ranking. `profiles.plan` is ready for a paid tier, but there is no checkout.

## Push notifications

Prepared, not sending. The service worker shows notifications and `push_subscriptions` stores devices. To finish it: create a VAPID key pair, add a subscribe control in settings, and add a push step beside the email job.

## Mobile apps

The site installs as an app. A native iOS or Android client can use the same Supabase API: the access rules live in the database and the offer maths has no web dependencies.
