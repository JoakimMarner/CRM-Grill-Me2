import type { Schemas } from '@/api/client'
import { cn } from '@/lib/utils'
import { selectClass } from '@/lib/select'

/** The value of the Owner filter when it doesn't filter. */
export const ALL_OWNERS = 'all'

/** "Filter by Owner" select: `ALL_OWNERS` or a User id. Shared by the Opportunity list, board and forecast. */
export function OwnerFilter({
  users,
  value,
  onChange,
}: {
  users: Schemas['User'][] | undefined
  value: string
  onChange: (value: string) => void
}) {
  return (
    <select
      aria-label="Filter by Owner"
      className={cn(selectClass, 'w-44')}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value={ALL_OWNERS}>All Owners</option>
      {users?.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name}
        </option>
      ))}
    </select>
  )
}
