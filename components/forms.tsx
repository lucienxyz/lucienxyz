'use client'
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import { Notice } from './ui'

interface State { error?: string; ok?: string }
export function Submit({ children, className = 'btn btn-primary', confirm: question }: { children: ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus()
  return <button className={className} disabled={pending} onClick={(e) => { if (question && !confirm(question)) e.preventDefault() }}>{children}</button>
}
/** Server-action form with inline result. React resets uncontrolled fields after a successful action when `reset` is set. */
export function ActionForm({ action, children, className, reset }: { action: (s: State, f: FormData) => Promise<State>; children: ReactNode; className?: string; reset?: boolean }) {
  const [state, run, pending] = useActionState(action, {})
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => { if (reset && state.ok) ref.current?.reset() }, [state, reset])
  return (
    <form ref={ref} className={className} onSubmit={(e) => {
      // Submitting through a transition keeps typed values when the server reports a problem.
      e.preventDefault()
      const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
      startTransition(() => run(data))
    }}>
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state.error && <div className="col-span-full"><Notice tone="bad" role="alert">{state.error}</Notice></div>}
      {state.ok && !pending && <p role="status" className="col-span-full text-sm font-semibold text-brand">{state.ok}</p>}
    </form>
  )
}
