import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'Privacy', description: 'What ChurnLedger stores, why, and how to delete it.', alternates: { canonical: '/privacy' } }
export default function Page() {
  return (
    <div className="wrap pt-8"><div className="prose"><h1>Privacy</h1><p>Last updated December 27, 2026.</p>
      <h2>What we never ask for</h2><p>We do not ask for or store bank logins, Social Security numbers or full account numbers. Please keep them out of notes.</p>
      <h2>What we store</h2><ul><li><strong>Account:</strong> your email, an encrypted password hash, and an optional display name and state.</li><li><strong>Ledger:</strong> the accounts, dates, amounts and notes you enter. Only you can read them through the site. Moderators and administrators have no page that shows them.</li><li><strong>Contributions:</strong> offers, corrections and experiences you send. Approved experiences appear publicly with your display name.</li></ul>
      <h2>Traffic counts</h2><p>We count page views, searches and clicks on offers. These records hold no name, account, cookie or IP address. We do not record them if your browser sends Do Not Track or Global Privacy Control. To limit abuse we keep a scrambled form of your address that changes daily and is deleted within two days.</p>
      <h2>Cookies</h2><p>Signing in sets a session cookie. Your theme and comparison list stay in your browser. There are no advertising cookies.</p>
      <h2>Who processes data for us</h2><p>Supabase hosts the database and sign-in, and Vercel hosts the site. An email provider delivers messages you opt into. We do not sell personal data.</p>
      <h2>Your choices</h2><p>In Settings you can download your data, turn off every email or delete your account. Deleting removes your ledger immediately. Copies in backups expire on the host’s normal schedule.</p>
    </div></div>
  )
}
