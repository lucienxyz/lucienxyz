import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'ChurnLedger', short_name: 'ChurnLedger', description: 'Find bonuses. Track requirements. Maximize rewards.',
    start_url: '/offers', scope: '/', display: 'standalone', background_color: '#f3f6f2', theme_color: '#0b5a41', categories: ['finance'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'My ledger', url: '/dashboard' }, { name: 'Calculator', url: '/calculator' }],
  }
}
