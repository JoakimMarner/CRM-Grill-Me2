import type { Schemas } from '@/api/client'
import { useStageHistory } from '@/api/queries'

interface Props {
  opportunityId: string
  users: ReadonlyArray<Schemas['User']> | undefined
}

/** An Opportunity's Stage History, newest first, with the Stage names as they were. */
export function StageHistoryList({ opportunityId, users }: Props) {
  const history = useStageHistory(opportunityId)
  if (history.isPending) return null
  if (history.isError) return <p className="text-destructive">{history.error.message}</p>
  const nameOf = (userId: string) => users?.find((u) => u.id === userId)?.name ?? userId
  return (
    <ol className="flex flex-col gap-2 text-sm">
      {history.data.map((e) => (
        <li key={e.id} className="flex flex-wrap gap-x-3">
          <span className="font-medium">
            {e.fromStageName ?? '—'} → {e.toStageName}
          </span>
          <span className="text-muted-foreground">{nameOf(e.changedBy)}</span>
          <time className="text-muted-foreground tabular-nums" dateTime={e.changedAt}>
            {new Date(e.changedAt).toLocaleString()}
          </time>
        </li>
      ))}
    </ol>
  )
}
