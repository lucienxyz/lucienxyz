'use client'
import { useOptimistic, useTransition } from 'react'
import { X } from 'lucide-react'
import { deleteRequirement, toggleRequirement } from '@/app/dashboard/actions'
import { shortDate } from '@/lib/format'

export function Requirement({ id, trackedId, label, due, done }: { id: string; trackedId: string; label: string; due: string | null; done: string | null }) {
  const [, start] = useTransition()
  const [checked, setChecked] = useOptimistic(!!done)
  return (
    <li className="flex items-start gap-1">
      <label className="flex min-h-11 flex-1 cursor-pointer items-start gap-3 py-2.5">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-(--brand)" checked={checked} onChange={(e) => { const on = e.target.checked; start(async () => { setChecked(on); await toggleRequirement(id, trackedId, on) }) }} />
        <span><span className={checked ? 'text-muted line-through' : ''}>{label}</span><span className="block text-[0.8125rem] text-muted">{done ? `Done ${shortDate(done)}` : due ? `Due ${shortDate(due)}` : ''}</span></span>
      </label>
      <button type="button" className="icon-btn" aria-label={`Remove step: ${label}`} onClick={() => start(() => deleteRequirement(id))}><X size={16} /></button>
    </li>
  )
}
