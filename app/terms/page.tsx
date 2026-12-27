import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'Terms of use', description: 'The rules for using ChurnLedger.', alternates: { canonical: '/terms' } }
export default function Page() {
  return (
    <div className="wrap pt-8"><div className="prose"><h1>Terms of use</h1><p>Last updated December 27, 2026.</p>
      <h2>What this is</h2><p>ChurnLedger lists promotions run by other companies and gives you a place to track them. We do not offer accounts, hold money or decide who qualifies.</p>
      <h2>Accuracy</h2><p>Offers can change or end at any time. Dates, payouts, net values and eligibility are estimates. The institution’s own terms always control. Confirm them before you act.</p>
      <h2>Your responsibilities</h2><ul><li>Apply truthfully and follow each institution’s rules.</li><li>Do not post private, misleading or unlawful content.</li><li>Do not probe, overload or copy the service in bulk.</li></ul>
      <h2>Contributions</h2><p>You keep ownership of what you post and allow us to display it on the site. We may edit for clarity, decline or remove it.</p>
      <h2>Liability</h2><p>The service is provided as is, without warranties, to the extent the law allows. We are not responsible for missed bonuses, fees, credit effects or decisions made by an institution.</p>
      <h2>Ending your use</h2><p>You can delete your account at any time in Settings. We may suspend accounts that break these terms.</p>
    </div></div>
  )
}
