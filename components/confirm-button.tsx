'use client'
import { useState, useTransition, type ReactNode } from 'react'

/** Runs a server action and says so if it fails. */
export function ActionButton({ run, children, question, className = 'btn btn-sm' }: { run: () => Promise<unknown>; children: ReactNode; question?: string; className?: string }) {
  const [pending, start] = useTransition()
  const [failed, setFailed] = useState(false)
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" className={className} disabled={pending} onClick={() => { if (question && !confirm(question)) return; start(async () => { try { setFailed(false); await run() } catch { setFailed(true) } }) }}>{children}</button>
      {failed && <span role="alert" className="text-xs font-semibold text-bad">Did not work</span>}
    </span>
  )
}
