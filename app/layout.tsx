import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { Public_Sans, Schibsted_Grotesk } from 'next/font/google'
import { BottomNav, Header, InstallPrompt, PageViews } from '@/components/chrome'
import { Logo } from '@/components/logo'
import { SITE_URL } from '@/lib/env'
import './globals.css'

const body = Public_Sans({ variable: '--font-body', subsets: ['latin'], display: 'swap' })
const heading = Schibsted_Grotesk({ variable: '--font-heading', subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'ChurnLedger: bank bonuses, tracked and verified', template: '%s | ChurnLedger' },
  description: 'Find bank account bonuses with sourced terms, see what each one is worth after fees, and track every requirement and deadline.',
  applicationName: 'ChurnLedger',
  appleWebApp: { capable: true, title: 'ChurnLedger', statusBarStyle: 'default' },
  openGraph: { siteName: 'ChurnLedger', type: 'website', locale: 'en_US' },
  twitter: { card: 'summary_large_image' },
  formatDetection: { telephone: false },
}
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f3f6f2' }, { media: '(prefers-color-scheme: dark)', color: '#0d1613' }],
}

const themeScript = `(function(){var t;try{t=localStorage.getItem('cl-theme')}catch(e){}document.documentElement.dataset.theme=t==='dark'||t==='light'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'})()`

const FOOTER = [
  { title: 'Browse', links: [['/offers', 'All offers'], ['/category/personal-checking', 'Personal checking'], ['/category/business-checking', 'Business checking'], ['/category/savings', 'Savings'], ['/institutions', 'Institutions']] },
  { title: 'Tools', links: [['/calculator', 'Bonus calculator'], ['/dashboard', 'My ledger'], ['/compare', 'Compare offers'], ['/submit', 'Submit an offer']] },
  { title: 'About', links: [['/methodology', 'How we verify'], ['/disclosures', 'Affiliate disclosure'], ['/privacy', 'Privacy'], ['/terms', 'Terms of use']] },
]

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${body.variable} ${heading.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="flex min-h-dvh flex-col">
        <Header />
        <main id="main" tabIndex={-1} className="flex-1 pb-16 outline-none">{children}</main>
        <footer className="border-t border-rule bg-sunken pb-20 md:pb-0">
          <div className="wrap grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-3 max-w-xs text-sm text-muted">Find bonuses. Track requirements. Maximize rewards.</p>
            </div>
            {FOOTER.map((c) => (
              <nav key={c.title} aria-label={c.title}>
                <h2 className="text-sm font-bold sm:text-sm">{c.title}</h2>
                <ul className="mt-2 text-sm">
                  {c.links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1.5 text-muted hover:text-ink hover:underline">{label}</Link></li>)}
                </ul>
              </nav>
            ))}
            <p className="text-[0.8125rem] text-muted sm:col-span-2 lg:col-span-4">
              <span className="old-name">ChurnLedger</span><span className="index-name hidden">Bonus Index</span> is an independent directory and tracking tool. It is not a bank, broker or adviser, and is not affiliated with the institutions listed. Offers change without notice, so confirm the terms with the institution before you apply. Nothing here is financial, tax or legal advice.
            </p>
          </div>
        </footer>
        <BottomNav />
        <InstallPrompt />
        <PageViews />
      </body>
    </html>
  )
}
