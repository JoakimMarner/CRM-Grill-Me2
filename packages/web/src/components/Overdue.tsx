import { isOverdue } from '@crm/domain/overdue'
import type { Schemas } from '@/api/client'

/** Today as a calendar date in the browser's time zone, `YYYY-MM-DD`. */
export const today = () => {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Marks an Opportunity in an Open Stage whose Expected Close Date has passed. */
export function OverdueBadge({ opportunity, stage }: { opportunity: Schemas['Opportunity']; stage?: Schemas['Stage'] }) {
  if (!isOverdue(opportunity, stage, today())) return null
  return (
    <span className="rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive">Overdue</span>
  )
}
