import type { Metadata } from 'next'
import { StatusKey } from '@/components/ui'
export const metadata: Metadata = { title: 'How we verify offers', description: 'Where our offer data comes from, how it is checked and what the labels mean.', alternates: { canonical: '/methodology' } }
export default function Page() {
  return (
    <div className="wrap pt-8"><div className="prose"><h1>How we verify offers</h1>
      <p>Every listed offer has a source and a date it was last checked. We do not publish an offer we cannot trace to one.</p>
      <h2>What the labels mean</h2></div><StatusKey /><div className="prose">
      <ul><li><strong>Confirmed</strong> means the detail matches the institution’s own page.</li><li><strong>Reported</strong> means it comes from a secondary source and we have not seen it on the official page.</li><li><strong>Unknown</strong> means we could not find it. We never guess, and filters leave unknown details out of the main results.</li></ul>
      <h2>Automatic checks</h2>
      <p>A scheduled job visits official offer pages and compares amounts, dates, fees, states and promo codes with the last reading. Each page is read about once a day. A difference, a broken link or a notice that the offer has ended goes to a person for review, and the offer is marked “Terms may have changed” until someone checks it. The job never rewrites terms or publishes offers by itself. It takes an offer down only when its end date has passed, its page has been missing three times, or two readings in a row say it has ended.</p>
      <p>To find new offers, the job also reads promotion pages and site maps from the institutions we list, and public news feeds. Anything it finds waits for a person.</p>
      <p>The checker identifies itself as ChurnLedgerBot, follows robots.txt and waits between requests. If a site declines automated visits, we check it by hand.</p>
      <h2>Estimated net</h2><p>Estimated net starts with the advertised bonus. It subtracts the monthly fee for the whole commitment, as if you never met the waiver, and the interest your money could have earned at 4% APY. It is before tax. When a fee is unknown it cannot be included, and the offer page says so.</p>
      <h2>Yearly return</h2><p>For offers that hold your money, we show the bonus less monthly fees as a yearly rate on that money for the holding period. It leaves out other interest and tax. When an offer needs a large balance and does not say for how long, we show no estimate of what it is worth after costs.</p>
      <h2>Up to, targeted and referral</h2><p>“Up to” marks the largest possible reward. The tiers and the smallest bonus show what less activity earns. “Selected customers only” and “Needs a referral” mark offers that not everyone can use.</p>
      <h2>Effort</h2><p>Easy, Moderate and Demanding reflect the direct deposit, money, spending, transactions and time an offer asks for. Missing details count against an offer.</p>
      <h2>Reports from members</h2><p>Experiences and corrections are shown separately and reviewed by a moderator. They never overwrite verified terms.</p>
    </div></div>
  )
}
