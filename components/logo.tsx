/** Mark: a ledger column with a rising entry and the accountant's double rule. */
export function Mark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--brand)" />
      <g stroke="var(--on-brand)" strokeLinecap="round" fill="none">
        <path d="M8 15.5h4.2V11h4.4V6.8H24" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M8 21.5h16M8 25.5h16" strokeWidth="2" />
      </g>
    </svg>
  )
}
export const Logo = () => (
  <span className="flex items-center gap-2.5">
    <Mark />
    <span className="font-display text-lg font-bold tracking-tight"><span className="old-name">ChurnLedger</span><span className="index-name hidden">Bonus Index</span></span>
  </span>
)
