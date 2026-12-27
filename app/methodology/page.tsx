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
      <p>A scheduled job visits official offer pages and compares amounts, dates, fees, states and promo codes with the last reading. A difference, a broken link or a notice that the offer has ended goes to a person for review. The job never rewrites terms or publishes offers by itself. Offers past their listed end date are marked as ended automatically.</p>
      <p>The checker identifies itself as ChurnLedgerBot, follows robots.txt and waits between requests. If a site declines automated visits, we check it by hand.</p>
      <h2>Estimated net</h2><p>Estimated net starts with the advertised bonus. It subtracts the monthly fee for the whole commitment, as if you never met the waiver, and the interest your money could have earned at 4% APY. It is before tax. When a fee is unknown it cannot be included, and the offer page says so.</p>
      <h2>Effort</h2><p>Easy, Moderate and Demanding reflect the direct deposit, money, spending, transactions and time an offer asks for. Missing details count against an offer.</p>
      <h2>Reports from members</h2><p>Experiences and corrections are shown separately and reviewed by a moderator. They never overwrite verified terms.</p>
    </div></div>
  )
}
