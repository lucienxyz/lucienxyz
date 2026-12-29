import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'Affiliate disclosure', description: 'How ChurnLedger can earn money and what that does not change.', alternates: { canonical: '/disclosures' } }
export default function Page() {
  return (
    <div className="wrap pt-8"><div className="prose"><h1>Affiliate disclosure</h1>
      <p>Some links may be affiliate or referral links. If you open an account through one, we may earn a commission at no cost to you. When a link pays us, the offer page says so next to the button.</p>
      <h2>Featured referral offers</h2>
      <p>We select up to four offers for the section below the home page bonus finder because we may earn a referral bonus. This placement is separate from the regular offer rankings.</p>
      <h2>What payment does not change</h2><ul><li>Offers are ranked by advertised value, estimated net or effort. Payment is not an input.</li><li>We list offers that pay us nothing, and link to the official page.</li><li>Nobody can pay to change verified terms or remove a report.</li></ul>
      <h2>Sponsored placements</h2><p>A sponsor can pay to appear in a separate block labeled Sponsored. The same offer keeps its ordinary position in the list below.</p>
      <h2>No advice</h2><p>We are not a bank, broker, adviser or tax professional. Deposit insurance, rates and terms come from the institution. Read its current terms before you apply.</p>
    </div></div>
  )
}
