import type { Schemas } from '@/api/client'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** The value of the Owner filter when it doesn't filter. */
export const ALL_OWNERS = 'all'

/** "Filter by Owner" Select: `ALL_OWNERS` or a User id. Shared by the Opportunity list and board. */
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
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Filter by Owner" className="w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_OWNERS}>All Owners</SelectItem>
        {users?.map((u) => (
          <SelectItem key={u.id} value={u.id}>
            {u.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
