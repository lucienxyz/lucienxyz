import { ImageResponse } from 'next/og'
export const ogSize = { width: 1200, height: 630 }
export function ogImage({ eyebrow, big, detail }: { eyebrow: string; big: string; detail: string }) {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#0b5a41', color: '#fff', padding: 72, justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 36 }}>
        <svg width="64" height="64" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#fff" /><path d="M8 15.5h4.2V11h4.4V6.8H24" stroke="#0b5a41" strokeWidth="2.8" fill="none" /><path d="M8 21.5h16M8 25.5h16" stroke="#0b5a41" strokeWidth="2" /></svg>
        ChurnLedger
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 40, opacity: 0.85 }}>{eyebrow}</div>
        <div style={{ fontSize: big.length > 26 ? 76 : 124, lineHeight: 1.1, marginTop: 8 }}>{big}</div>
      </div>
      <div style={{ display: 'flex', borderTop: '3px solid rgba(255,255,255,.5)', paddingTop: 24, fontSize: 32 }}>{detail}</div>
    </div>, ogSize)
}
