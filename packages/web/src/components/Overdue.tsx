import { isOverdue, utcCalendarDate } from '@crm/domain/overdue'
import type { Schemas } from '@/api/client'

/** Today as the UTC calendar date, `YYYY-MM-DD`: the same rule as the API's Clock. */
export const today = () => utcCalendarDate(Date.now())

/** Marks an Opportunity in an Open Stage whose Expected Close Date has passed. */
export function OverdueBadge({ opportunity, stage }: { opportunity: Schemas['Opportunity']; stage?: Schemas['Stage'] }) {
  if (!isOverdue(opportunity, stage, today())) return null
  return (
    <span className="rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive">Overdue</span>
  )
}
